// Runs before dashboard.js: stands in for the extension APIs a website doesn't have.
window.chrome={storage:{local:{get:(k,cb)=>{const o={};[].concat(k).forEach(x=>o[x]=JSON.parse(localStorage.getItem(x)||'null')??undefined);cb?.(o);return Promise.resolve(o)},set:o=>{for(const k in o)localStorage.setItem(k,JSON.stringify(o[k]));return Promise.resolve()}}},tabs:{query:async()=>[],sendMessage:async()=>{}},runtime:{sendMessage:async()=>{},onMessage:{addListener(){}}}};
addEventListener('DOMContentLoaded',async()=>{
  const q=s=>document.querySelector(s);
  const wait=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const o=indexedDB.open('wam-mobile',1);o.onupgradeneeded=()=>o.result.createObjectStore('items',{keyPath:'id'});
  const db=await wait(o),st=m=>db.transaction('items',m).objectStore('items');
  const cal=(title,text,when)=>{const s=t=>new Date(t).toISOString().replace(/[-:]|\.\d{3}/g,'');open('https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,details:text,dates:s(when)+'/'+s(when+9e5)}))};

  // Reads WhatsApp times in any order: "10:30 pm, 12/12/2026" (Android copy) or "12/12/26, 10:30:15 PM" (iOS / export)
  const parseWhen=t=>{
    t=(t||'').replace(/\u202f|\u00a0/g,' ');
    const d=t.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);if(!d)return null;
    const rest=t.replace(d[0],' '),m=rest.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])\.?\s*m?\.?/i)||rest.match(/(\d{1,2}):(\d{2})/);
    let h=m?+m[1]:0;const min=m?+m[2]:0;if(m&&m[3])h=h%12+(m[3].toLowerCase()==='p'?12:0);
    const y=d[3].length<3?2000+ +d[3]:+d[3];return new Date(y,+d[2]-1,+d[1],h,min).getTime();
  };
  // One copied line: [time, date] Name: text   |   [date, time] Name: text   |   date, time - Name: text
  const HEAD=[/^\[([^\]]*\d{1,2}:\d{2}[^\]]*)\]\s*([^:]+?):\s?(.*)$/,/^(\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4},?\s+\d{1,2}:\d{2}[^\-]*?)\s+-\s+([^:]+?):\s?(.*)$/];
  const clean=t=>(t||'').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g,'');
  const isPhone=n=>/^\+?[\d\s()-]{8,}$/.test(n||'');
  const digits=n=>(n||'').replace(/\D/g,'');
  const people=()=>JSON.parse(localStorage.getItem('wamPeople')||'{}');          // number -> name / username you gave it once
  const aliasOf=n=>isPhone(n)?(people()[digits(n)]||''):'';
  const rememberAlias=(n,a)=>{if(!isPhone(n)||!a)return;const o=people();o[digits(n)]=a;localStorage.setItem('wamPeople',JSON.stringify(o))};
  const myGroups=()=>JSON.parse(localStorage.getItem('wamGroupList')||'[]');
  const addGroups=names=>{const l=myGroups();for(const n of names){const t=(n||'').trim();if(t&&!l.some(x=>x.toLowerCase()===t.toLowerCase()))l.push(t)}localStorage.setItem('wamGroupList',JSON.stringify(l))};
  const allGroups=()=>{const out=[],seen=new Set();for(const g of [...JSON.parse(localStorage.getItem('wamGroups')||'[]'),...myGroups(),...memories.map(m=>m.chatName)]){const k=(g||'').trim();if(k&&!seen.has(k.toLowerCase())&&!isPhone(k)){seen.add(k.toLowerCase());out.push(k)}}return out};
  // Date (and time if known) from a WhatsApp file name: IMG-20261212-WA0005.jpg or "WhatsApp Image 2026-12-12 at 10.30.45 PM.jpeg"
  const fileTime=f=>{const n=f.name||'';let m=n.match(/(\d{4})-(\d{2})-(\d{2}) at (\d{1,2})\.(\d{2})(?:\.\d{2})?\s*([AP]M)?/i);
    if(m){let h=+m[4];if(m[6])h=h%12+(m[6].toUpperCase()==='P'?12:0);return `${m[3]}/${m[2]}/${m[1]}, ${String(h).padStart(2,'0')}:${m[5]}`}
    m=n.match(/-(\d{4})(\d{2})(\d{2})-WA/);if(!m)return '';const lm=f.lastModified?new Date(f.lastModified):null,same=lm&&lm.getFullYear()==m[1]&&lm.getMonth()+1==+m[2]&&lm.getDate()==+m[3];
    return `${m[3]}/${m[2]}/${m[1]}`+(same?`, ${String(lm.getHours()).padStart(2,'0')}:${String(lm.getMinutes()).padStart(2,'0')}`:'')};

  // ---- Reminder alerts (phone notification at the chosen time) ----
  const shown=new Set();
  const notify=async m=>{const title='Reminder · '+(m.contactName||m.chatName||'WAMemory'),o={body:(m.comment||m.message||'Saved message').slice(0,160),tag:m.id,requireInteraction:true,icon:'icons/icon128.png',badge:'icons/icon48.png',vibrate:[200,100,200]};
    try{const r=await navigator.serviceWorker.ready;await r.showNotification(title,o);return true}catch(_){}
    try{new Notification(title,o);return true}catch(_){return false}};
  async function tick(){
    const now=Date.now();let changed=false;
    for(const m of await wamAll()){if(!m.reminderAt||m.reminderAt>now||m.reminderDone||m.archived||m.notifiedFor===m.reminderAt)continue;
      if(window.Notification&&Notification.permission==='granted'){if(await notify(m)){m.notifiedFor=m.reminderAt;await wamPut(m);changed=true}}
      else if(!shown.has(m.id)){shown.add(m.id);toast('Reminder due: '+(m.contactName||m.chatName||'saved message')+' — open Reminders')}}
    if(changed)refresh();
  }
  const askNotify=async()=>{if(!window.Notification)return 'unsupported';if(Notification.permission==='default')try{await Notification.requestPermission()}catch(_){}return Notification.permission};
  setInterval(tick,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
  const recentGroups=()=>{const l=JSON.parse(localStorage.getItem('wamGroups')||'[]');for(const m of memories)if(m.chatName&&!l.includes(m.chatName))l.push(m.chatName);return l.slice(0,8)};

  // Phone layout: menu drawer and full screen detail
  const menu=document.createElement('button');menu.className='menu';menu.textContent='☰';menu.setAttribute('aria-label','Menu');q('.topbar').prepend(menu);
  const shut=()=>q('.sidebar').classList.remove('open');
  menu.onclick=()=>{q('.sidebar').classList.add('open');history.pushState(1,'')};
  const x=document.createElement('button');x.className='outline close';x.textContent='← Back';x.onclick=()=>history.back();q('.sidebar').prepend(x);
  addEventListener('popstate',()=>{if(q('.wam-modal'))return q('.wam-modal').remove();if(q('.sidebar').classList.contains('open'))return shut();if(q('#detail.open')){selectedId=null;q('#detail').classList.remove('open');renderMemoryList()}});
  q('.sidebar').addEventListener('click',e=>{if(e.target.closest('.nav'))q('.sidebar').classList.remove('open')});
  const base=window.renderDetail;
  window.renderDetail=id=>{base(id);const m=memories.find(x=>x.id===id),d=q('#detail');if(m&&!d.classList.contains('open'))history.pushState(2,'');d.classList.toggle('open',!!m);if(!m)return;
    const add=(label,fn)=>{const b=document.createElement('button');b.className='outline';b.textContent=label;b.onclick=fn;q('#detail .detail-scroll').prepend(b)};
    if(m.reminderAt)add('Add reminder to calendar',()=>cal('WAMemory reminder',m.comment||m.message,m.reminderAt));
    add('Share',()=>{const f=(m.attachments?.length?m.attachments:m.attachment?[m.attachment]:[]).filter(a=>a.blob).map(a=>new File([a.blob],a.name,{type:a.type})),data={text:m.message};if(f.length&&navigator.canShare?.({files:f}))data.files=f;navigator.share?.(data).catch(()=>{})});
    add('← Back',()=>history.back())};

  // Same save card as the extension
  function saveCard(text='',list=[]){
    q('.wam-modal')?.remove();
    const d=document.createElement('div');d.className='wam-modal';
    d.innerHTML=`<section class="wam-quick"><header class="wam-quick-head"><div><b>Save message</b><small>Private · stored on this device</small></div><button class="wam-x" aria-label="Close">×</button></header>
    <input class="c-group" placeholder="Group name (tap one below or type)" autocomplete="off"><div class="chips"></div><input class="c-name" placeholder="Person or number"><input class="c-alias" placeholder="Name or username (optional)"><input class="c-time" placeholder="Message time"><textarea class="wam-quote c-text" rows="3" placeholder="Message"></textarea><button class="c-paste">Paste copied message</button><small class="c-tip" hidden>WhatsApp doesn’t copy the name, time or group for a single message. <b>Trick:</b> select this message <u>and one next to it</u>, copy, paste again — name and time fill in by themselves, then untick the extra one. For the group name too, use <b>Export chat</b> (Imported chats).</small>
    <details class="wam-extra"><summary>This is a reply</summary><textarea class="c-reply" rows="2" placeholder="Original message"></textarea></details><div class="c-pick"></div><div class="c-files"></div>
    <label class="wam-label">Category</label><select class="wam-category">${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select>
    <div class="wam-remind"><span>Remind me</span><button data-r="0" class="chosen">No reminder</button><button data-r="today">Today</button><button data-r="1">24 hours</button><button data-r="3">3 days</button><button data-r="pick">Pick date</button></div><input class="wam-custom-date" type="datetime-local" hidden><label class="c-calopt" hidden><input type="checkbox" class="c-cal" checked> Also add to Calendar (rings even when the app is closed)</label>
    <details class="wam-extra"><summary>＋ Add a comment</summary><textarea class="wam-comment" rows="2" placeholder="Add a note for yourself (optional)"></textarea></details>
    <footer><button class="wam-cancel">Cancel</button><button class="wam-save">Save to WAMemory</button></footer></section>`;
    document.body.appendChild(d);const $$=s=>d.querySelector(s);let choice='0';
    let many=[];
    // Two or more copied messages look like: [12/12, 10:30 pm] Name: text
    function readCopied(){
      const found=[];
      for(const line of clean($$('.c-text').value).split('\n')){const m=HEAD.map(r=>line.match(r)).find(Boolean);if(m)found.push({time:m[1],name:m[2],text:m[3]});else if(found.length)found.at(-1).text+='\n'+line}
      $$('.c-tip').hidden=!!found.length||!$$('.c-text').value.trim();
      if(!found.length)return;
      many=found;$$('.c-name').value=found[0].name;$$('.c-time').value=found[0].time;$$('.c-alias').value=aliasOf(found[0].name);
      if(found.length===1){$$('.c-text').value=found[0].text;return}
      $$('.c-text').hidden=$$('.c-name').hidden=$$('.c-time').hidden=$$('.c-alias').hidden=true;
      const nums=[...new Set(found.map(m=>m.name).filter(isPhone))];
      $$('.c-pick').innerHTML=(nums.length?'<b>Give these numbers a name (optional, remembered)</b>'+nums.map(n=>`<div class="alias-row"><small>${esc(n)}</small><input class="alias-many" data-num="${esc(n)}" placeholder="Name / username" value="${esc(aliasOf(n))}"></div>`).join(''):'')+'<b>Untick any you don’t want</b>'+found.map((m,i)=>`<label class="pick"><input type="checkbox" checked value="${i}"><span><b>${esc(m.name)}</b> <small>${esc(m.time)}</small><br>${esc(m.text)}</span></label>`).join('');
    }
    $$('.c-text').value=text;$$('.c-group').value=localStorage.getItem('wamGroup')||'';
    $$('.c-group').onfocus=e=>e.target.select();
    const drawChips=()=>{const v=$$('.c-group').value.trim().toLowerCase(),l=allGroups().filter(g=>!v||g.toLowerCase().includes(v)&&g.toLowerCase()!==v).slice(0,30);$$('.chips').innerHTML=l.map(g=>`<button type="button">${esc(g)}</button>`).join('')};
    $$('.c-group').oninput=drawChips;drawChips();
    $$('.chips').onclick=e=>{if(e.target.matches('button')){$$('.c-group').value=e.target.textContent;drawChips()}};
    $$('.c-text').addEventListener('input',readCopied);readCopied();
    for(const f of list){const e=document.createElement(f.type.startsWith('video')?'video':f.type.startsWith('image')?'img':'div');e.className='wam-thumb';if(e.tagName==='DIV')e.textContent=f.name;else e.src=URL.createObjectURL(f);$$('.c-files').appendChild(e)}
    if(list.length&&!$$('.c-time').value)$$('.c-time').value=fileTime(list[0]);
    $$('.wam-x').onclick=$$('.wam-cancel').onclick=()=>d.remove();
    $$('.c-paste').onclick=async()=>{try{$$('.c-text').value=await navigator.clipboard.readText();readCopied()}catch(_){toast('Long press the message box and tap Paste')}};
    d.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{choice=b.dataset.r;d.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('chosen',x===b));$$('.wam-custom-date').hidden=choice!=='pick';$$('.c-calopt').hidden=choice==='0'});
    $$('.wam-save').onclick=async()=>{
      let at=null;
      if(choice!=='0')askNotify();
      if(choice==='today'){const t=new Date();t.setHours(20,0,0,0);if(t<=Date.now())t.setDate(t.getDate()+1);at=t.getTime()}else if(choice==='pick'){at=new Date($$('.wam-custom-date').value).getTime();if(!(at>Date.now()))return toast('Choose a future date and time')}else if(+choice)at=Date.now()+choice*864e5;
      const group=$$('.c-group').value.trim();
      const picked=many.length>1?[...d.querySelectorAll('.pick input:checked')].map(x=>many[x.value]):[{text:$$('.c-text').value.trim(),name:clean($$('.c-name').value).trim(),time:$$('.c-time').value.trim(),alias:$$('.c-alias').value.trim()}];
      d.querySelectorAll('.alias-many').forEach(x=>{const a=x.value.trim();if(a)rememberAlias(x.dataset.num,a)});
      const reply=$$('.c-reply').value.trim();
      if(!picked.length||(!picked[0].text&&!list.length))return toast('Add a message or a photo first');
      const a=list.map(f=>({name:f.name,type:f.type,size:f.size,blob:f}));
      const when=parseWhen;
      try{
        for(const [i,p] of picked.entries()){const num=isPhone(p.name),files=i?[]:a;if(num&&p.alias)rememberAlias(p.name,p.alias);const nice=num?(p.alias||aliasOf(p.name)||p.name):p.name;
          await wamPut({id:wamId(),message:p.text,contactName:nice,username:num&&nice!==p.name?nice:'',sender:p.name,chatName:group||nice,phone:num?p.name:'',category:$$('.wam-category').value,tags:[],comment:$$('.wam-comment').value.trim(),replyTo:!i&&reply?{message:reply}:null,attachments:files,attachment:files[0]||null,reminderAt:i?null:at,reminderDone:false,savedAt:Date.now()+i,originalAt:when(p.time),originalTime:p.time,archived:false,pinned:false,source:'WhatsApp'})}
        localStorage.setItem('wamGroup',group);if(group&&!isPhone(group))localStorage.setItem('wamGroups',JSON.stringify([group,...JSON.parse(localStorage.getItem('wamGroups')||'[]').filter(g=>g!==group)].slice(0,12)));d.remove();await refresh();toast(at?'Saved. Reminder set':'Saved to WAMemory');
        if(at&&$$('.c-cal').checked)cal('WAMemory reminder',(picked[0].text||'Saved message').slice(0,200),at);tick()
      }catch(_){toast('Could not save. The phone may be out of space.')}
    };
  }
  // Places swapped: "Paste and save" is the top button, "Quick note" is the floating bottom one
  const pasteSave=async()=>{let t='';try{t=await navigator.clipboard.readText()}catch(_){}saveCard(t)};
  const top=document.createElement('button');top.className='primary';top.textContent='Paste and save';top.onclick=pasteSave;
  q('#newNote').style.display='none';q('.top-actions').appendChild(top);
  const fab=document.createElement('button');fab.className='fab primary';fab.textContent='＋ Quick note';fab.onclick=()=>q('#newNote').click();document.body.appendChild(fab);

  // Imported chats
  let chatOpen='',chatQ='';
  async function drawChats(open){
    if(open!==undefined){chatOpen=open;chatQ=''}
    const chats=(await wait(st('readonly').getAll())).filter(x=>x.kind==='chat'),c=chats.find(x=>x.id===chatOpen),box=q('#chatBox');
    if(!c){box.innerHTML=chats.map(x=>`<div class="cat-row"><button class="outline" data-open="${esc(x.id)}">${esc(x.name)} (${x.messages.length})</button><button class="outline" data-drop="${esc(x.id)}">Delete</button></div>`).join('');chatOpen=''}
    else{
      const needle=chatQ.toLowerCase(),list=c.messages.filter(m=>!needle||(m.text+' '+m.who).toLowerCase().includes(needle)).slice(-200);
      box.innerHTML=`<button class="outline" data-open="">Back</button><input class="chat-search" placeholder="Search this chat (${c.messages.length} messages)" value="${esc(chatQ)}">`+
        list.map((m,i)=>`<div class="info-block"><label>${esc(m.who)} · ${esc(m.when)}</label><p>${esc(m.text)}</p><button class="outline" data-msg="${i}">Save</button></div>`).join('')+(list.length?'':'<p>No messages found.</p>');
      box._list=list;
      const inp=box.querySelector('.chat-search');inp.oninput=()=>{chatQ=inp.value;const pos=inp.selectionStart;drawChats().then(()=>{const n=q('.chat-search');n.focus();n.setSelectionRange(pos,pos)})};
    }
    box.onclick=async e=>{const d=e.target.dataset;if(d.open!==undefined)drawChats(d.open);if(d.drop&&confirm('Delete this chat?')){await wait(st('readwrite').delete(d.drop));drawChats('')}
      if(d.msg!==undefined&&c){const m=box._list[+d.msg];saveCard(m.text,m.file?[m.file.blob]:[]);q('.c-name').value=m.who;q('.c-group').value=c.name.replace(/^WhatsApp Chat (with|-) /i,'');q('.c-time').value=m.when;q('.c-tip').hidden=true}};
  }
  async function take(list,text){
    const txt=list.find(f=>/\.txt$/i.test(f.name));
    if(txt){const re=/^\[?(\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4},? [^\]\-]*?)(?:\] | - )(?:([^:]+): )?(.*)$/,messages=[];
      for(const line of (await txt.text()).replace(/[\u200e\u200f]/g,'').split(/\r?\n/)){const m=line.match(re);if(m)messages.push({when:m[1],who:m[2]||'',text:m[3]});else if(messages.length)messages.at(-1).text+='\n'+line}
      if(messages.length){for(const m of messages){const f=list.find(f=>f!==txt&&m.text.includes(f.name));if(f)m.file={name:f.name,blob:f}}
        await wait(st('readwrite').put({id:wamId(),kind:'chat',name:txt.name.replace(/\.txt$/i,''),messages}));addGroups([txt.name.replace(/\.txt$/i,'').replace(/^WhatsApp Chat (with|-) /i,'')]);switchView('import');return drawChats()}}
    saveCard(text,list);
  }
  q('#chatFiles').onchange=e=>take([...e.target.files],'');

  // Quick replies and send later
  const replies=()=>JSON.parse(localStorage.getItem('wamReplies')||'[]');
  const drawReplies=()=>q('#qList').innerHTML=replies().map((t,i)=>`<div class="cat-row"><span>${esc(t)}</span><button class="outline" data-copy="${i}">Copy</button><button data-del="${i}">×</button></div>`).join('');
  q('#qAdd').onclick=()=>{const t=q('#qText').value.trim();if(t){localStorage.setItem('wamReplies',JSON.stringify([...replies(),t]));q('#qText').value='';drawReplies()}};
  q('#qList').onclick=e=>{const d=e.target.dataset,r=replies();if(d.copy)navigator.clipboard.writeText(r[d.copy]).then(()=>toast('Copied'));if(d.del){r.splice(d.del,1);localStorage.setItem('wamReplies',JSON.stringify(r));drawReplies()}};
  q('#lAdd').onclick=()=>{const p=q('#lPhone').value.replace(/\D/g,''),t=q('#lText').value.trim(),w=new Date(q('#lWhen').value).getTime();if(p.length<8||!t||!(w>Date.now()))return toast('Add a number, a message and a future time');cal('Send WhatsApp message',`https://wa.me/${p}?text=${encodeURIComponent(t)}`,w)};
  const gBox=q('#gText');if(gBox){gBox.value=myGroups().join('\n');q('#gSave').onclick=()=>{localStorage.setItem('wamGroupList','[]');addGroups(gBox.value.split('\n'));gBox.value=myGroups().join('\n');toast('Groups saved')}}
  const nState=()=>{const e=q('#nState');if(e)e.textContent=!window.Notification?'This browser cannot show notifications.':Notification.permission==='granted'?'Notifications are ON.':Notification.permission==='denied'?'Blocked. Allow it in Chrome → Site settings → Notifications.':'Not turned on yet.'};
  q('#nOn')&&(q('#nOn').onclick=async()=>{await askNotify();nState();if(window.Notification&&Notification.permission==='granted')notify({id:'test',contactName:'WAMemory',message:'Notifications work.'})});nState();
  drawReplies();drawChats();tick();
  navigator.serviceWorker?.register('sw.js');navigator.storage?.persist?.();
  // Items saved in the first Android version
  for(const x of await wait(st('readonly').getAll()))if(x.kind==='memory'){await wamPut(x);await wait(st('readwrite').delete(x.id))}
  await refresh();
  const inbox=await wait(st('readonly').get('inbox'));
  if(inbox){await wait(st('readwrite').delete('inbox'));take(inbox.files,inbox.text)}
});
