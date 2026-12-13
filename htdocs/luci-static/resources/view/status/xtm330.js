'use strict';
'require view';
'require rpc';
'require poll';

const readStatus = rpc.declare({
    object: 'luci.xtm330', method: 'status', params: ['history'], expect: { '': {} }
});
const finite = Number.isFinite;
const pct = n => finite(n) ? Math.round(n * 100 / 255) : null;
const deg = n => finite(n) ? Math.round(n / 100) / 10 : null;
const fmt = (n, unit) => finite(n) ? n + unit : '—';
const el = (tag, cls, content) => E(tag, { 'class': cls }, content);
const clock = (s, seconds) => new Date(s * 1000).toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit', ...(seconds ? {second: '2-digit'} : {}), hourCycle: 'h23'
});
const colors = ['#078575', '#d07117', '#3575ca', '#8556bd'];

function svg(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
}

function scale(values, step, fallback) {
    if (!values.length) return fallback;
    let lo = Math.min(...values), hi = Math.max(...values);
    while (hi - lo > step * 3) step *= 2;
    const base = Math.floor((lo + hi) / (2 * step)) * step - 2 * step;
    const bottom = lo >= 0 ? Math.max(0, Math.min(base, Math.floor(lo / step) * step)) : base;
    return [bottom, Math.max(bottom + 4 * step, Math.ceil(hi / step) * step)];
}

function graph(label) {
    const yaxis = el('div', 'xt-y'), xaxis = el('div', 'xt-x');
    const plot = svg('svg', { viewBox: '0 0 600 160', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const tip = el('div','xt-tip'), cursor = el('div','xt-cursor');
    const surface = E('div', { 'class':'xt-surface', tabindex: '0', role:'group', 'aria-label': label },
        [plot, cursor, tip]);
    const node = el('div','xt-graph',[yaxis, surface, xaxis]);
    let points = [], selected = -1, pointer = null;

    function hide() {
        tip.hidden = cursor.hidden = true;
        pointer = null;
        selected = -1;
    }
    function show(i) {
        if (!points.length) return hide();
        selected = Math.max(0, Math.min(i, points.length-1));
        const p = points[selected];
        tip.textContent = p.text;
        tip.hidden = cursor.hidden = false;
        cursor.style.left = (p.x * 100) + '%';
        tip.style.left = Math.max(0, Math.min(surface.clientWidth - tip.offsetWidth,
            p.x * surface.clientWidth - tip.offsetWidth / 2)) + 'px';
    }
    function nearest(x) {
        let i = 0;
        for (let j = 1; j < points.length; j++)
            if (Math.abs(points[j].x-x) < Math.abs(points[i].x-x)) i = j;
        show(i);
    }
    hide();
    surface.onpointermove = surface.onpointerdown = e => {
        const rect = surface.getBoundingClientRect();
        pointer = (e.clientX - rect.left) / rect.width;
        nearest(pointer);
    };
    surface.onpointerleave = e => { if (e.pointerType !== 'touch') hide(); };
    surface.onblur = hide;
    surface.onkeydown = e => {
        if (e.key === 'Escape') return hide();
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
        e.preventDefault();
        pointer = null;
        show(e.key === 'Home' ? 0 : e.key === 'End' || selected < 0 ?
            points.length - 1 : selected + (e.key === 'ArrowLeft' ? -1 : 1));
    };

    function draw(range, ticks, rows, series, gap, marker) {
        const [low, high] = range;
        const y = n => 156 - 152 * (n - low) / (high - low);
        const line = (d, color, width, dashed) => svg('path', {
            d, fill:'none', stroke:color, 'stroke-width':width, 'stroke-linejoin':'round',
            'stroke-dasharray': dashed ? '6 5' : 'none', 'vector-effect':'non-scaling-stroke'
        });
        yaxis.replaceChildren(...Array.from({ length: 5 }, (_,i) =>
            E('span',{},String(+(high - i * (high-low) / 4).toFixed(1)))));
        xaxis.replaceChildren(...ticks.map(t => E('span',{},t)));
        plot.replaceChildren();
        for (let j = 0; j < 5; j++) {
            const h = 4 + j * 38;
            plot.appendChild(line('M0 '+h+'H600','rgba(130,145,160,.28)',1));
        }
        points = rows;
        for (const [idx,color,dashed] of series) {
            let path = '', last = null;
            rows.forEach((p,i) => {
                const v = p.values[idx];
                if (!finite(v)) { last = null; return; }
                const x = 4 + p.x * 592;
                const start = last == null || p.t - last > gap;
                path += (start ? 'M' : 'L') + x.toFixed(2) + ' ' + y(v).toFixed(2) + ' ';
                if (marker || start || i === rows.length-1)
                    plot.appendChild(svg('circle',{ cx:x, cy:y(v), r:dashed ? 2.4 : 3.8, fill:color }));
                last = p.t;
            });
            if (path) plot.appendChild(line(path,color,dashed ? 2.5 : 2.8,dashed));
        }
        if (marker && finite(marker.value)) {
            const x = 4 + marker.x * 592;
            plot.appendChild(line('M'+x+' 156V'+y(marker.value),'currentColor',1.2,true));
            plot.appendChild(svg('circle',{cx:x,cy:y(marker.value),r:7,fill:'currentColor',stroke:'#fff','stroke-width':2}));
            points = rows.concat(marker).sort((a,b) => a.x-b.x);
        }
        if (pointer != null) nearest(pointer);
        else if (selected >= 0) show(selected);
    }
    return {node, draw};
}

function historyRows(samples, now, seconds) {
    return samples.filter(r => r[0] >= now-seconds && r[0] <= now).map(r => ({
        t:r[0], x:1-(now-r[0])/seconds, values:[deg(r[1]),deg(r[2]),r[3]],
        text:clock(r[0],true)+'  ·  T5 '+fmt(deg(r[1]),' °C')+'  ·  T6 '+fmt(deg(r[2]),' °C')+'  ·  '+fmt(r[3],' RPM')
    }));
}

function curveRows(d) {
    const a = d.curve5 || [], b = d.curve6 || [];
    const equal = JSON.stringify(a) === JSON.stringify(b);
    const temps = Array.from(new Set(a.concat(b).map(p => p[0]/1000))).sort((x,y) => x-y);
    const mapped = [5,6].filter(n => d['map'+n] & 1);
    const readings = mapped.map(n => deg(d['temp'+n])).filter(finite);
    const hot = readings.length ? Math.max(...readings) : null;
    const duty = pct(d.pwm);
    const bounds = temps.concat(finite(hot) ? [hot] : []);
    const low = Math.min(30, Math.floor(Math.min(...bounds)/5)*5);
    const high = Math.max(60, Math.ceil(Math.max(...bounds)/5)*5);
    const pos = n => (n-low)/(high-low);
    const rows = temps.map(t => {
        const values = [a,b].map(c => pct(c.find(p => p[0] === t*1000)?.[1]));
        return { t, x:pos(t), values, text:t+' °C  ·  '+(equal ? fmt(values[0],'%') :
            'T5 '+fmt(values[0],'%')+'  ·  T6 '+fmt(values[1],'%')) };
    });
    const marker = finite(hot) && finite(duty) ? { x:pos(hot), value:duty,
        text:_('Measured')+'  ·  '+hot+' °C  ·  '+duty+'%' } : null;
    return {rows, marker, equal, ticks:[low,(low+high)/2,high].map(v=>v+' °C')};
}

const panelObject = 'luci.xtm330.panel';
const readPanel = rpc.declare({ object: panelObject, method: 'status', expect: { '': {} } });
const controlPanel = rpc.declare({
    object: panelObject, method: 'control', params: ['action'], reject: true
});
const checkPanelAccess = rpc.declare({
    object: 'session', method: 'access', params: ['scope','object','function'], expect: { access: false }
});

const readPorts = rpc.declare({object:'luci.xtm330',method:'ports',expect:{'':{}}});

function networkPorts() {
    let selected = 0, rows = [], last = null, pending;
    const linkLabel = p => p?.link === 'up' ?
        (p.speed ? p.speed+' Mbit/s' : _('Link up')) :
        p?.link === 'down' ? _('No link') : p?.link === 'disabled' ? _('Down') : _('Unavailable');
    const rate = value => !finite(value) ? '—' :
        value >= 1e6 ? (value/1e6).toFixed(2)+' Mbit/s' :
        value >= 1e3 ? (value/1e3).toFixed(1)+' kbit/s' : Math.round(value)+' bit/s';
    const details = el('div','fp-port-details');
    const names = [], speeds = [], activity = [], timers = [];
    const jacks = Array.from({length:7},(_,i) => {
        names[i] = el('span','fp-number',String(i));
        speeds[i] = el('span','fp-speed');
        activity[i] = el('span','fp-activity');
        const b = E('button',{type:'button','class':'fp-port'},[
            el('span','fp-rj',[activity[i],speeds[i],el('span','fp-pins')]),names[i]
        ]);
        b.onclick = () => { selected=i; describe(); };
        return b;
    });
    function describe() {
        jacks.forEach((b,i) => b.setAttribute('aria-pressed',String(i === selected)));
        const p = rows[selected];
        const duplex = p?.duplex === 'full' ? _('Full duplex') : p?.duplex === 'half' ? _('Half duplex') : '';
        const label = E('strong',{});
        label.textContent = ['port'+selected,p?.master,linkLabel(p),duplex].filter(Boolean).join(' · ');
        const detail = (name,value) => el('span','fp-rate',[E('b',{},name),E('span',{},rate(value))]);
        const count = rows.filter(r => r?.link === 'up').length;
        details.replaceChildren(label,detail(_('RX'),p?.inRate),detail(_('TX'),p?.outRate),
            E('small',{},rows.length ? count+' / 7 '+_('links up') : _('Port data unavailable')));
    }
    function update(result) {
        const next = Array.isArray(result?.ports) && result.ports.length === 7 ? result.ports : [];
        const dt = result?.uptime - last;
        rows = next.map((p,i) => {
            const old = rows[i];
            const valid = p?.link === 'up' && old?.link === 'up' && old.speed === p.speed &&
                finite(last) && finite(result.uptime) && dt > 0 && dt < 5 &&
                [p.rx,p.tx,old.rx,old.tx].every(n => Number.isSafeInteger(n) && n >= 0) &&
                p.rx >= old.rx && p.tx >= old.tx;
            return valid ? {...p,inRate:(p.rx-old.rx)*8/dt,outRate:(p.tx-old.tx)*8/dt} : p;
        });
        last = result?.uptime;
        jacks.forEach((b,i) => {
            const p = rows[i];
            const title = 'port'+i+' · '+linkLabel(p);
            b.setAttribute('title',title);
            b.setAttribute('aria-label',title);
            b.setAttribute('data-link',p?.link || 'unknown');
            speeds[i].setAttribute('data-speed',String(p?.speed || 0));
            clearTimeout(timers[i]);
            const active = p?.inRate > 0 || p?.outRate > 0;
            activity[i].setAttribute('data-pulse',String(active));
            if (active) timers[i] = setTimeout(() => activity[i].setAttribute('data-pulse','false'),220);
        });
        describe();
    }
    function refreshPorts() {
        if (!pending) pending = Promise.resolve().then(() => readPorts())
            .then(update,() => update(null)).finally(() => { pending=null; });
        return pending;
    }
    update(null);
    poll.add(refreshPorts,1);
    refreshPorts();
    return { bank:el('div','fp-bank',jacks), details };
}

function frontPanel() {
    const network = networkPorts();
    const ethernet = el('div','fp-ethernet',[
        el('div','fp-brand',[E('strong',{},'WatchGuard'),E('span',{},'XTM 330')]),network.bank]);
    const face = el('div','fp-face fp-port-face',[ethernet]);
    const status = el('small','fp-footer');
    const node = el('section','fp',[face, network.details, status]);
    let installed = null;
    const screen = el('div','fp-screen');
    const lamp = el('span','fp-lamp');
    const info = el('span','fp-info');
    const hint = el('small','fp-hint');
    const power = el('span','fp-lamp');
    const disk = el('span','fp-lamp');
    function indicator(label, lens, description) {
        return E('div', { 'class':'fp-indicator', title:description, 'aria-label':description },
            [el('span','fp-label',label), lens]);
    }
    const unavailable = _('Flash activity unavailable');
    const diskIndicator = indicator(_('Disk'), disk, unavailable);
    let lastCount = null, pulseTimer;
    function updateDisk(count) {
        const valid = Number.isSafeInteger(count) && count >= 0;
        const description = valid ? _('Flash bus activity sampled every second (estimated)') : unavailable;
        diskIndicator.setAttribute('title', description);
        diskIndicator.setAttribute('aria-label', description);
        if (!valid || lastCount === null || count < lastCount) {
            clearTimeout(pulseTimer);
            disk.setAttribute('data-led', '0');
        } else if (count > lastCount) {
            clearTimeout(pulseTimer);
            disk.setAttribute('data-led', 'yellow');
            pulseTimer = setTimeout(() => disk.setAttribute('data-led', '0'), 350);
        }
        lastCount = valid ? count : null;
    }
    const indicators = el('div','fp-indicators',[
        indicator('⏻', power, _('Power inferred from panel connectivity')),
        indicator('Arm/\nDisarm', lamp, _('Arm/Disarm LED (last confirmed command)')),
        diskIndicator
    ]);
    const keys = [
        ['up',1,'▲',_('Up')], ['down',2,'▼',_('Down')],
        ['left',4,'◀',_('Left')], ['right',8,'▶',_('Right')]
    ];
    let writable = false, busy = false, state = {}, generation = 0;
    const buttons = [];
    function button(action, label, title) {
        const b = E('button', { type:'button', 'class':'fp-'+action, title, 'aria-label':title }, label);
        b.disabled = true;
        b.onclick = () => send(action === 'light' ? (state.light ? 'off' : 'on') : action);
        buttons.push(b);
        return b;
    }
    const arrows = keys.map(([action,code,symbol,title]) => button(action,symbol,title));
    const pad = el('div','fp-pad',arrows);
    const light = button('light',_('Backlight'),_('Toggle backlight'));
    const controls = el('div','fp-tools',[
        light, el('span','',_('Test LED (5 s)')),
        button('green',_('Green'),_('Test green LED')),
        button('red',_('Red'),_('Test red LED')),
        button('reset',_('Stop'),_('Stop LED test'))
    ]);
    function paint(d) {
        state = d?.online && d.rows?.length === 2 ? d : {};
        const live = !!state.online;
        screen.textContent = live ? state.rows.join('\n') : _('Panel unavailable');
        screen.setAttribute('data-lit', state.light ? 'yes' : 'no');
        power.setAttribute('data-led',live ? '1' : '0');
        lamp.setAttribute('data-led', String(state.led || 0));
        lamp.setAttribute('data-blink', String(state.blink || 0));
        const page = [_('Home'),_('Cooling'),_('Network'),_('System')][state.page];
        const location = state.menu ? [state.menu,state.selection].filter(Boolean).join(' › ') : page;
        const guide = state.menu ? _('▲ ▼ Browse · ◀ Back · ▶ Select') :
            _('▲ ▼ Pages · ▶ Main menu');
        info.textContent = live ? [location, state.key ? (state.remote ? _('LuCI key') : _('Physical key')) : '',
            state.testing ? _('LED test') : ''].filter(Boolean).join(' · ') : _('Offline');
        hint.textContent = !live ? _('Check the LCD service and permissions.') :
            writable ? (_('Live panel')+' · '+(state.menu == null ? _('Controls operate the physical panel.') : guide)) :
            _('Read only');
        light.textContent = state.light ? _('Backlight on') : _('Backlight off');
        light.setAttribute('aria-pressed',String(!!state.light));
        buttons.forEach(b => { b.disabled = busy || !live || !writable; });
        if (state.mode) {
            light.disabled = true;
            light.textContent = state.mode === 1 ? _('Always on') : _('Always off');
        }
        buttons[buttons.length-1].disabled ||= !state.testing;
        keys.forEach(([,code],i) => arrows[i].setAttribute('data-active',String(state.key === code)));
    }
    async function send(action) {
        if (!installed || busy || !writable || !state.online) return;
        busy = true;
        generation++;
        paint(state);
        let result;
        try { result = await controlPanel(action); }
        catch (err) { writable = false; }
        finally { busy = false; }
        paint(result);
        if (!result?.online) hint.textContent = _('Command failed. Check access and the LCD service.');
    }
    async function refreshPanel() {
        if (!installed || busy) return;
        const id = ++generation;
        let result;
        try { result = await readPanel(); } catch (err) { result = null; }
        if (id === generation) {
            updateDisk(result?.flash_irq);
            paint(result);
        }
    }
    const display = el('div','fp-window',[indicators, screen, pad]);
    const footer = el('div','fp-footer',[el('div','fp-status',[info,hint]),controls]);
    function updateComponents(c) {
        const labels = [];
        if (c) {
            labels.push(_('LCD')+' · '+(!c.lcd ? _('Not installed') :
                c.settings ? _('Installed') : _('Settings unavailable')));
            labels.push(_('Fan control')+' · '+(c.fan ? _('Installed') : _('Not installed')));
        }
        status.textContent = labels.join('  •  ');
        // Older RPC backends do not report components. Keep the existing panel.
        const enabled = c ? !!c.lcd : true;
        if (enabled === installed) return;
        const wasInstalled = installed;
        installed = enabled;
        generation++;
        writable = false;
        paint(null);
        if (!enabled) {
            if (wasInstalled) poll.remove(refreshPanel);
            updateDisk(null);
            face.replaceChildren(ethernet);
            node.replaceChildren(face, network.details, status);
            return;
        }
        face.replaceChildren(ethernet, display);
        node.replaceChildren(face, network.details, footer, status);
        checkPanelAccess('ubus',panelObject,'control').then(allowed => {
            writable = allowed === true || allowed === 1;
            paint(state);
        }, () => paint(state));
        poll.add(refreshPanel, 1);
        refreshPanel();
    }
    return { node, updateComponents };
}

return view.extend({
    render: function() {
        const temp = graph(_('Temperature history in degrees Celsius'));
        const fan = graph(_('Fan speed history in RPM'));
        const curve = graph(_('Configured PWM duty by temperature'));
        const t5 = E('strong'), t6 = E('strong'), rpm = E('strong'), pwm = E('strong');
        const tempFoot = E('small'), fanFoot = E('small'), raw = E('span'), fill = E('div');
        const description = E('div'), measured = E('strong'), controller = E('div');
        const timeLabel = E('small'), historyLabel = E('small');
        const note = E('div',{ role:'status', 'class':'xt-note' });
        const choices = [[300,'5 min'],[900,'15 min'],[3600,'1 h'],[86400,'24 h']];
        let seconds = 300, pending = null, now = 0, archive = [], live = [], data = {}, fetched = 0;
        const buttons = choices.map(([duration,title]) => {
            const btn = E('button',{type:'button','aria-pressed':String(duration === seconds)},title);
            btn.onclick = () => {
                seconds = duration;
                buttons.forEach(b => b.setAttribute('aria-pressed',String(b === btn)));
                drawHistory();
            };
            return btn;
        });
        const panel = (title,nodes) => el('section','xt-panel',[el('h3','xt-title',title),...nodes]);
        const front = frontPanel();
        const root = el('div','xtm330',[
            E('link',{rel:'stylesheet',href:L.resource('xtm330/dashboard.css')+'?v=060'}),
            el('div','xt-head',[E('h2',{},_('WatchGuard XTM 330')),timeLabel]),
            front.node,
            el('div','xt-head xt-controls',[el('div','xt-buttons',buttons),historyLabel]),
            note,
            el('div','xt-grid',[
                panel(_('Temperature (°C)'),[
                    el('div','xt-values',[el('span','xt-t5',[_('Temp 5')+' ',t5]),el('span','xt-t6',[_('Temp 6')+' ',t6])]),
                    temp.node,tempFoot]),
                panel(_('Fan 1 speed (RPM)'),[el('div','xt-values',[rpm]),fan.node,fanFoot]),
                panel(_('PWM1 duty cycle'),[
                    el('div','xt-values',[pwm,raw]),
                    el('div','xt-meter',[fill]),
                    el('div','xt-ticks',['0%','25%','50%','75%','100%'].map(v=>E('span',{},v))),
                    el('p','xt-caption',_('PWM is the fan control signal. RPM shows the actual speed.')),
                    controller]),
                panel(_('Configured fan curve (PWM %)'),[el('div','xt-values',[measured]),curve.node,description])
            ]),
            el('p','xt-hint',_('Hover, tap or use the arrow keys on a chart to inspect a sample. History is kept in router RAM and resets on reboot.'))
        ]);

        function drawHistory() {
            const cutoff = live.length ? live[0][0] : now+1;
            const rows = historyRows(archive.filter(r => r[0] < cutoff).concat(live),now,seconds);
            const ticks = [clock(now-seconds),clock(now-seconds/2),_('Now')];
            const temps = rows.flatMap(p=>p.values.slice(0,2)).filter(finite);
            const speeds = rows.map(p=>p.values[2]).filter(finite);
            const gap = seconds > 900 ? 95 : 13;
            temp.draw(scale(temps,2,[40,48]),ticks,rows,[[0,colors[0],false],[1,colors[1],true]],gap);
            fan.draw(scale(speeds,25,[0,2000]),ticks,rows,[[2,colors[2],false]],gap);
            const range = (v,unit) => v.length ? _('Min')+' '+Math.min(...v)+'  ·  '+_('Max')+' '+Math.max(...v)+unit : _('No samples');
            const same = rows.length && rows.every(r => finite(r.values[0]) && r.values[0] === r.values[1]);
            tempFoot.textContent = range(temps,' °C')+(same ? '  ·  '+_('Both sensors overlap') : '');
            fanFoot.textContent = range(speeds,' RPM');
            historyLabel.textContent = rows.length ? _('First sample')+' '+clock(rows[0].t,true)+'  ·  '+rows.length+' '+_('samples') : _('Waiting for history');
        }

        function update(result) {
            if (result?.available != null) front.updateComponents(result.components);
            const d = result?.available ? result : {};
            data = d;
            now = d.at || Math.floor(Date.now()/1000);
            if (d.history) {
                try {
                    const log = JSON.parse(d.history);
                    const first = log.recent[0]?.[0] || now;
                    archive = log.minutes.filter(r=>r[0]<first).concat(log.recent);
                    live = [];
                    fetched = now;
                } catch (_) { fetched = 0; }
            }
            live = live.filter(r => r[0] > now-900 && r[0] < now).slice(-180);
            live.push([now,d.temp5,d.temp6,d.rpm]);
            const missing = _('Unavailable');
            t5.textContent = fmt(deg(d.temp5),' °C');
            t6.textContent = fmt(deg(d.temp6),' °C');
            rpm.textContent = fmt(d.rpm,' RPM');
            pwm.textContent = fmt(pct(d.pwm),'%');
            raw.textContent = finite(d.pwm) ? d.pwm+' / 255' : missing;
            fill.style.width = (pct(d.pwm) || 0)+'%';
            const alarm = d.alarm === 1 ? _('Active') : d.alarm === 0 ? _('Clear') : missing;
            const mapping = finite(d.map5) && finite(d.map6) ?
                [d.map5 & 1 ? 'temp5' : '', d.map6 & 1 ? 'temp6' : ''].filter(Boolean).join(', ') || _('Neither') : missing;
            const detail = (label,v) => el('div','xt-detail',[E('span',{},label),E('b',{},v)]);
            controller.replaceChildren(detail(_('Controller'),d.chip || missing),detail(_('Fan 1 alarm'),alarm),
                detail(_('Mapped to PWM1'),mapping));
            timeLabel.textContent = d.available ? _('Updated')+' '+clock(now,true)+'  ·  '+_('Every 5 seconds') : _('No live data');
            let warning = '';
            if (!result || result.available == null) warning = _('Cannot read cooling data. Retrying automatically.');
            else if (!d.available) warning = _('XTM 330 or W83793 not detected. Check the model and sensor driver.');
            else if (d.alarm === 1) warning = _('The controller reports a Fan 1 alarm.');
            else if (d.rpm === 0) warning = _('Fan 1 reports zero RPM. Check the fan and tachometer.');
            else if (![d.temp5,d.temp6,d.rpm,d.pwm].every(finite)) warning = _('Some sensor readings are unavailable.');
            if (note.textContent !== warning) note.textContent = warning;
            drawHistory();
            const c = curveRows(d);
            curve.draw([0,100],c.ticks,c.rows,c.equal ? [[0,colors[3],false]] :
                [[0,colors[0],false],[1,colors[1],true]],Infinity,c.marker);
            measured.textContent = c.marker?.text || _('No measured point');
            description.textContent = !c.rows.length ? _('Curve unavailable') :
                (c.equal ? _('Temp 5 and 6 share the same curve.') : _('Solid line: Temp 5. Dashed line: Temp 6.'))+
                ' '+_('The dot shows measured PWM at the warmer mapped sensor.');
        }

        function refresh() {
            if (!pending) {
                const needHistory = !fetched || now-fetched >= 60 || now < fetched || !data.available;
                pending = Promise.resolve().then(() => readStatus(needHistory))
                    .then(update, () => update(null)).finally(() => { pending = null; });
            }
            return pending;
        }
        poll.add(refresh, 5);
        return refresh().then(() => root);
    },
    handleSaveApply: null, handleSave: null, handleReset: null
});
