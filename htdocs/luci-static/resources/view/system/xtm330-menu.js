'use strict';
'require view';
'require form';
'require uci';

const defaults = '0|Overview|2|3;0|Network;1|WAN|14|15;1|LAN|16|17;1|Ports;2|Port 0|40|41;2|Port 1|42|43;2|Port 2|44|45;2|Port 3|46|47;2|Port 4|48|49;2|Port 5|50|51;2|Port 6|52|53;1|WAN traffic|20|21;0|System;1|CPU & RAM|22|23;1|Uptime|24|25;1|Storage|26|27;0|Cooling;1|Temperatures|28|29;1|Fan speed|30|31;1|PWM|32|33;0|Display;1|Backlight|34|35;1|Rotation|36|37;1|Status LED|38|39;0|About|12|13';
const config = 'xtm330-lcd';
const sources = {
    2:['Both temperatures','Temp 45 C / 46 C'],3:['Fan speed','Fan 1834 RPM'],
    12:['Model','WatchGuard XTM 330'],13:['LCD version','xtm330-lcd v0.8.0'],
    14:['WAN device','WAN port0'],15:['WAN address','192.0.2.10'],
    16:['LAN device','LAN br-lan'],17:['LAN address','192.168.1.1'],
    20:['WAN receive','RX 1340 kbit/s'],21:['WAN transmit','TX 248 kbit/s'],
    22:['CPU usage','CPU 12%'],23:['Memory usage','RAM 32%'],
    24:['Uptime label','Uptime'],25:['Uptime','2d 03:14:15'],
    26:['Storage label','Overlay used / total'],27:['Storage usage','3 / 452 MiB'],
    28:['Temperature 5','Temp 5: 45 C'],29:['Temperature 6','Temp 6: 46 C'],
    30:['Fan 1 RPM','Fan 1: 1834 RPM'],31:['Fan 1 alarm','Alarm clear'],
    32:['PWM label','PWM1 duty cycle'],33:['PWM value','84/255  33%'],
    34:['Backlight label','Backlight'],35:['Backlight setting','Auto: 30 s'],
    36:['Rotation label','Rotation'],37:['Rotation setting','4 pages / 10 s'],
    38:['LED label','Status LED'],39:['LED setting','Fan 1 alarm']
};
for (let i=0;i<7;i++) {
    sources[40+i*2]=['Port '+i+' label','Port '+i];
    sources[41+i*2]=['Port '+i+' link',i===1?'100 Mbit/s full':i===0||i===6?'1000 Mbit/s full':'No link'];
}

function flatten(root) {
    const list=[];
    function visit(parent,depth) {
        parent.children.forEach((node,index) => {
            list.push({node,parent,index,depth});
            if (node.children) visit(node,depth+1);
        });
    }
    visit(root,0);
    return list;
}
function encode(root) {
    return flatten(root).map(({node,depth}) => [depth,node.name,...(node.rows||[])].join('|')).join(';');
}
function validate(root) {
    const list=flatten(root);
    if (!list.length || list.length>48) return _('Keep 1 to 48 items including submenus.');
    const safe = s => /^[\x20-\x7e]*$/.test(s) && !/["\\;|]/.test(s);
    for (const {node,depth} of list) {
        if (depth>=4) return _('Use at most four levels.');
        if (!node.name.trim() || node.name.length>(node.children?13:18))
            return _('Use 1–13 characters for submenus and 1–18 for screens.');
        if (!safe(node.name)) return _('Use printable ASCII without double quotes, backslashes, semicolons or vertical bars.');
        if (node.children) {
            if (!node.children.length) return _('Each submenu needs at least one item.');
        } else if (node.rows.length!==2 || node.rows.some(v=>v.startsWith('=') ?
            v.length>21 || !safe(v.slice(1)) : !Object.hasOwn(sources,v))) {
            return _('Choose two rows. Custom text accepts up to 20 printable ASCII characters without double quotes, backslashes, semicolons or vertical bars.');
        }
    }
    return '';
}
function decode(spec) {
    const root={name:'Main menu',children:[]}, stack=[root];
    if (spec.length>3072) throw Error('Menu too long');
    for (const record of spec.split(';')) {
        const [level,name,...rows]=record.split('|');
        if (!/^[0-3]$/.test(level) || !stack[level] || name==null) throw Error('Invalid menu');
        const node=rows.length?{name,rows}:{name,children:[]};
        stack[level].children.push(node);
        stack.length=Number(level)+1;
        if (node.children) stack.push(node);
    }
    const error=validate(root);
    if (error) throw Error(error);
    return root;
}
function move(root,node,destination,before) {
    const list=flatten(root);
    const item=list.find(e=>e.node===node);
    if (!item || !destination.children || node===destination || before===node ||
        (node.children && flatten(node).some(e=>e.node===destination))) return false;
    const siblings=item.parent.children;
    siblings.splice(item.index,1);
    const target=destination.children;
    const at=before?target.indexOf(before):target.length;
    target.splice(at,0,node);
    if (flatten(root).some(e=>e.depth>=4)) {
        target.splice(at,1);
        siblings.splice(item.index,0,node);
        return false;
    }
    return true;
}
function navigate(root,state,key) {
    const {node,detail}=state;
    if (!node) return key==='right'?{node:root.children[0],detail:false}:state;
    const {parent,index}=flatten(root).find(e=>e.node===node);
    if (key==='left') return {node:detail?node:parent===root?null:parent,detail:false};
    if (key==='right') return node.children?
        {node:node.children[0]||node,detail:false}:{node,detail:true};
    const items=parent.children;
    const next=items[(index+items.length+(key==='up'?-1:1))%items.length];
    return {node:next,detail:detail && !next.children};
}
function previewRows(root,state) {
    if (!state.node) return [' WatchGuard XTM 330','  OpenWrt 25.12.5'];
    const {node,detail}=state;
    if (detail) return node.rows.map(v=>v.startsWith('=')?v.slice(1):sources[v][1]);
    const {parent,index}=flatten(root).find(e=>e.node===node);
    return [parent.name+'  '+(index+1)+'/'+parent.children.length,'> '+node.name];
}
const box=(cls,children)=>E('div',{'class':cls},children);
function text(tag,value) {
    const e=E(tag,{});
    e.textContent=value;
    return e;
}
function button(label,fn,disabled=false,cls='') {
    const b=E('button',{type:'button','class':'xm-btn '+cls},label);
    b.disabled=disabled;
    b.onclick=fn;
    return b;
}
function editor(map,section) {
    const original=uci.get(config,'main','menu_tree') || defaults;
    let root, invalid=false;
    try { root=decode(original); }
    catch (e) { root=decode(defaults); invalid=true; }
    const readonly=!!map.readonly;
    let selected=root.children[0], state, drag, marker, focused, acceptReplacement=false;
    const history=[], folded=new Set();
    const list=box('xm-tree'), formBox=box('xm-fields');
    const count=text('small',''), status=E('div',{'role':'status','class':'xm-status'});
    const screen=box('fp-screen'), path=box('xm-path');
    screen.setAttribute('data-lit','yes');
    const undo=button(_('Undo'),() => {
        const previous=history.pop();
        root=previous.root;
        acceptReplacement=previous.acceptReplacement;
        folded.clear();
        choose(flatten(root)[previous.index]?.node || root.children[0]);
    });
    function remember() {
        history.push({root:JSON.parse(JSON.stringify(root)),index:flatten(root).findIndex(e=>e.node===selected),acceptReplacement});
        if (history.length>60) history.shift();
        undo.disabled=false;
    }
    function preview() {
        const rows=previewRows(root,state);
        screen.textContent=rows.map(s=>s.slice(0,20).padEnd(20)).join('\n');
        path.textContent=state.node?state.node.name+' · '+(state.detail?_('Screen'):_('Menu')):_('Status · ▶ Menu');
    }
    function notify() {
        const error=validate(root);
        count.textContent=flatten(root).length+' / 48';
        undo.disabled=readonly || !history.length;
        status.textContent=invalid && !acceptReplacement?
            _('Invalid saved menu. Select Restore defaults to replace it before editing.') :
            error || (readonly?_('Read only'):encode(root)===original?_('No pending edits'):_('Draft · Save & Apply to update the LCD'));
        status.setAttribute('data-error',String(!!error || (invalid && !acceptReplacement)));
    }
    function choose(node) {
        selected=node;
        state={node,detail:!!node.rows};
        focused=null;
        draw();
        fields();
        preview();
        notify();
    }
    function relocate(node,parent,before) {
        remember();
        if (!move(root,node,parent,before)) {
            history.pop();
            notify();
            status.textContent=_('Choose a different destination within four levels.');
            return;
        }
        folded.delete(parent);
        choose(node);
    }
    function clearMarker() {
        if (marker) marker.removeAttribute('data-drop');
        marker=null;
    }
    function draw() {
        const nodes=[];
        const hidden=new Set();
        for (const {node,parent,index,depth} of flatten(root)) {
            if (folded.has(parent)||hidden.has(parent)) { hidden.add(node); continue; }
            const group=!!node.children;
            const label=text('span',node.name || _('Untitled'));
            if (node===selected) focused=label;
            const pick=button('',()=>choose(node),false,'xm-pick');
            pick.replaceChildren(label,text('small',group?String(node.children.length):''));
            pick.setAttribute('aria-pressed',String(node===selected));
            const icon=group?button(folded.has(node)?'▸':'▾',()=>{
                if (folded.has(node)) folded.delete(node); else folded.add(node);
                draw();
            },false,'xm-fold'):text('span','▤');
            if (group) {
                icon.setAttribute('aria-expanded',String(!folded.has(node)));
                icon.setAttribute('aria-label',_('Toggle')+' '+node.name);
            }
            const row=box('xm-item',[icon,pick,text('span',readonly?'':'⠿')]);
            row.style.paddingLeft=(depth*1.1+.35)+'rem';
            row.setAttribute('data-current',String(node===selected));
            if (!readonly) {
                row.draggable=true;
                row.ondragstart=e=>{
                    drag=node;
                    e.dataTransfer.effectAllowed='move';
                    e.dataTransfer.setData('text/plain',node.name);
                };
                row.ondragend=()=>{ clearMarker(); drag=null; };
                const zone=e=>{
                    const rect=row.getBoundingClientRect();
                    const y=(e.clientY-rect.top)/rect.height;
                    return group && y>.25 && y<.75?'inside':y<.5?'before':'after';
                };
                row.ondragover=e=>{
                    if (!drag || drag===node) return;
                    e.preventDefault();
                    clearMarker();
                    marker=row;
                    row.setAttribute('data-drop',zone(e));
                };
                row.ondragleave=e=>{ if (!row.contains(e.relatedTarget)) clearMarker(); };
                row.ondrop=e=>{
                    e.preventDefault();
                    clearMarker();
                    if (!drag || drag===node) return;
                    const dest=zone(e);
                    const moving=drag;
                    drag=null;
                    if (dest==='inside') relocate(moving,node,null);
                    else relocate(moving,parent,dest==='before'?node:parent.children[index+1]);
                };
            }
            nodes.push(row);
        }
        list.replaceChildren(...nodes);
    }
    function input(value,max,onedit) {
        const e=E('input',{type:'text',maxlength:max});
        e.value=value;
        e.disabled=readonly;
        let saved=false;
        e.oninput=()=>{
            if (!saved) { remember(); saved=true; }
            onedit(e.value);
            state={node:selected,detail:!!selected.rows};
            preview();
            notify();
        };
        e.onblur=()=>{ saved=false; };
        return e;
    }
    function select(options,value,change) {
        const e=E('select',{});
        for (const [id,label] of options) {
            const option=text('option',label);
            option.value=id;
            e.appendChild(option);
        }
        e.value=value;
        e.disabled=readonly;
        e.onchange=()=>change(e.value);
        return e;
    }
    const field=(title,control)=>E('label',{},[text('span',title),control]);
    function fields() {
        const items=flatten(root);
        const {parent,index}=items.find(e=>e.node===selected);
        const siblings=parent.children;
        const groups=[root,...items.filter(e=>e.node.children).map(e=>e.node)];
        const targets=groups.map((node,i)=>[String(i),node.name]).filter(([id])=>{
            const target=groups[id];
            return selected!==target && !(selected.children && flatten(selected).some(e=>e.node===target));
        });
        const controls=[
            field(_('Name'),input(selected.name,selected.rows?18:13,v=>{
                selected.name=v;
                focused.textContent=v || _('Untitled');
            })),
            field(_('Parent menu'),select(targets,String(groups.indexOf(parent)),v=>relocate(selected,groups[v],null)))
        ];
        if (selected.rows) {
            selected.rows.forEach((v,i)=>{
                const options=[['=',_('Custom text')],...Object.entries(sources).map(([id,s])=>[id,s[0]])];
                const custom=v.startsWith('=');
                controls.push(field(_('Row')+' '+(i+1),select(options,custom?'=':v,id=>{
                    remember();
                    selected.rows[i]=id;
                    choose(selected);
                })));
                if (custom) controls.push(field(_('Text')+' '+(i+1),input(v.slice(1),20,v=>{ selected.rows[i]='='+v; })));
            });
        }
        controls.push(box('xm-actions',[
            button(_('↑ Up'),()=>relocate(selected,parent,siblings[index-1]),readonly||index===0),
            button(_('↓ Down'),()=>relocate(selected,parent,siblings[index+2]),readonly||index===siblings.length-1),
            button(_('Remove'),()=>{
                remember();
                siblings.splice(index,1);
                choose(siblings[index] || siblings[index-1] || parent);
            },readonly || (parent===root && siblings.length===1),'xm-remove')
        ]));
        formBox.replaceChildren(...controls);
    }
    function add(group) {
        const items=flatten(root);
        const current=items.find(e=>e.node===selected);
        const parent=selected.children?selected:current.parent;
        if (items.length+(group?2:1)>48 || current.depth+(selected.children?1:0)+(group?1:0)>=4) {
            status.textContent=_('Choose a shallower menu or remove an item first.');
            return;
        }
        remember();
        const page={name:'New screen',rows:['22','23']};
        const node=group?{name:'New menu',children:[page]}:page;
        parent.children.push(node);
        folded.delete(parent);
        choose(node);
        formBox.querySelector('input')?.select();
    }
    const pad=box('fp-pad',[['▲','up'],['▼','down'],['◀','left'],['▶','right']].map(([symbol,key])=>{
        const b=button(symbol,()=>{ state=navigate(root,state,key); preview(); });
        b.setAttribute('aria-label',_('Preview')+' '+key);
        return b;
    }));
    const restore=button(_('Restore defaults'),()=>{
        remember();
        root=decode(defaults);
        folded.clear();
        acceptReplacement=true;
        choose(root.children[0]);
    },readonly);
    section.parse=()=>{
        if (readonly) return Promise.resolve();
        const error=validate(root);
        if (invalid && !acceptReplacement) return Promise.reject(Error(_('Restore defaults before saving.')));
        if (error) return Promise.reject(Error(error));
        const spec=encode(root);
        if (spec===defaults) {
            if (uci.get(config,'main','menu_tree')!=null) uci.unset(config,'main','menu_tree');
        } else uci.set(config,'main','menu_tree',spec);
        return Promise.resolve();
    };
    choose(selected);
    return box('xm-layout',[
        box('xm-card',[
            box('xm-title',[text('strong',_('Menu structure')),count]),
            box('xm-actions',[button(_('+ Screen'),()=>add(false),readonly),button(_('+ Submenu'),()=>add(true),readonly),undo]),
            list,
            box('xm-bottom',[restore,text('small',_('Drag to reorder. Drop on a submenu to move inside.'))])
        ]),
        box('xm-side',[
            box('xm-card',[
                box('xm-title',[text('strong',_('Preview')),text('small',_('Sample data'))]),
                box('xtm330',[box('fp',[box('fp-face',[box('xm-device',[screen,pad])])])]),
                box('xm-title',[path,button(_('Main menu'),()=>{state={node:root.children[0],detail:false};preview();})])
            ]),
            box('xm-card',[text('strong',_('Selected item')),formBox,status])
        ])
    ]);
}

return view.extend({
    render() {
        const map=new form.Map(config,_('XTM 330 LCD menu'),
            _('Select an item to edit it. Preview keys are local. Save & Apply restarts the LCD service with this menu.'));
        const section=map.section(form.NamedSection,'main','display');
        section.render=()=>Promise.resolve(editor(map,section));
        return map.render().then(node=>E('div',{},[
            E('link',{rel:'stylesheet',href:L.resource('xtm330/dashboard.css')+'?v=080'}),
            E('link',{rel:'stylesheet',href:L.resource('xtm330/menu.css')+'?v=080'}),node
        ]));
    }
});
