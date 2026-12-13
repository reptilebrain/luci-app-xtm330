'use strict';

// Exercise the LuCI view without credentials, a router or third-party modules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
class Element {
    constructor(tag, attrs, children = []) {
        this.tag = tag;
        this.style = {};
        this.attrs = attrs || {};
        this.children = [].concat(children);
    }
    appendChild(n) { this.children.push(n); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(k, v) { this.attrs[k] = v; }
    set textContent(value) { this.children = [String(value)]; }
    get textContent() { return this.children.map(c => typeof c === 'string' ? c : c.textContent).join(' '); }
}
const E = (tag, attrs, children) => new Element(tag, attrs, children);
const src = fs.readFileSync('htdocs/luci-static/resources/view/status/xtm330.js', 'utf8');
const curve = [[30000,84],[40000,84],[46000,84],[50000,84],[54000,88],[57000,96],[60000,252]];
const ok = { available: true, temp5: 45000, temp6: 46000, rpm: 1844, pwm: 84,
    chip: 'w83793', curve5: curve, curve6: curve, at: 100000,
    history: JSON.stringify({recent:[[99900,44000,45000,1812]], minutes:[[14000,41000,43000,1700],[98000,45000,45000,1800],[99500,45000,45000,1801]]}),
    alarm: 0, map5: 1, map6: 1 };
let response = ok, refresh, calls = 0, immediate = true;
let refreshPorts, portData = { uptime:10, ports:[1000,100,0,0,0,0,10].map(speed => ({
    speed, link:speed ? 'up':'down', master:'br-lan', duplex:'full', rx:50000000000, tx:0
})) };
let panelReads = 0, panelRefresh, action, access = true;
let panel = { online:true, rows:[' One ', ' Two '], page:0, light:1 };
const rpc = { declare(spec) {
    if (spec.object === 'session') return async () => access;
    if (spec.object === 'luci.xtm330.panel') return async a => {
        if (spec.method === 'control') {
            action = a;
            return { ...panel, page:1, remote:1, key:({up:1,down:2,left:4,right:8})[a] };
        }
        panelReads++;
        return panel;
    };
    assert.equal(spec.object, 'luci.xtm330');
    if (spec.method === 'ports') return async () => { if (!portData) throw Error(); return portData; };
    assert.equal(spec.method, 'status');
    return async () => { calls++; if (!response) throw Error('offline'); return response; };
} };
const poll = { remove(fn) { if (fn === panelRefresh) panelRefresh = null; }, add(fn, interval) { if (interval === 1) { if (fn.name === 'refreshPorts') refreshPorts = fn; else panelRefresh = fn; return; }
    assert.equal(interval, 5); refresh = fn; if (immediate) fn(); } };
const app = Function('view','rpc','poll','L','E','_','document',src)(
    { extend: v => v }, rpc, poll, { resource: p => p }, E, x => x,
    { createElementNS: (_, tag) => E(tag) });

async function test() {
    // LuCI can invoke the poll callback during registration.
    const page = await app.render();
    assert.equal(calls, 1);
    const first = refresh();
    assert.equal(refresh(), first);
    await first;
    assert.equal(calls, 2);
    immediate = false;
    const originalRefresh = refresh;
    const deferred = await app.render();
    refresh = originalRefresh;
    assert.match(deferred.textContent, /1844 RPM/);
    assert.equal(calls, 3);
    assert.match(page.textContent, /45 °C.*46 °C.*1844 RPM.*33%/);
    assert.match(page.textContent, /Measured.*46 °C.*33%/);
    const all = e => [e, ...e.children.filter(c => c instanceof Element).flatMap(all)];
    const findPanel = (root, cls) => all(root).find(e => e.attrs.class === 'fp-'+cls);
    assert.equal(findPanel(deferred,'screen').textContent, ' One \n Two ');
    const ports = all(deferred).filter(e => e.attrs.class === 'fp-port');
    assert.equal(ports.length,7);
    await refreshPorts();
    assert.equal(ports[0].attrs.title,'port0 · 1000 Mbit/s');
    assert.equal(ports[2].attrs.title,'port2 · No link');
    assert.equal(ports[6].attrs.title,'port6 · 10 Mbit/s');
    ports[1].onclick();
    const details = findPanel(deferred,'port-details');
    assert.match(details.textContent,/port1 · br-lan · 100 Mbit\/s · Full duplex.*RX —/);
    const led = ports[1].children[0].children[0];
    const samplePort = async (rx,tx,uptime) => {
        portData = {...portData,uptime,ports:portData.ports.map((p,i) => i===1 ? {...p,rx,tx} : p)};
        await refreshPorts();
    };
    await samplePort(50000125000,1000,11);
    assert.match(details.textContent,/RX 1.00 Mbit\/s TX 8.0 kbit\/s/);
    assert.equal(led.attrs['data-pulse'],'true');
    await samplePort(0,0,12);
    assert.equal(led.attrs['data-pulse'],'false');
    assert.match(details.textContent,/RX —/);
    await samplePort(50000,5000,50);
    assert.match(details.textContent,/RX —/);
    const previous = portData;
    portData = null;
    await refreshPorts();
    assert.match(details.textContent,/Port data unavailable/);
    portData = previous;
    await refreshPorts();
    assert.match(details.textContent,/RX —/);
    const right = findPanel(deferred,'right');
    const pad = findPanel(deferred,'pad');
    assert.deepEqual(pad.children.map(b => b.textContent), ['▲','▼','◀','▶']);
    for (const [i,name] of ['up','down','left','right'].entries()) {
        await pad.children[i].onclick();
        assert.equal(action, name);
        assert.deepEqual(pad.children.filter(b => b.attrs['data-active'] === 'true'), [pad.children[i]]);
    }
    assert.equal(findPanel(deferred,'indicators').children.length, 3);
    assert.match(deferred.textContent, /Cooling · LuCI key/);
    panel = { ...panel, key:4, remote:0 };
    await panelRefresh();
    assert.match(deferred.textContent, /Physical key/);
    panel = {...panel, menu:'Ports', selection:'Port 6', detail:1, rows:['Port 6','1000 Mbit/s full']};
    await panelRefresh();
    assert.match(deferred.textContent,/Ports › Port 6/);
    assert.match(deferred.textContent,/◀ Back/);
    panel = {...panel, menu:'',selection:'',detail:0};
    await panelRefresh();
    assert.match(deferred.textContent,/▶ Main menu/);
    assert.doesNotMatch(deferred.textContent,/Ports › Port 6/);
    const disk = findPanel(deferred,'indicators').children[2].children[1];
    async function sample(count, expected) {
        panel.flash_irq = count;
        await panelRefresh();
        assert.equal(disk.attrs['data-led'], expected);
    }
    await sample(100, '0');
    await sample(100, '0');
    const [power, arm] = findPanel(deferred,'indicators').children.map(row => row.children[1]);
    panel.led = 1;
    await sample(108, 'yellow');
    assert.equal(power.attrs['data-led'], '1');
    assert.equal(arm.attrs['data-led'], '1');
    await new Promise(resolve => setTimeout(resolve, 400));
    assert.equal(disk.attrs['data-led'], '0');
    await sample(0, '0');
    panel.led = 2;
    await sample(1, 'yellow');
    assert.equal(arm.attrs['data-led'], '2');
    panel.led = 0;
    await sample(null, '0');
    await sample(150, '0');
    panel.online = false;
    await panelRefresh();
    assert.equal(right.disabled, true);
    assert.match(deferred.textContent, /Panel unavailable/);
    panel.online = true;
    await panelRefresh();
    assert.equal(right.disabled, false);
    const buttons = all(page).filter(e => e.tag === 'button' && !e.attrs.class?.startsWith('fp-'));
    assert.equal(buttons.length,4);
    for (const [i,min] of [1812,1801,1800,1700].entries()) {
        buttons[i].onclick();
        assert.ok(page.textContent.includes('Min '+min+'  ·  Max 1844 RPM'));
        assert.equal(buttons[i].attrs['aria-pressed'],'true');
    }
    const plot = all(page).find(e=>e.attrs['class']==='xt-surface');
    plot.onkeydown({key:'End',preventDefault(){}});
    assert.match(page.textContent, /T5 45 °C.*T6 46 °C/);
    plot.onblur();
    assert.match(page.textContent, /84 \/ 255.*temp5, temp6/);
    response = { ...ok, temp5: null, pwm: 0 };
    await refresh();
    assert.match(page.textContent, /unavailable.*0%/);
    response = { ...ok, rpm: 0 };
    await refresh();
    assert.match(page.textContent, /zero RPM/);
    response = { ...ok, alarm: 1 };
    await refresh();
    assert.match(page.textContent, /Fan 1 alarm.*Active/);
    response = null;
    await refresh();
    assert.match(page.textContent, /No live data.*Retrying/s);
    assert.doesNotMatch(page.textContent, /Fan 1 speed 1844 RPM/);
    response = { available: false };
    await refresh();
    assert.match(page.textContent, /not detected/);
    response = ok;
    for (let i = 0; i < 65; i++) await refresh();
    assert.match(page.textContent, /Updated.*1844 RPM/s);
    assert.doesNotMatch(page.textContent, /Retrying|not detected/);
    const acl = JSON.parse(fs.readFileSync('root/usr/share/rpcd/acl.d/luci-app-xtm330.json'));
    assert.deepEqual(Object.keys(acl['luci-app-xtm330'].read), ['ubus']);
    assert.deepEqual(acl['luci-app-xtm330'].read.ubus, { 'luci.xtm330': ['status','ports'] });
    assert.equal(acl['luci-app-xtm330'].write, undefined);
    access = false;
    const restricted = await app.render();
    assert.equal(findPanel(restricted,'right').disabled, true);
    assert.match(restricted.textContent, /Read only/);
    const perms = JSON.parse(fs.readFileSync('root/usr/share/rpcd/acl.d/luci-app-xtm330-panel.json'))['luci-app-xtm330-panel'];
    assert.deepEqual(perms.read.ubus, { 'luci.xtm330.panel': ['status'] });
    assert.deepEqual(perms.write.ubus, { 'luci.xtm330.panel': ['control'] });
    const menu = JSON.parse(fs.readFileSync('root/usr/share/luci/menu.d/luci-app-xtm330.json'));
    for (const suffix of ['', '-menu'])
        assert.deepEqual(menu['admin/system/xtm330'+suffix].depends.fs, {
            '/etc/config/xtm330-lcd':'file', '/usr/sbin/xtm330-lcd':'executable',
            '/etc/init.d/xtm330-lcd':'executable'
        });
    assert.equal(menu['admin/system/xtm330-fan'].depends.fs['/etc/init.d/xtm330_fan'],'executable');
    assert.equal(menu['admin/status/xtm330'].depends.fs,undefined);
    access = true;
    for (const lcd of [false,true]) for (const fan of [false,true]) {
        panelRefresh = null;
        const before = panelReads;
        response = {...ok,components:{lcd,settings:lcd,fan}};
        const view = await app.render();
        assert.equal(!!findPanel(view,'screen'),lcd);
        assert.equal(!!panelRefresh,lcd);
        assert.equal(panelReads-before,lcd ? 1 : 0);
        assert.equal(all(view).filter(e=>e.attrs.class==='fp-port').length,7);
        assert.ok(view.textContent.includes('Fan control · '+(fan?'Installed':'Not installed')));
        assert.match(view.textContent,/1844 RPM/);
    }
    const dynamic = await app.render();
    const oldPort = findPanel(dynamic,'port');
    const oldRefresh = panelRefresh;
    response = {available:false,components:{lcd:false,settings:false,fan:true}};
    await refresh();
    assert.equal(panelRefresh,null);
    assert.equal(findPanel(dynamic,'screen'),undefined);
    const before = panelReads;
    await oldRefresh();
    assert.equal(panelReads,before);
    response = null;
    await refresh();
    assert.equal(panelRefresh,null);
    response = {...ok,components:{lcd:true,settings:false,fan:false}};
    await refresh();
    assert.match(dynamic.textContent,/Settings unavailable/);
    assert.equal(findPanel(dynamic,'port'),oldPort);
    assert.ok(findPanel(dynamic,'screen'));
    assert.ok(panelRefresh);
    console.log('Dashboard, panel and ACL checks passed');
}
test().catch(err => { console.error(err); process.exitCode = 1; });
