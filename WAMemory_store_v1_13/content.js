(() => {
  if (window.__wamemoryLoaded) return; window.__wamemoryLoaded = true;
  let shield=false, activeDialog=null, hoveredMessage=null, contextMessage=null, contextMenu=null;
  const ROOT='wam-overlay-root';
  const $=(s,r=document)=>r.querySelector(s);
  function root(){let r=document.getElementById(ROOT);if(!r){r=document.createElement('div');r.id=ROOT;document.documentElement.appendChild(r)}return r}
  function toast(t){const e=document.createElement('div');e.className='wam-toast';e.textContent=t;root().appendChild(e);setTimeout(()=>e.remove(),2400)}
  function chatTitle(){
    const h=$('#main header'); if(!h)return '';
    const exact=h.querySelector('[data-testid="conversation-info-header-chat-title"]') || h.querySelector('[data-testid="conversation-info-header"] span[dir="auto"]');
    if(exact){const v=(exact.getAttribute('title')||exact.textContent||'').trim();if(v && !/^last seen|^online|typing/i.test(v))return v}
    const h1=h.querySelector('h1'); if(h1?.textContent?.trim())return h1.textContent.trim();
    const spans=[...h.querySelectorAll('span[title]')].map(x=>(x.getAttribute('title')||'').trim()).filter(x=>x&&!/^last seen|^online|typing/i.test(x)&&!/^\+?[\d\s()-]{8,}$/.test(x));
    return spans[0]||'';
  }
  function parseDateValue(value){
    if(!value)return null;
    const cleaned=String(value).replace(/^[\[]|[\]]$/g,'').trim();
    const d=new Date(cleaned);
    return Number.isNaN(d.getTime())?null:d.getTime();
  }
  function parseMessage(node){
    const textEl=[...node.querySelectorAll('[data-testid="selectable-text"],.selectable-text,[data-testid="conversation-text"]')].find(e=>!e.closest(QUOTE));
    const message=(textEl?.innerText||'').trim();
    let meta=node.getAttribute('data-pre-plain-text')||node.querySelector('[data-pre-plain-text]')?.getAttribute('data-pre-plain-text')||'';
    if(!meta){const parent=node.closest('[data-pre-plain-text]');meta=parent?.getAttribute('data-pre-plain-text')||''}
    let sender='', phone='', originalAt=null, originalTime='';
    // WhatsApp's pre-plain-text metadata normally contains both the timestamp and group sender.
    const m=meta.match(/^\[([^\]]+)\]\s*(.*?):\s*$/);
    if(m){sender=m[2].trim();originalTime=m[1].trim();originalAt=parseDateValue(m[1]);}
    if(sender){const pm=sender.match(/\+?[\d][\d\s().-]{6,}/);if(pm){phone=pm[0].trim();sender=sender.replace(pm[0],'').replace(/[()\s-]+$/,'').trim()||sender;}}
    // Group sender is also rendered immediately above the message in some WhatsApp layouts.
    {
      const author=node.querySelector('[data-testid="msg-author"],[data-testid="author"],[data-testid="msg-author-name"],._ahx');
      const visible=(author?.getAttribute('title')||author?.textContent||'').trim();
      if(visible && visible!==message && !/^\+?[\d\s().-]{7,}$/.test(visible)) sender=visible;
      const phoneMatch=(visible||'').match(/\+?[\d][\d\s().-]{6,}/);
      if(phoneMatch){phone=phoneMatch[0].trim();sender=(visible.replace(phoneMatch[0],'').replace(/[()\s-]+$/,'').trim()||sender);}
    }
    if(!sender || /^\+?[\d\s().-]{7,}$/.test(sender)){
      const candidates=[...node.querySelectorAll('span[dir="auto"],span[title]')].filter(e=>!e.closest(QUOTE));
      for(const el of candidates){
        const t=(el.getAttribute('title')||el.textContent||'').trim();
        if(t && t!==message && t.length<100 && !/^\+?[\d\s().-]{7,}$/.test(t) && !/^\d{1,2}:\d{2}(\s?[ap]m)?$/i.test(t) && !/^(you|today|yesterday)$/i.test(t)){
          // Only accept a short label preceding the actual message text.
          if(textEl && el.compareDocumentPosition(textEl)&Node.DOCUMENT_POSITION_FOLLOWING){sender=t;break;}
        }
      }
    }
    // Fall back to WhatsApp's visible timestamp metadata when the full metadata attribute is absent.
    if(!originalAt){
      const timeEl=node.querySelector('[data-testid="msg-meta"] time,[data-testid="msg-meta"] span[title],time[title],[data-testid="msg-time"]');
      const raw=timeEl?.getAttribute('title')||timeEl?.getAttribute('aria-label')||timeEl?.textContent||'';
      if(raw){
        originalTime=raw.trim();
        originalAt=parseDateValue(raw);
        if(!originalAt){
          const tm=raw.match(/\b(\d{1,2}):(\d{2})(?:\s*([ap]m))?\b/i);
          if(tm){let h=Number(tm[1]),min=Number(tm[2]);if(tm[3]){const ap=tm[3].toLowerCase();if(ap==='pm'&&h<12)h+=12;if(ap==='am'&&h===12)h=0;}const d=new Date();d.setHours(h,min,0,0);originalAt=d.getTime();}
        }
      }
    }
    return {message,sender,phone,originalAt,originalTime,messageId:node.getAttribute('data-id')||node.closest('[data-id]')?.getAttribute('data-id')||''};
  }
  function findMessage(el){return el?.closest?.('[data-testid="msg-container"],.message-in,.message-out')||null}
  function reminderAt(choice, custom){const now=new Date();if(choice==='today'){now.setHours(20,0,0,0);if(now.getTime()<=Date.now())now.setDate(now.getDate()+1);return now.getTime()}if(choice==='24h')return Date.now()+86400000;if(choice==='3d')return Date.now()+3*86400000;if(choice==='custom'&&custom){const d=new Date(custom);return Number.isFinite(d.getTime())&&d>Date.now()?d.getTime():null}return null}
  function closeContextMenu(){contextMenu?.remove();contextMenu=null}
  function showContextMenu(node,x,y){
    closeContextMenu();contextMessage=node;
    const menu=document.createElement('div');menu.className='wam-context-menu';
    const save=document.createElement('button');save.type='button';save.textContent='＋ Save to WAMemory';
    save.onclick=()=>{closeContextMenu();openSave(node)};
    menu.appendChild(save);root().appendChild(menu);contextMenu=menu;
    const rect=menu.getBoundingClientRect();
    // Anchor beside the user's right-click point instead of overlaying the message.
    // Clamp to the viewport so it remains visible near screen edges.
    const left=Math.max(8,Math.min(x+260,window.innerWidth-rect.width-8));
    const top=Math.max(8,Math.min(y+8,window.innerHeight-rect.height-8));
    menu.style.left=left+'px';
    menu.style.top=top+'px';
  }
  const QUOTE='[data-testid="quoted-message"],[aria-label="Quoted message"],[aria-label="Quoted Message"]';
  const readURL=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});
  async function grab(el){
    const video=el.tagName==='VIDEO', src=el.currentSrc||el.src||'';
    let blob=null;
    try{
      if(src.startsWith('blob:'))blob=await (await fetch(src)).blob();
      else if(src.startsWith('https:')){const r=await chrome.runtime.sendMessage({type:'FETCH_MEDIA_URL',url:src});if(r?.ok)return {type:r.type,size:r.size,dataUrl:r.dataUrl}}
    }catch(_){}
    if(blob&&blob.size<=(video?20:18)*1048576&&/^(image|video)\//.test(blob.type))return {type:blob.type,size:blob.size,dataUrl:await readURL(blob)};
    // Fallback: copy the pixels already on screen.
    try{
      const w=el.naturalWidth||el.videoWidth,h=el.naturalHeight||el.videoHeight;if(!w||!h)return null;
      const cv=document.createElement('canvas');cv.width=w;cv.height=h;cv.getContext('2d').drawImage(el,0,0);
      const dataUrl=cv.toDataURL('image/jpeg',.92);
      return {type:'image/jpeg',size:Math.round(dataUrl.length*.75),dataUrl,preview:video||src.startsWith('data:')};
    }catch(_){return null}
  }
  async function captureMedia(scope,quoted){
    const els=[...scope.querySelectorAll('img,video')].filter(el=>{
      if(!quoted&&el.closest(QUOTE))return false;
      if(el.tagName==='VIDEO')return true;
      const r=el.getBoundingClientRect(),min=quoted?24:80;
      return r.width>=min&&r.height>=min&&!el.classList.contains('emoji');
    });
    const out=[],seen=new Set();
    for(const el of els.slice(0,10)){
      const a=await grab(el);if(!a||seen.has(a.dataUrl))continue;seen.add(a.dataUrl);
      a.name=`whatsapp-${Date.now()}-${out.length+1}.${a.type.split('/')[1].split(';')[0].replace('jpeg','jpg')}`;
      a.quoted=quoted;out.push(a);
    }
    return out;
  }
  async function captureQuote(row){
    const q=row.querySelector(QUOTE);if(!q)return null;
    const t=q.querySelector('.quoted-mention,[data-testid="selectable-text"],.selectable-text');
    const lines=(q.innerText||'').split('\n').map(x=>x.trim()).filter(Boolean);
    const sender=lines.length>1?lines[0]:'';
    let message=(t?.innerText||lines.slice(sender?1:0).join('\n')).trim();
    // If the original is still loaded in the chat, take its full text and photo.
    const key=message.replace(/(…|\.\.\.)$/,'');
    const original=key.length>7?[...document.querySelectorAll('#main [data-testid="msg-container"],#main .message-in,#main .message-out')]
      .find(n=>n!==row&&!row.contains(n)&&!n.contains(row)&&parseMessage(n).message.startsWith(key)):null;
    let media=[];
    if(original){message=parseMessage(original).message;media=(await captureMedia(original,false)).map(a=>({...a,quoted:true}))}
    if(!media.length)media=await captureMedia(q,true);
    return {sender,message,media};
  }
  async function openSave(node){
    if(activeDialog)activeDialog.remove();
    const row=node.closest('[data-id]')||node;
    const data=parseMessage(row);
    let quote=null,files=[];
    const group=chatTitle();
    const dialog=document.createElement('div');dialog.className='wam-modal';
    dialog.innerHTML=`<section class="wam-quick"><header class="wam-quick-head"><div><b>Save message</b><small>Private · stored on this device</small></div><button class="wam-x" aria-label="Close">×</button></header>
      <div class="wam-chatline"><span class="wam-chaticon">◉</span><div><strong class="wam-chatname"></strong><small class="wam-sender"></small></div></div>
      <div class="wam-quote"></div>
      <label class="wam-label">Category</label><select class="wam-category"><option>Important</option><option>Payments</option><option>Promises</option><option>Work</option><option>Personal</option><option>Addresses</option><option>Bookings</option><option>Documents</option><option>Other</option></select>
      <div class="wam-remind"><span>Remind me</span><button data-rem="none" class="chosen">No reminder</button><button data-rem="today">Today</button><button data-rem="24h">24 hours</button><button data-rem="3d">3 days</button><button data-rem="custom">Pick date</button></div>
      <input class="wam-custom-date" type="datetime-local" hidden>
      <details class="wam-extra"><summary>＋ Add a comment</summary><textarea class="wam-comment" rows="2" placeholder="Add a note for yourself (optional)"></textarea></details>
      <footer><button class="wam-cancel">Cancel</button><button class="wam-save">Save to WAMemory</button></footer>
      </section>`;
    root().appendChild(dialog);activeDialog=dialog;
    $('.wam-chatname',dialog).textContent=group||'WhatsApp chat';
    const senderLine=data.sender?`From ${data.sender}`:(group?'Sender unavailable':'');
    $('.wam-sender',dialog).textContent=senderLine+(data.phone?` · ${data.phone}`:'')+(data.originalTime?` · ${data.originalTime}`:'');
    const box=$('.wam-quote',dialog);
    const add=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;box.appendChild(e);return e};
    const body=add('div','',data.message);
    const saveBtn=$('.wam-save',dialog);saveBtn.disabled=true;saveBtn.textContent='Loading…';
    (async()=>{
      let own=[];
      try{own=await captureMedia(row,false);quote=await captureQuote(row)}catch(e){console.warn('WAMemory capture failed',e)}
      files=[...own,...(quote?.media||[])];
      if(quote){const q=add('div','wam-replyto',`${quote.sender||'Original message'}: ${quote.message||'Photo'}`);box.insertBefore(q,body)}
      for(const f of files){const e=add(f.type.startsWith('video')?'video':'img','wam-thumb');e.src=f.dataUrl}
      if(!own.length&&[...row.querySelectorAll('img,video')].some(e=>!e.closest(QUOTE)&&e.getBoundingClientRect().width>=80))toast('The photo could not be copied. Open it once, then save again.');
      const empty=!data.message&&!files.length&&!quote?.message;
      saveBtn.disabled=empty;saveBtn.textContent=empty?'Nothing to save yet':'Save to WAMemory';
    })();
    let choice='none';
    dialog.querySelectorAll('[data-rem]').forEach(b=>b.onclick=()=>{choice=b.dataset.rem;dialog.querySelectorAll('[data-rem]').forEach(x=>x.classList.toggle('chosen',x===b));$('.wam-custom-date',dialog).hidden=choice!=='custom'});
    const close=()=>{dialog.remove();activeDialog=null};$('.wam-x',dialog).onclick=$('.wam-cancel',dialog).onclick=close;
    dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
    $('.wam-save',dialog).onclick=async()=>{
      const custom=$('.wam-custom-date',dialog).value;const reminder=reminderAt(choice,custom);
      if(choice==='custom'&&!reminder){toast('Choose a future date and time.');return}
      const item={id:'wam_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8),message:data.message,sender:data.sender||'',contactName:data.sender||'',phone:data.phone||'',chatName:group||'',messageId:data.messageId,originalAt:data.originalAt,originalTime:data.originalTime||'',savedAt:Date.now(),category:$('.wam-category',dialog).value,tags:[],comment:$('.wam-comment',dialog).value.trim(),attachment:files[0]||null,attachments:files,replyTo:quote?{sender:quote.sender,message:quote.message}:null,reminderAt:reminder,reminderDone:false,archived:false,pinned:false,source:'WhatsApp Web'};
      try{const res=await chrome.runtime.sendMessage({type:'SAVE_MEMORY',item});if(res?.ok===false)throw Error(res.error);close();toast('Saved to WAMemory')}catch(e){toast('Could not save. Please retry.')}
    };
  }
  function saveCurrent(){
    const sel=window.getSelection();let node=findMessage(sel?.anchorNode?.nodeType===1?sel.anchorNode:sel?.anchorNode?.parentElement);
    if(!node)node=contextMessage||hoveredMessage;
    if(!node){toast('Select or right-click a WhatsApp message, then press Alt + W.');return}
    openSave(node);
  }
  document.addEventListener('pointerover',e=>{const n=findMessage(e.target);if(n)hoveredMessage=n},true);
  document.addEventListener('contextmenu',e=>{const n=findMessage(e.target);if(!n)return;e.preventDefault();showContextMenu(n,e.clientX,e.clientY)},true);
  document.addEventListener('click',e=>{if(contextMenu&&!contextMenu.contains(e.target))closeContextMenu()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeContextMenu();},true);
  window.addEventListener('scroll',closeContextMenu,true);
  let memoryPanel=null, memoryButton=null;
  function addMemoryRailButton(){
    if(document.getElementById('wam-rail-button'))return;
    const b=document.createElement('button');b.id='wam-rail-button';b.type='button';b.title='Saved messages';b.setAttribute('aria-label','WAMemory saved messages');b.innerHTML='<span class="wam-rail-glyph">▣</span>';
    b.addEventListener('click',()=>toggleMemoryPanel());
    document.body.appendChild(b);memoryButton=b;
  }
  async function toggleMemoryPanel(){
    if(memoryPanel){memoryPanel.remove();memoryPanel=null;return;}
    const panel=document.createElement('section');panel.id='wam-memory-panel';panel.innerHTML='<header><b>Saved messages</b><div class="wam-panel-actions"><button type="button" class="wam-open-dashboard">Dashboard</button><button type="button" aria-label="Close">×</button></div></header><div class="wam-memory-items">Loading…</div>';
    root().appendChild(panel);memoryPanel=panel;panel.querySelector('header button[aria-label="Close"]').onclick=()=>{panel.remove();memoryPanel=null;};panel.querySelector('.wam-open-dashboard').onclick=()=>chrome.runtime.sendMessage({type:'OPEN_DASHBOARD'}).catch(()=>toast('Open the extension menu to launch the dashboard.'));
    try{
      const res=await chrome.runtime.sendMessage({type:'GET_ALL_MEMORIES'});const items=(res?.items||[]).filter(x=>!x.archived).sort((a,b)=>(b.savedAt||0)-(a.savedAt||0));
      const list=panel.querySelector('.wam-memory-items');
      if(!items.length){list.textContent='No saved messages yet.';return;}
      list.innerHTML=items.map(m=>`<button class="wam-memory-item" data-memory="${String(m.id).replace(/[^a-zA-Z0-9_-]/g,'')}"><b>${escapeHTML(m.contactName||m.sender||m.chatName||'WhatsApp chat')}</b><span>${escapeHTML(m.message||'')}</span><small>${escapeHTML(m.chatName||'')} · ${escapeHTML(m.originalTime||'')}</small></button>`).join('');
      list.querySelectorAll('[data-memory]').forEach(btn=>btn.onclick=()=>{const m=items.find(x=>String(x.id).replace(/[^a-zA-Z0-9_-]/g,'')===btn.dataset.memory);if(m)openSavedLocation(m);});
    }catch(e){panel.querySelector('.wam-memory-items').textContent='Could not load saved messages.';}
  }
  function escapeHTML(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  let locateObserver=null,locateHint=null,locateTimer=null;
  function stopLocate(){locateObserver?.disconnect();locateObserver=null;if(locateTimer)clearTimeout(locateTimer);locateTimer=null;locateHint?.remove();locateHint=null;}
  function findSavedMessage(m){
    if(m.messageId){const exact=document.querySelector(`[data-id="${CSS.escape(m.messageId)}"]`);if(exact)return exact;}
    if(!m.message)return null;
    const needle=m.message.trim().slice(0,Math.min(90,m.message.trim().length));if(!needle)return null;
    const nodes=[...document.querySelectorAll('[data-testid="msg-container"],.message-in,.message-out')];
    return nodes.find(n=>(n.innerText||'').includes(needle))||null;
  }
  function highlightSaved(m){if(m.chatName&&chatTitle()&&chatTitle()!==m.chatName)return false;const target=findSavedMessage(m);if(!target)return false;stopLocate();target.scrollIntoView({behavior:'smooth',block:'center'});target.classList.add('wam-memory-highlight');setTimeout(()=>target.classList.remove('wam-memory-highlight'),4000);toast('Found your saved message');return true;}
  async function openSavedLocation(m){
    memoryPanel?.remove();memoryPanel=null;stopLocate();
    const side=document.querySelector('#pane-side');
    if(m.chatName&&side){const row=[...side.querySelectorAll('[role="listitem"],[data-testid="cell-frame-container"]')].find(x=>(x.innerText||'').includes(m.chatName));if(row){row.click();await new Promise(r=>setTimeout(r,900));}}
    if(highlightSaved(m))return;
    const hint=document.createElement('div');hint.className='wam-locate-hint';
    hint.innerHTML='<b>Message not on screen yet</b><p></p><button type="button">OK</button>';
    hint.querySelector('p').textContent=`Go to the same ${m.chatName?'chat or group, "'+m.chatName+'"':'chat or group'}, and scroll up if needed. WAMemory will find and highlight the message.`;
    hint.querySelector('button').onclick=()=>hint.remove();
    root().appendChild(hint);locateHint=hint;
    setTimeout(()=>hint.remove(),9000);
    locateObserver=new MutationObserver(()=>{highlightSaved(m)});
    locateObserver.observe(document.body,{childList:true,subtree:true});
    locateTimer=setTimeout(stopLocate,120000);
  }
  function markActiveChatRow(){
    const side=document.querySelector('#pane-side');if(!side)return;
    side.querySelectorAll('.wam-active-chat-row').forEach(el=>el.classList.remove('wam-active-chat-row'));
    const title=chatTitle();if(!title)return;
    const rows=[...side.querySelectorAll('[role="listitem"], [data-testid="cell-frame-container"]')];
    const row=rows.find(el=>{
      const titleNode=el.querySelector('[data-testid="cell-frame-title"], [title], [dir="auto"]');
      const label=(titleNode?.getAttribute('title')||titleNode?.textContent||'').trim();
      return label===title;
    });
    if(row)row.classList.add('wam-active-chat-row');
  }
  const railObserver=new MutationObserver(()=>{addMemoryRailButton();markActiveChatRow()});railObserver.observe(document.documentElement,{childList:true,subtree:true});setTimeout(()=>{addMemoryRailButton();markActiveChatRow()},1200);
  chrome.storage.local.get(['wamShieldEnabled'],v=>{if(v.wamShieldEnabled){shield=true;document.documentElement.classList.add('wam-shield-on')}});
  chrome.runtime.onMessage.addListener(msg=>{
    if(msg?.type==='QUICK_SAVE'||msg?.type==='SAVE_SELECTION')saveCurrent();
    if(msg?.type==='TOGGLE_SHIELD'){shield=!shield;chrome.storage.local.set({wamShieldEnabled:shield});document.documentElement.classList.toggle('wam-shield-on',shield);toast(shield?'Shield enabled':'Shield disabled')}
    if(msg?.type==='SET_SHIELD'){shield=!!msg.enabled;chrome.storage.local.set({wamShieldEnabled:shield});document.documentElement.classList.toggle('wam-shield-on',shield)}
    if(msg?.type==='REMINDER_DUE')chrome.runtime.sendMessage({type:'OPEN_DASHBOARD'});
  });
  // Shield: tag exactly one layer per item, so text, captions, photos and videos blur and reveal together.
  function tag(el){if(el&&!el.parentElement?.closest('.wam-blur'))el.classList.add('wam-blur')}
  function tagShield(){
    document.querySelectorAll('#main [data-id],#main [role="row"],#main .message-in,#main .message-out').forEach(r=>{
      const inner=r.querySelectorAll('[data-testid="msg-container"]');
      if(inner.length)inner.forEach(tag);else if(!r.querySelector('[data-id],.wam-blur'))tag(r);
    });
    document.querySelectorAll('#pane-side img,#pane-side span[title],#pane-side span[dir],#pane-side [data-testid="cell-frame-secondary"],#main header img,#main header span[dir]').forEach(tag);
  }
  let queued=false;
  new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;tagShield()})}}).observe(document.documentElement,{childList:true,subtree:true});
  tagShield();
  let away=false;
  chrome.storage.local.get('wamAway',v=>away=!!v.wamAway);
  chrome.storage.onChanged.addListener(ch=>{if(ch.wamAway)away=!!ch.wamAway.newValue});
  window.addEventListener('blur',()=>{if(away)document.documentElement.classList.add('wam-away')});
  window.addEventListener('focus',()=>document.documentElement.classList.remove('wam-away'));
  // Quick replies: type /name in the message box, then press Tab.
  document.addEventListener('keydown',e=>{
    const box=e.target.closest?.('#main footer [contenteditable="true"]');
    if(e.key!=='Tab'||!box)return;
    const found=box.innerText.trimEnd().match(/\/([\p{L}\p{N}_-]+)$/u);
    const text=found&&replies[found[1].toLowerCase()];
    if(!text)return;
    e.preventDefault();e.stopPropagation();
    const sel=getSelection();
    for(let n=0;n<found[0].length;n++)sel.modify('extend','backward','character');
    document.execCommand('insertText',false,text);
  },true);
  let replies={};
  chrome.storage.local.get('wamReplies',v=>replies=v.wamReplies||{});
  chrome.storage.onChanged.addListener(ch=>{if(ch.wamReplies)replies=ch.wamReplies.newValue||{}});
})();