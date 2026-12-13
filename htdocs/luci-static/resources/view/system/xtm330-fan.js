'use strict';
'require view';
'require ui';
'require rpc';
'require poll';

const baseline = [[30,84],[40,84],[46,84],[50,84],[54,88],[57,96],[60,252]];
const clone = points => points.map(pair => pair.slice());
const encode = points => points.map(pair => pair.join(':')).join(',');
const pct = n => Math.round(n * 100 / 255) + '%';
const read = rpc.declare({object:'luci.xtm330',method:'status',expect:{'':{}}});
const permission = rpc.declare({object:'session',method:'access',params:['scope','object','function'],expect:{access:false}});
const command = method => rpc.declare({object:'luci.xtm330.fan',method,
    params:['curve','expected'],expect:{'':{}},reject:true});
const check = command('check'), apply = command('apply');

function validate(points) {
    if (points.length !== 7) return _('Seven points are required.');
    let last = 29, floor = 84;
    for (const [i,[t,p]] of points.entries()) {
        if (!Number.isInteger(t) || t <= last || t > 60)
            return _('Temperatures must rise in whole degrees from 30 to 60 °C.');
        if (!Number.isInteger(p) || p % 4 || p < floor || p > 252)
            return _('PWM must stay level or rise in steps of 4 from 84 to 252.');
        if (i >= 4 && (t > baseline[i][0] || p < baseline[i][1]))
            return _('Reach PWM 88 by point 5 (≤54 °C), 96 by point 6 (≤57 °C) and 252 at 60 °C.');
        last = t;
        floor = p;
    }
    return last === 60 ? '' : _('The final point must be 60 °C at PWM 252.');
}

function current(d) {
    if (!d?.available || d.map5 !== 1 || d.map6 !== 1 ||
        !Array.isArray(d.curve5) || JSON.stringify(d.curve5) !== JSON.stringify(d.curve6)) return null;
    const points = d.curve5.map(([t,p]) => [t/1000,p]);
    return validate(points) ? null : points;
}

function health(d) {
    if (d?.components?.fan === false) return _('Fan control is not installed.');
    if (!d?.available) return _('Live readings unavailable.');
    if (d.alarm !== 0 || !Number.isFinite(d.rpm) || d.rpm <= 0)
        return _('Check Fan 1 speed and alarm before applying.');
    if (![d.temp5,d.temp6].every(t => Number.isFinite(t) && t >= 0 && t < 60000))
        return _('Both sensors must report a temperature below 60 °C.');
    return '';
}

function svg(tag, attrs, text) {
    const n = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k,v);
    if (text != null) n.textContent = text;
    return n;
}
const el = (cls,children) => E('div',{'class':cls},children);
function button(label,fn,cls='') {
    const b = E('button',{type:'button','class':'btn cbi-button '+cls},label);
    b.onclick = fn;
    return b;
}

return view.extend({
    load() {
        return Promise.all([read().catch(() => null),
            permission('ubus','luci.xtm330.fan','apply').catch(() => false)]);
    },
    render([data,allowed]) {
        if (data?.components?.fan === false) return E('p',{},health(data));
        let saved = current(data);
        if (!saved) return E('p',{},_('Cannot edit this configuration. Check PWM1 mappings and both sensor curves on the XTM 330 status page.'));
        let draft = clone(saved), busy = false, drag = null, selected = 4, seq = 0;
        const live = el('xf-live'), note = E('div',{'role':'status','class':'xf-note'});
        const message = E('div',{'role':'status','class':'xf-result'});
        const summary = E('strong',{});
        const fields = [], outputs = [], handles = [];
        const plot = svg('svg',{viewBox:'0 0 600 320','aria-label':_('Fan curve preview')});
        const x = t => 55+(t-30)*17;
        const y = p => 274-(p-80)*1.4;
        const line = (attrs) => svg('line',attrs);
        for (const p of [84,120,168,216,252]) {
            plot.appendChild(line({x1:55,x2:565,y1:y(p),y2:y(p),'class':'xf-grid'}));
            plot.appendChild(svg('text',{x:36,y:y(p)+5,'text-anchor':'end'},p));
        }
        for (let t=30;t<=60;t+=5) {
            plot.appendChild(line({x1:x(t),x2:x(t),y1:33,y2:269,'class':'xf-grid'}));
            plot.appendChild(svg('text',{x:x(t),y:294,'text-anchor':'middle'},t+'°'));
        }
        plot.appendChild(svg('text',{x:14,y:18},'PWM'));
        const original = svg('polyline',{'class':'xf-original'});
        const preview = svg('polyline',{'class':'xf-preview'});
        plot.appendChild(original);
        plot.appendChild(preview);
        const rows = baseline.map(([temp,pwm],i) => {
            const handle = svg('circle',{r:9,'class':'xf-point','data-index':i});
            plot.appendChild(handle);
            handles.push(handle);
            fields[i] = ['°C','PWM'].map((unit,j) => {
                const input = E('input',{type:'number',step:j?4:1,min:j?84:30,max:j?252:60,
                    'aria-label':_('Point')+' '+(i+1)+' '+unit});
                input.onfocus = () => { selected=i; update(); };
                input.oninput = () => {
                    draft[i][j] = input.value === '' ? NaN : Number(input.value);
                    message.textContent = '';
                    update();
                };
                return input;
            });
            outputs[i] = E('span',{});
            return el('xf-row',[E('b',{},String(i+1)),...fields[i],outputs[i]]);
        });
        function sync() {
            draft.forEach((pair,i) => pair.forEach((v,j) => { fields[i][j].value = String(v); }));
            update();
        }
        function reset(points) { draft=clone(points); message.textContent=''; sync(); }
        const restore = button(_('Tested curve'),() => reset(baseline));
        const discard = button(_('Discard changes'),() => reset(saved));
        const save = button(_('Review changes'),review,'cbi-button-positive');
        const coordinates = points => points.map(([t,p]) => x(t)+','+y(p)).join(' ');
        function blocker() {
            const active = current(data);
            return health(data) || (!active || encode(active) !== encode(saved) ?
                _('The active curve changed. Reload this page before editing.') : '');
        }
        function update() {
            const error = validate(draft);
            const problem = error || blocker();
            const dirty = encode(saved) !== encode(draft);
            const visible = error ? saved : draft;
            original.setAttribute('points',coordinates(saved));
            preview.setAttribute('points',error ? '' : coordinates(draft));
            visible.forEach(([t,p],i) => {
                const h=handles[i];
                h.setAttribute('cx',x(t));
                h.setAttribute('cy',y(p));
                h.setAttribute('data-selected',String(i===selected));
                rows[i].setAttribute('data-selected',String(i===selected));
                outputs[i].textContent = error ? '—' : pct(p);
                fields[i].forEach(input => { input.disabled=busy || i===6; });
            });
            const [t,p]=visible[selected];
            summary.textContent = _('Point')+' '+(selected+1)+' · '+t+' °C · PWM '+p+' · '+pct(p);
            note.textContent = problem || (!allowed ? _('Read only. You can preview changes.') :
                dirty ? _('Preview only. The controller still uses the active curve.') : _('Both sensors use this curve.'));
            note.setAttribute('data-error',String(!!problem));
            save.disabled = busy || !allowed || !dirty || !!problem;
            restore.disabled = busy;
            discard.disabled = busy || !dirty;
            live.textContent = health(data) || [data.temp5/1000+' °C',data.temp6/1000+' °C',data.rpm+' RPM',
                'PWM '+data.pwm].join('   ·   ');
        }
        handles.slice(0,6).forEach((h,i) => {
            h.onpointerdown = e => {
                if (busy || validate(draft) || drag !== null || e.button !== 0) return;
                e.preventDefault();
                plot.setPointerCapture(e.pointerId);
                drag=e.pointerId;
                selected=i;
                update();
            };
        });
        plot.onpointermove = e => {
            if (drag === null || drag !== e.pointerId || busy) return;
            const pt = plot.createSVGPoint();
            pt.x=e.clientX; pt.y=e.clientY;
            const pos=pt.matrixTransform(plot.getScreenCTM().inverse());
            const i=selected;
            const [a,b]=draft[i-1] || [29,84];
            const [c,d]=draft[i+1];
            const t=Math.round(30+(pos.x-55)/17);
            const p=4*Math.round((80+(274-pos.y)/1.4)/4);
            draft[i]=[Math.max(a+1,Math.min(c-1,i>=4?baseline[i][0]:60,t)),
                Math.min(d,Math.max(b,baseline[i][1],p))];
            message.textContent='';
            sync();
        };
        plot.onpointerup = plot.onpointercancel = plot.onlostpointercapture = () => { drag=null; };

        async function refresh() {
            if (busy) return;
            const id=++seq;
            const next=await read().catch(() => null);
            if (id===seq) { data=next; update(); }
        }
        async function review() {
            if (save.disabled) return;
            busy=true;
            seq++;
            update();
            const next=encode(draft), expected=encode(saved);
            const unlock=() => { busy=false; update(); };
            try {
                if (!(await check(next,expected)).ok) throw Error();
            } catch (e) {
                message.textContent=_('Preflight failed. Check the service version, current curve and sensor status.');
                unlock();
                return;
            }
            const cancel=button(_('Cancel'),() => { ui.hideModal(); unlock(); });
            const confirm=button(_('Apply and save'),async () => {
                if (confirm.disabled) return;
                confirm.disabled=cancel.disabled=true;
                try {
                    const result=await apply(next,expected);
                    data=await read();
                    const active=current(data);
                    if (!result.ok || !active || encode(active)!==next) throw Error();
                    saved=active;
                    message.textContent=_('Saved and verified on both sensor channels.');
                } catch (e) {
                    message.textContent=_('Could not verify the change. Check current speed and controller status before retrying.');
                    data=null;
                } finally {
                    ui.hideModal();
                    unlock();
                    refresh();
                }
            },'cbi-button-positive');
            ui.showModal(_('Apply to Temp 5 and Temp 6?'),[
                E('p',{},_('This programs PWM1 immediately and saves the curve for startup. Fan speed follows the new curve. Recovery after a failure may run the fan at full speed for several minutes.')),
                E('pre',{},draft.map(([t,p],i) => (i+1)+'.  '+saved[i][0]+' °C / '+saved[i][1]+' → '+t+' °C / '+p).join('\n')),
                el('right',[cancel,confirm])
            ]);
        }
        sync();
        poll.add(refresh,5);
        return el('xt-fan',[
            E('link',{rel:'stylesheet',href:L.resource('xtm330/fan.css')+'?v=050'}),
            el('xf-head',[E('h2',{},_('Fan curve')),live]),
            E('p',{},_('Drag a point or enter values. Both sensors share the same seven points. The higher cooling request controls Fan 1.')),
            el('xf-layout',[
                el('xf-card',[el('xf-head',[summary,el('xf-key',[_('Active · dashed'),E('b',{},_('Preview · solid'))])]),plot,
                    E('small',{},_('Lines connect the configured points. PWM is a control signal, not a measured fan speed.'))]),
                el('xf-card',[el('xf-row',['#','°C','PWM','%'].map(label => E('span',{},label))),...rows])
            ]),
            el('xf-head',[note,el('xf-actions',[restore,discard,save])]),message,
            E('p',{},_('PWM 84 was the lowest running value on the tested unit. The last point is fixed at 60 °C / 252. Monitor temperatures and RPM after applying.'))
        ]);
    },
    handleSaveApply:null, handleSave:null, handleReset:null
});
