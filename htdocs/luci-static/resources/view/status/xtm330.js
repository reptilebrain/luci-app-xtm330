'use strict';
'require view';
'require rpc';
'require poll';

const status = rpc.declare({
    object: 'luci.xtm330',
    method: 'status',
    expect: { '': {} }
});

const metrics = [
    { key: 'temp5', label: _('Temperature 5'), unit: '°C', span: 4, color: '#138579' },
    { key: 'temp6', label: _('Temperature 6'), unit: '°C', span: 4, color: '#138579' },
    { key: 'rpm', label: _('Fan 1 speed'), unit: 'RPM', span: 100, color: '#367dcc' },
    { key: 'pwm', label: _('PWM1 duty cycle'), unit: '%', span: 10, color: '#8061c4' }
];

function value(data, key) {
    const n = data[key];
    if (!Number.isFinite(n)) return null;
    if (key === 'pwm') return Math.round(n * 100 / 255);
    if (key === 'temp5' || key === 'temp6') return Math.round(n / 100) / 10;
    return n;
}

function svg(tag, attrs) {
    const elem = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) elem.setAttribute(k, v);
    return elem;
}

function draw(card, history, now) {
    const m = card.metric;
    const series = history.map(s => value(s.data, m.key));
    const valid = series.filter(Number.isFinite);
    const current = series[series.length - 1];
    card.number.textContent = current == null ? '—' : String(current);
    card.unit.textContent = current == null ? _('Unavailable') : m.unit;
    card.plot.replaceChildren();
    card.range.textContent = '';
    if (!valid.length) return;

    const min = Math.min(...valid), max = Math.max(...valid);
    const span = Math.max(max - min, m.span);
    const mid = (max + min) / 2;
    card.range.textContent = _('Min') + ' ' + min + '   ·   ' + _('Max') + ' ' + max + ' ' + m.unit;
    const start = Math.max(now - 300000, Math.min(now - 30000, history[0].at));
    let path = '', last = null;
    series.forEach((v, i) => {
        if (v == null) { last = null; return; }
        const t = history[i].at;
        const x = 4 + 392 * (t - start) / (now - start);
        const y = 31 - (v - mid) * 48 / span;
        path += (last == null || t - last > 12000 ? 'M' : 'L') + x + ' ' + y + ' ';
        if (i === series.length - 1)
            card.plot.appendChild(svg('circle', { cx: x, cy: y, r: 3.5, fill: m.color }));
        last = t;
    });
    card.plot.appendChild(svg('path', { d: path, fill: 'none', stroke: m.color,
        'stroke-width': 2.5, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
}

function makeCard(metric) {
    const number = E('strong'), unit = E('span');
    const plot = svg('svg', { viewBox: '0 0 400 62', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const range = E('small');
    const node = E('section', { 'class': 'xtm-metric' }, [
        E('div', {}, metric.label), E('div', { 'class': 'xtm-reading' }, [number, unit]), plot, range
    ]);
    return { metric, number, unit, plot, range, node };
}

return view.extend({
    render: function() {
        const cards = metrics.map(makeCard);
        const updated = E('span', { 'class': 'xtm-time' }, _('Connecting…'));
        const message = E('div', { role: 'status', 'class': 'xtm-note' });
        const alarm = E('strong'), mapping = E('strong'), raw = E('strong');
        const root = E('div', { 'class': 'xtm330' }, [
            E('link', { rel: 'stylesheet', href: L.resource('xtm330/dashboard.css') }),
            E('div', { 'class': 'xtm-head' }, [
                E('h2', {}, _('WatchGuard XTM 330')), updated
            ]),
            E('p', {}, _('Cooling history for up to five minutes while this page is open. Each chart scales independently.')),
            message,
            E('div', { 'class': 'xtm-grid' }, cards.map(c => c.node)),
            E('h3', {}, _('Fan controller')),
            E('div', { 'class': 'xtm-panel' }, [
                E('div', {}, [E('span', {}, _('Controller')), E('strong', {}, 'W83793 · 0-002d')]),
                E('div', {}, [E('span', {}, _('Fan 1 alarm')), alarm]),
                E('div', {}, [E('span', {}, _('PWM1 output')), raw]),
                E('div', {}, [E('span', {}, _('Sensors mapped to PWM1')), mapping])
            ]),
            E('p', {}, _('PWM is the control signal as a percentage of 255. RPM is the measured fan speed.'))
        ]);
        let history = [], pending = null;

        function update(data) {
            const now = Date.now();
            const available = data && data.available === true;
            const d = available ? data : {};
            history = history.filter(s => s.at >= now - 300000 && s.at <= now).slice(-60);
            history.push({ at: now, data: d });
            cards.forEach(c => draw(c, history, now));
            updated.textContent = available ? _('Updated') + ' ' + new Date(now).toLocaleTimeString() : _('No live data');
            const missing = _('Unavailable');
            raw.textContent = Number.isFinite(d.pwm) ? d.pwm + ' / 255' : missing;
            alarm.textContent = d.alarm === 1 ? _('Active') : d.alarm === 0 ? _('Clear') : missing;
            mapping.textContent = Number.isFinite(d.map5) && Number.isFinite(d.map6)
                ? [d.map5 & 1 ? 'temp5' : '', d.map6 & 1 ? 'temp6' : ''].filter(Boolean).join(', ') || _('Neither')
                : missing;
            let warning = '';
            if (!data || data.available == null) warning = _('Cannot read cooling data. Retrying automatically.');
            else if (!available) warning = _('XTM 330 or W83793 not detected. Check the model and sensor driver.');
            else if (d.alarm === 1) warning = _('The controller reports a Fan 1 alarm.');
            else if (d.rpm === 0) warning = _('Fan 1 reports zero RPM. Check the fan and tachometer.');
            else if (metrics.some(m => value(d, m.key) == null)) warning = _('Some sensor readings are unavailable.');
            if (message.textContent !== warning) message.textContent = warning;
        }

        // poll.add() may call refresh immediately. Share the request with render().
        function refresh() {
            if (!pending) {
                pending = Promise.resolve().then(() => status())
                    .then(update, () => update(null))
                    .finally(() => { pending = null; });
            }
            return pending;
        }
        poll.add(refresh, 5);
        return refresh().then(() => root);
    },
    handleSaveApply: null,
    handleSave: null,
    handleReset: null
});
