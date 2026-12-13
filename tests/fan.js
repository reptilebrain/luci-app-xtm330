'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const src=fs.readFileSync('htdocs/luci-static/resources/view/system/xtm330-fan.js','utf8');
const readJSON=path=>JSON.parse(fs.readFileSync('root/usr/share/'+path));
const group='luci-app-xtm330-fan';
const acl=readJSON('rpcd/acl.d/'+group+'.json')[group];
assert.deepEqual(acl.write,{ubus:{'luci.xtm330.fan':['apply']}});
assert.deepEqual(acl.read.ubus['luci.xtm330.fan'],['check']);
assert.deepEqual(readJSON('luci/menu.d/luci-app-xtm330.json')['admin/system/xtm330-fan'].depends.acl,[group]);
const E=(tag,attrs,children=[])=>({tag,attrs,children:[].concat(children),
    setAttribute(k,v){this.attrs[k]=v;},appendChild(n){this.children.push(n);}});
let modal, writes=0, checks=0, refresh;
const ui={showModal(title,nodes){modal=nodes;},hideModal(){modal=null;}};
const active=[[30,84],[40,84],[46,84],[50,84],[54,88],[57,96],[60,252]];
const points=active.map(([t,p])=>[t*1000,p]);
const sample={available:true,alarm:0,map5:1,map6:1,rpm:1820,temp5:45000,temp6:46000,pwm:84,curve5:points,curve6:points};
const rpc={declare:s=>async (curve,expected)=>{
    if(s.method==='status')return sample;
    if(s.method==='access')return true;
    if(s.method==='check')checks++;
    if(s.method==='apply'){
        writes++;
        sample.curve5=sample.curve6=curve.split(',').map(p=>{const [t,v]=p.split(':');return [+t*1000,+v];});
    }
    return {ok:true};
}};
const app=Function('view','ui','rpc','poll','L','E','_','document',src)(
    {extend:v=>v},ui,rpc,{add:f=>{refresh=f;}},{resource:x=>x},E,x=>x,
    {createElementNS:(_,tag)=>E(tag,{})});
async function test(){
    const root=app.render(await app.load());
    const all=n=>[n,...n.children.filter(c=>c?.tag).flatMap(all)];
    const inputs=all(root).filter(n=>n.tag==='input');
    const review=all(root).find(n=>n.children[0]==='Review changes');
    const edit=(i,v)=>{inputs[i].value=String(v);inputs[i].oninput();};
    assert.equal(inputs.length,14);
    assert.ok(inputs[13].disabled && review.disabled);
    for(const n of [80,85,256,88]){edit(1,n);assert.ok(review.disabled);}
    edit(1,84); edit(8,55); assert.ok(review.disabled);
    edit(8,54); edit(7,88); assert.equal(review.disabled,false);
    sample.components={fan:false};
    await refresh();
    assert.ok(review.disabled);
    assert.equal(app.render([sample,true]).tag,'p');
    sample.components.fan=true;
    sample.alarm=1; await refresh(); assert.ok(review.disabled);
    sample.alarm=0; await refresh();
    assert.equal(writes,0);
    await review.onclick(); assert.equal(checks,1);
    modal[2].children[0].onclick();assert.equal(writes,0);
    await review.onclick(); await modal[2].children[1].onclick();
    assert.equal(writes,1);assert.ok(review.disabled);
    assert.equal(sample.curve5[3][1],88);
    assert.ok(all(app.render([sample,false])).find(n=>n.children[0]==='Review changes').disabled);
    console.log('Curve editor and permissions passed');
}
test().catch(e=>{console.error(e);process.exitCode=1;});
