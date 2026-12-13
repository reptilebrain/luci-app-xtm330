'use strict';
'require view';
'require form';
'require uci';
'require poll';

const config = 'xtm330-lcd';
const names = [_('Home'), _('Cooling'), _('Network'), _('System')];
const examples = [
    [' WatchGuard XTM 330 ', '      OpenWrt'],
    ['Temp 46 C / 46 C', 'Fan 1834 RPM 33%'],
    ['WAN: 192.0.2.10', 'LAN: 192.168.1.1'],
    ['CPU 12%  RAM 32%', 'Up 2d 03:14:15']
];

function settingsError(v) {
    const pages = v.pages.filter(p => p !== '-');
    if (!pages.length) return _('Choose at least one display page.');
    if (new Set(pages).size !== pages.length) return _('Use each page only once or select Skip.');
    if (pages.some(p => !/^[0-3]$/.test(p))) return _('Invalid display page.');
    for (const n of [v.timeout,v.rotation])
        if (!/^(0|[1-9][0-9]{0,4})$/.test(n) || +n > 86400)
            return _('Use whole seconds from 0 to 86400.');
    return '';
}

return view.extend({
    load() { return uci.load(config); },
    render() {
        const map = new form.Map(config, _('XTM 330 LCD'),
            _('Preview with sample data. Save & Apply restarts the display with the new settings.'));
        const section = map.section(form.NamedSection, 'main', 'display');
        section.addremove = false;
        const fields = {};
        function field(type,name,label,initial,help) {
            const o = section.option(type,name,label,help);
            o.default = initial;
            o.rmempty = false;
            fields[name] = o;
            return o;
        }
        function choice(name,label,initial,values,help) {
            const o = field(form.ListValue,name,label,initial,help);
            values.forEach(([key,title]) => o.value(key,title));
        }
        function timer(name,label,initial,help) {
            const o = field(form.Value,name,label,initial,help);
            o.datatype = 'range(0,86400)';
        }

        choice('light_mode',_('Backlight'),'0',[
            ['0',_('Automatic')],['1',_('Always on')],['2',_('Always off')]
        ],_('Fixed modes also lock the backlight button on the status page.'));
        timer('backlight_timeout',_('Backlight timeout (s)'),'30',
            _('Automatic mode only. Each key restarts this timer. Zero keeps the light on.'));
        timer('rotate_interval',_('Page rotation (s)'),'10',
            _('Zero disables rotation. In automatic mode a key pauses rotation for at least the backlight timeout.'));
        const slots = ['page1','page2','page3','page4'];
        const options = names.map((name,i) => [String(i),name]).concat([['-',_('Skip')]]);
        slots.forEach((name,i) => choice(name,_('Page')+' '+(i+1),String(i),options,
            i === 0 ? _('Choose the display order. Skip hides a slot. Keep at least one page.') : ''));
        const legacy = uci.get(config,'main','green_led');
        choice('led_mode',_('Arm/Disarm'),['1','true','yes','on'].includes(legacy) ? '1' : '0',[
            ['0',_('Off')],['1',_('Green')],['2',_('Red')],['3',_('Automatic (Fan 1 alarm)')]
        ],_('Automatic shows green when clear, red on alarm and no light if the sensor is unavailable.'));
        choice('led_blink',_('LED pattern'),'0',[
            ['0',_('Steady')],['25',_('Fast (25)')],['100',_('Slow (100)')]
        ],_('Hardware interval values. The preview approximates the blink rate.'));

        const value = name => fields[name].formvalue('main') ?? fields[name].default;
        const read = () => ({
            mode:value('light_mode'), timeout:value('backlight_timeout'), rotation:value('rotate_interval'),
            pages:slots.map(value), led:value('led_mode'), blink:value('led_blink')
        });
        const parse = map.parse.bind(map);
        map.parse = function() {
            const error = settingsError(read());
            return error ? Promise.reject(new Error(error)) : parse();
        };

        const screen = E('div',{'class':'fp-screen'});
        const lamp = E('span',{'class':'fp-lamp'});
        const caption = E('span',{'aria-live':'polite'});
        let index = 0, wake, rotate;
        function restart(manual) {
            const v = read();
            const t = Date.now();
            wake = t;
            rotate = t + 1000 * Math.max(+v.rotation,manual && v.mode === '0' ? +v.timeout : 0);
        }
        function draw() {
            const v = read(), pages = v.pages.filter(p => p !== '-');
            const error = settingsError(v);
            const now = Date.now();
            if (error) {
                caption.textContent = error;
                screen.textContent = 'Check settings\n ';
                lamp.setAttribute('data-led','0');
                return;
            }
            if (+v.rotation && now >= rotate) {
                index++;
                rotate = now + 1000 * +v.rotation;
            }
            index %= pages.length;
            const id = pages[index];
            const lit = v.mode === '1' || (v.mode === '0' && (!+v.timeout || now-wake < +v.timeout*1000));
            screen.setAttribute('data-lit',lit ? 'yes' : 'no');
            screen.textContent = examples[id].map(line => line.padEnd(20)).join('\n');
            lamp.setAttribute('data-led',v.led === '3' ? '1' : v.led);
            lamp.setAttribute('data-blink',v.blink);
            const text = [_('Preview'),names[id],(index+1)+' / '+pages.length,
                v.led === '3' ? _('Sample alarm clear') : ''].filter(Boolean).join(' · ');
            if (caption.textContent !== text) caption.textContent = text;
        }
        const pad = E('div',{'class':'fp-pad'},[
            ['▲',_('Up'),-1],['▼',_('Down'),1],['◀',_('Left'),-1],['▶',_('Right'),1]
        ].map(([symbol,label,delta]) => {
            const b = E('button',{type:'button','aria-label':label},symbol);
            b.onclick = () => {
                const n = read().pages.filter(p => p !== '-').length || 1;
                index = (index+n+delta)%n;
                restart(true);
                draw();
            };
            return b;
        }));
        const preview = E('div',{'class':'xtm330'},[
            E('link',{rel:'stylesheet',href:L.resource('xtm330/dashboard.css')+'?v=040'}),
            E('div',{'class':'fp'},[
                E('div',{'class':'fp-face'},[E('div',{'class':'fp-window'},[
                    E('div',{'class':'fp-indicator'},[E('span',{'class':'fp-label'},'Arm/\nDisarm'),lamp]),
                    screen,pad
                ])]),
                E('div',{'class':'fp-footer'},[caption,E('small',{},_('Page preview only. Open the live menu under Status → XTM330.'))])
            ])
        ]);
        function changed() { index = 0; restart(false); draw(); }
        const renderContents = map.renderContents.bind(map);
        map.renderContents = () => renderContents().then(root => {
            changed();
            return root;
        });
        return map.render().then(root => {
            root.addEventListener('change',changed);
            root.addEventListener('input',changed);
            root.addEventListener('cbi-dropdown-change',changed);
            poll.add(draw,1);
            return E('div',{},[preview,root]);
        });
    }
});
