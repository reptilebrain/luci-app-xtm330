'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const src = fs.readFileSync('htdocs/luci-static/resources/view/system/xtm330-menu.js','utf8');
const model = Function('_',src.split('return view.extend')[0]+
    'return {defaults,decode,encode,validate,move,flatten,navigate,previewRows,sources};')(x=>x);
const {defaults,decode,encode,validate,move,flatten,navigate,previewRows,sources}=model;
const root=decode(defaults);
assert.equal(encode(root),defaults);
assert.equal(flatten(root).length,26);
const [overview,network,system]=root.children;
assert.equal(move(root,network,network.children[2],null),false);
assert.equal(move(root,overview,system,system.children[0]),true);
assert.equal(move(root,system,root,network),true);
assert.equal(validate(root),'');
assert.equal(decode(encode(root)).children[0].children[0].name,'Overview');
let state={node:system,detail:false};
for (const key of ['right','right']) state=navigate(root,state,key);
assert.equal(previewRows(root,state)[1],'Fan 1834 RPM');
state=navigate(root,state,'left');
assert.equal(state.detail,false);
state=navigate(root,state,'up');
assert.equal(state.node.name,'Storage');
const custom='0|Rack;1|Stats;2|Mix|22|31;2|Info|=Office|=';
assert.equal(encode(decode(custom)),custom);
for(const value of ['0|Empty','0|A|2|3;1|B|2|3','1|A|2|3','0|A|2|99',
    '0|X|=123456789012345678901|2','0|A;1|B;2|C;3|D;4|E|2|3',
    '0|A|2|3;'.repeat(48)+'0|B|2|3','0|Bad"name|2|3','0|   |2|3'])
    assert.throws(()=>decode(value));
const all=Object.keys(sources).map(v=>'0|Test|'+v+'|'+v).join(';');
assert.equal(encode(decode(all)),all);
const menu=JSON.parse(fs.readFileSync('root/usr/share/luci/menu.d/luci-app-xtm330.json'));
assert.deepEqual(menu['admin/system/xtm330-menu'].depends.acl,['luci-app-xtm330-settings']);
if (process.argv[2]) {
    const exec=require('node:child_process').execFileSync;
    for(const spec of [defaults,encode(root),custom,all])
        exec(path.resolve(process.argv[2]),['--check-menu',spec]);
}
console.log('Menu structure, row sources, navigation and permissions passed');
