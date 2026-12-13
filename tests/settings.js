'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const src = fs.readFileSync('htdocs/luci-static/resources/view/system/xtm330.js','utf8');
const read = file => JSON.parse(fs.readFileSync('root/usr/share/'+file,'utf8'));
const group = 'luci-app-xtm330-settings';
const acl = read('rpcd/acl.d/'+group+'.json')[group];
for (const access of ['read','write']) assert.deepEqual(acl[access],{uci:['xtm330-lcd']});
assert.deepEqual(read('luci/menu.d/luci-app-xtm330.json')['admin/system/xtm330'].depends.acl,[group]);

const E = (tag,attrs,children=[]) => ({tag,attrs,children:[].concat(children),
    setAttribute(k,v) { this.attrs[k]=v; }, addEventListener(k,v) { this[k]=v; }});
let tick, saved = 0, map, now = 0;
const values = {};
class MapMock {
    constructor(config) { assert.equal(config,'xtm330-lcd'); map=this; }
    section(type,id,name) {
        assert.equal(id,'main');
        assert.equal(name,'display');
        return {option(type,name) {
            return { value(){}, formvalue(){return values[name];} };
        }};
    }
    parse() { saved++; return Promise.resolve(); }
    renderContents() { return Promise.resolve(E('form',{})); }
    render() { return this.renderContents(); }
}
const app = Function('view','form','uci','poll','L','E','_','Date',src)(
    {extend:v=>v}, {Map:MapMock}, {get:()=> '1',load:()=>Promise.resolve()},
    {add:f=>{tick=f;}},{resource:x=>x},E,x=>x,{now:()=>now});
async function test() {
    await app.load();
    const [preview,root] = (await app.render()).children;
    const [indicator,screen,pad] = preview.children[1].children[0].children[0].children;
    assert.match(screen.textContent,/WatchGuard/);
    const lamp = indicator.children[1];
    assert.equal(lamp.attrs['data-led'],'1');
    now = 10000;
    tick();
    assert.match(screen.textContent,/Temp/);
    now = 30000;
    tick();
    assert.equal(screen.attrs['data-lit'],'no');
    Object.assign(values,{page1:'3',page2:'-',page3:'1',page4:'-',light_mode:'2',
        led_mode:'2',led_blink:'25',rotate_interval:'0'});
    root.change();
    assert.match(screen.textContent,/CPU/);
    pad.children[3].onclick();
    assert.match(screen.textContent,/Temp/);
    assert.equal(screen.attrs['data-lit'],'no');
    assert.equal(lamp.attrs['data-led'],'2');
    assert.equal(lamp.attrs['data-blink'],'25');
    await map.parse();
    values.page1='1';
    await assert.rejects(map.parse(),/only once/);
    values.page1=values.page3='-';
    await assert.rejects(map.parse(),/at least one/);
    values.page1='0';
    for (const n of ['-1','1.2','86401','']) {
        values.rotate_interval=n;
        await assert.rejects(map.parse(),/seconds/);
    }
    assert.equal(saved,1);
    console.log('Settings, preview, validation and ACL passed');
}
test().catch(err=>{console.error(err);process.exitCode=1;});
