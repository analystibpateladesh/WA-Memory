const DEFAULT_CATS = ["Important","Payments","Promises","Work","Personal","Addresses","Bookings","Documents","Other"];
let memories = [], categories = [...DEFAULT_CATS], selectedId = null, currentView = "chats", shieldOn = false;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(s){const el=$("#toast");el.textContent=s;el.classList.remove("hidden");setTimeout(()=>el.classList.add("hidden"),2600)}
function date(ts){return ts?new Date(ts).toLocaleString():"Unavailable"}
function day(ts){return ts?new Date(ts).toLocaleDateString():""}
function initials(s){return (s||"W").split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}
function activeItems(){return memories.filter(m=>currentView==="archive"?m.archived:!m.archived)}
async function refresh(){memories=await wamAll(); renderAll(); }
function renderAll(){ $("#countAll").textContent=memories.filter(m=>!m.archived).length; $("#countRem").textContent=memories.filter(m=>m.reminderAt&&!m.reminderDone&&!m.archived).length; renderCategoryNav(); renderMemoryList(); renderMedia(); renderStatusDrafts(); renderReminders(); renderPinned(); renderArchive(); if(selectedId && !memories.some(m=>m.id===selectedId)) selectedId=null; if(selectedId) renderDetail(selectedId); }
function renderCategoryNav(){
  $("#categoryNav").innerHTML=categories.map(c=>`<button class="nav category-link" data-category="${esc(c)}">${catIcon(c)}${esc(c)}</button>`).join("");
  $("#filterCategory").innerHTML='<option value="">All categories</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join("");
  $("#editCategory").innerHTML=categories.map(c=>`<option>${esc(c)}</option>`).join("");
  $("#categoryManage").innerHTML=categories.map(c=>`<div class="cat-row"><span>${esc(c)}</span><button data-remove-cat="${esc(c)}" title="Remove category">×</button></div>`).join("");
  document.querySelectorAll("[data-category]").forEach(b=>b.onclick=()=>{ $("#filterCategory").value=b.dataset.category; switchView("chats"); renderMemoryList(); });
  document.querySelectorAll("[data-remove-cat]").forEach(b=>b.onclick=()=>{const c=b.dataset.removeCat;if(DEFAULT_CATS.includes(c)){toast("Default categories cannot be removed.");return;}categories=categories.filter(x=>x!==c);localStorage.setItem("wam-categories",JSON.stringify(categories));renderCategoryNav();});
}
function card(m){return `<button class="memory-card ${selectedId===m.id?"selected":""}" data-id="${m.id}"><div class="card-avatar">${esc(initials(m.contactName||m.chatName))}</div><div class="card-body"><div class="card-line"><b>${esc(m.contactName||m.chatName||"Quick note")}</b><time>${esc(day(m.savedAt))}</time></div><div class="card-message">${esc(m.message||"")}</div><div class="card-meta"><span class="pill">${esc(m.category||"Other")}</span>${m.reminderAt&&!m.reminderDone?'<span class="reminder-dot">◷ Reminder</span>':''}${m.pinned?'★':''}${m.attachment?' ▧':''}</div></div></button>`}
function renderMemoryList(){
 const q=$("#search").value.toLowerCase(), cat=$("#filterCategory").value, sort=$("#sort").value;
 let arr=memories.filter(m=>!m.archived);
 if(currentView==="pinned")arr=arr.filter(m=>m.pinned);
 if(cat)arr=arr.filter(m=>m.category===cat);
 if(q)arr=arr.filter(m=>[m.message,m.replyTo?.message,m.replyTo?.sender,m.comment,m.contactName,m.phone,m.chatName,m.category,...(m.tags||[])].join(" ").toLowerCase().includes(q));
 if(sort==="oldest")arr.sort((a,b)=>a.savedAt-b.savedAt);
 else if(sort==="reminder")arr.sort((a,b)=>(a.reminderAt||Infinity)-(b.reminderAt||Infinity));
 else if(sort==="contact")arr.sort((a,b)=>(a.contactName||"").localeCompare(b.contactName||""));
 else arr.sort((a,b)=>b.savedAt-a.savedAt);
 $("#memoryList").innerHTML=arr.length?arr.map(card).join(""):'<div class="empty small-empty"><div class="empty-icon">▣</div><h3>No memories found</h3><p>Save a message from WhatsApp Web using the ＋ Save button.</p></div>';
 document.querySelectorAll("#memoryList [data-id]").forEach(b=>b.onclick=()=>{selectedId=b.dataset.id;renderMemoryList();renderDetail(selectedId)});
}
function renderDetail(id){
 const m=memories.find(x=>x.id===id);if(!m){$("#detail").innerHTML='<div class="empty"><h2>Select a memory</h2></div>';return;}
 $("#detail").innerHTML=`<div class="detail-head"><div class="card-avatar big">${esc(initials(m.contactName||m.chatName))}</div><div class="detail-title"><h2>${esc(m.contactName||m.chatName||"Quick note")}</h2><p>${esc(m.chatName||"Personal note")} ${m.phone?"· "+esc(m.phone):""}</p></div><div class="detail-actions"><button class="icon-btn" data-action="pin">${m.pinned?"★":"☆"}</button><button class="icon-btn" data-action="edit">✎</button><button class="icon-btn" data-action="archive">▤</button><button class="icon-btn danger" data-action="delete">⌫</button></div></div>
 <div class="detail-scroll"><div class="bubble-wrap"><div class="bubble">${m.replyTo?`<blockquote><b>${esc(m.replyTo.sender||"Original message")}</b>${esc(m.replyTo.message||"Photo")}${files(m,true)}</blockquote>`:""}${esc(m.message||"")}${files(m,false)}</div><small>Original message · ${esc(date(m.originalAt))}</small></div>
 <div class="info-block"><label>YOUR COMMENT</label><p>${esc(m.comment||"No comment added.")}</p></div>
 <div class="info-grid"><div><label>CATEGORY</label><b>${esc(m.category||"Other")}</b></div><div><label>SAVED ON</label><b>${esc(date(m.savedAt))}</b></div><div><label>SENDER</label><b>${esc(m.sender||m.contactName||"Not available")}</b></div><div><label>PHONE</label><b>${esc(m.phone||"Not available")}</b></div><div><label>MESSAGE TIME</label><b>${esc(m.originalTime||date(m.originalAt))}</b></div><div><label>SOURCE</label><b>${esc(m.source||"Quick note")}</b></div></div>
 <div class="info-block"><label>TAGS</label><p>${(m.tags||[]).map(t=>`<span class="pill">${esc(t)}</span>`).join(" ")||"No tags"}</p></div>
 <div class="info-block"><label>REMINDER</label><p>${m.reminderAt?esc(date(m.reminderAt))+(m.reminderDone?" · Completed":" · Pending"):"No reminder set"}</p>${m.reminderAt?`<button class="outline tiny" data-action="done">${m.reminderDone?"Reopen reminder":"Mark reminder done"}</button>`:""}</div>
 <div class="info-block"><label>ATTACHMENT</label>${m.attachment?`<div class="attachment"><span>▧ ${esc(m.attachment.name)}</span><button class="outline tiny" data-action="download">Download</button></div>`:"<p>No attachment</p>"}</div></div>`;
 $("#detail").querySelectorAll("[data-action]").forEach(b=>b.onclick=()=>action(b.dataset.action,m));
}
async function action(a,m){
 if(a==="pin"){m.pinned=!m.pinned;await wamPut(m);refresh();}
 if(a==="archive"){m.archived=true;await wamPut(m);selectedId=null;refresh();}
 if(a==="delete"){if(confirm("Delete this saved memory permanently?")){await wamDelete(m.id);selectedId=null;refresh();}}
 if(a==="edit")openEditor(m);
 if(a==="done"){m.reminderDone=!m.reminderDone;await wamPut(m);await wamRebuildAlarms();refresh();}
 if(a==="download"&&m.attachment){const url=URL.createObjectURL(m.attachment.blob);const a=document.createElement("a");a.href=url;a.download=m.attachment.name;a.click();URL.revokeObjectURL(url);}
}
function renderMedia(){const arr=memories.filter(m=>!m.archived&&m.attachment?.blob).sort((a,b)=>b.savedAt-a.savedAt);$('#mediaList').innerHTML=arr.length?arr.map(m=>`<button class="memory-card" data-id="${m.id}"><div class="media-thumb">▧</div><div class="card-body"><div class="card-line"><b>${esc(m.contactName||m.chatName||'WhatsApp image')}</b><time>${esc(day(m.savedAt))}</time></div><div class="card-message">${esc(m.message||m.attachment.name||'Saved media')}</div><div class="card-meta"><span class="pill">${esc(m.category||'Other')}</span><span>${(m.attachment.size/1024/1024).toFixed(1)} MB</span></div></div></button>`).join(''):'<div class="empty small-empty"><h3>No saved media yet</h3><p>Images saved from WhatsApp will appear here.</p></div>';bindList('#mediaList');}
function renderStatusDrafts(){const arr=memories.filter(m=>!m.archived&&(m.tags||[]).includes('status-draft')).sort((a,b)=>b.savedAt-a.savedAt);$('#statusList').innerHTML=arr.length?arr.map(card).join(''):'<div class="empty small-empty"><h3>No status drafts</h3><p>Save a caption or idea above. You can copy it into WhatsApp Status when ready.</p></div>';bindList('#statusList');}
function renderReminders(){const arr=memories.filter(m=>m.reminderAt&&!m.reminderDone&&!m.archived).sort((a,b)=>a.reminderAt-b.reminderAt);$("#reminderList").innerHTML=arr.length?arr.map(card).join(""):'<div class="empty small-empty"><h3>No pending reminders</h3><p>Set a reminder while saving or editing a memory.</p></div>';bindList("#reminderList");}
function renderPinned(){const arr=memories.filter(m=>m.pinned&&!m.archived);$("#pinnedList").innerHTML=arr.length?arr.map(card).join(""):'<div class="empty small-empty"><h3>No pinned memories</h3></div>';bindList("#pinnedList");}
function renderArchive(){const arr=memories.filter(m=>m.archived);$("#archiveList").innerHTML=arr.length?arr.map(m=>card(m).replace('class="memory-card','class="memory-card archived-card')).join(""):'<div class="empty small-empty"><h3>Archive is empty</h3></div>';bindList("#archiveList");}
function bindList(sel){document.querySelectorAll(sel+" [data-id]").forEach(b=>b.onclick=()=>{selectedId=b.dataset.id;const m=memories.find(x=>x.id===selectedId);if(m?.archived){m.archived=false;wamPut(m).then(refresh);toast("Memory restored");}else{switchView("chats");renderMemoryList();renderDetail(selectedId);}})}
function switchView(v){currentView=v;document.querySelectorAll(".view").forEach(x=>x.classList.remove("active"));$("#view-"+v)?.classList.add("active");document.querySelectorAll(".nav").forEach(x=>x.classList.toggle("active",x.dataset.view===v));const titles={chats:["All messages","Your saved WhatsApp messages and notes."],media:["Media","Photos and files saved from chats."],status:["Status drafts","Captions and ideas ready when you are."],reminders:["Reminders","Upcoming commitments and follow-ups."],pinned:["Pinned","Your most important saved messages."],archive:["Archive","Memories you've put away."],import:["Imported chats","Chats you exported from WhatsApp."],tools:["Chat tools","Send later and quick replies."],shield:["Shield","Privacy controls for WhatsApp Web."],settings:["Settings & backup","Manage your local data and categories."]};$("#viewTitle").textContent=titles[v][0];$("#viewSub").textContent=titles[v][1];}
function openEditor(m=null){
 const f=$("#editForm");f.reset();$("#editorTitle").textContent=m?"Edit memory":"Quick note";
 f.elements.id.value=m?.id||"";f.elements.message.value=m?.message||"";f.elements.contactName.value=m?.contactName||"";f.elements.phone.value=m?.phone||"";f.elements.chatName.value=m?.chatName||"";f.elements.category.value=m?.category||"Important";f.elements.tags.value=(m?.tags||[]).join(",");f.elements.comment.value=m?.comment||"";
 if(m?.reminderAt){const d=new Date(m.reminderAt);f.elements.reminderDate.value=d.toLocaleDateString("en-CA");f.elements.reminderTime.value=d.toTimeString().slice(0,5);}
 $("#editor").classList.remove("hidden");
}
$("#editForm").onsubmit=async e=>{e.preventDefault();const f=e.target,id=f.elements.id.value,old=id?memories.find(x=>x.id===id):null;let attachment=old?.attachment||null;const file=f.elements.attachment.files[0];if(file){if(file.size>12*1024*1024){toast("Attachment too large (12 MB max)");return;}attachment={name:file.name,type:file.type,size:file.size,blob:file};if(old)old.attachments=[attachment];}
 let reminderAt=null;if(f.elements.reminderDate.value){reminderAt=new Date(`${f.elements.reminderDate.value}T${f.elements.reminderTime.value||"09:00"}`).getTime();if(reminderAt<=Date.now()){toast("Reminder must be in the future");return;}}
 const item={...(old||{}),id:id||wamId(),message:f.elements.message.value.trim(),contactName:f.elements.contactName.value.trim(),phone:f.elements.phone.value.trim(),chatName:f.elements.chatName.value.trim(),category:f.elements.category.value,tags:f.elements.tags.value.split(",").map(x=>x.trim()).filter(Boolean),comment:f.elements.comment.value.trim(),attachment,reminderAt,reminderDone:reminderAt?false:true,savedAt:old?.savedAt||Date.now(),originalAt:old?.originalAt||null,source:old?.source||"Quick note",archived:old?.archived||false,pinned:old?.pinned||false};
 await wamPut(item);$("#editor").classList.add("hidden");selectedId=item.id;await wamRebuildAlarms();await refresh();toast("Memory saved");
};
$('#statusText').oninput=()=>$('#statusCount').textContent=$('#statusText').value.length+' / 700';
$('#saveStatusDraft').onclick=async()=>{const text=$('#statusText').value.trim();if(!text){toast('Write a status idea first');return;}const item={id:wamId(),message:text,contactName:'Status draft',chatName:'WhatsApp Status',category:'Personal',tags:['status-draft'],comment:'Draft only — not posted to WhatsApp.',savedAt:Date.now(),originalAt:null,source:'Status draft',attachment:null,reminderAt:null,reminderDone:true,archived:false,pinned:false};await wamPut(item);$('#statusText').value='';$('#statusCount').textContent='0 / 700';await refresh();toast('Status draft saved');};
$("#newNote").onclick=()=>openEditor();$("#closeEditor").onclick=$("#cancelEditor").onclick=()=>$("#editor").classList.add("hidden");
document.querySelectorAll(".nav[data-view]").forEach(b=>b.onclick=()=>switchView(b.dataset.view));
$("#search").oninput=renderMemoryList;$("#filterCategory").onchange=renderMemoryList;$("#sort").onchange=renderMemoryList;
$("#addCategory").onclick=()=>{const v=$("#newCategory").value.trim();if(!v)return;if(!categories.includes(v))categories.push(v);localStorage.setItem("wam-categories",JSON.stringify(categories));$("#newCategory").value="";renderCategoryNav();toast("Category added");};
chrome.storage.local.get(["wamShieldEnabled"],v=>{shieldOn=!!v.wamShieldEnabled;$("#shieldToggle").textContent=shieldOn?"◉ Shield on":"◉ Shield off";$("#shieldBig").textContent=shieldOn?"Disable Shield":"Enable Shield";});
function toggleShield(){shieldOn=!shieldOn;chrome.storage.local.set({wamShieldEnabled:shieldOn});$("#shieldToggle").textContent=shieldOn?"◉ Shield on":"◉ Shield off";$("#shieldBig").textContent=shieldOn?"Disable Shield":"Enable Shield";chrome.tabs.query({url:"https://web.whatsapp.com/*"}).then(t=>t.forEach(x=>chrome.tabs.sendMessage(x.id,{type:"SET_SHIELD",enabled:shieldOn}).catch(()=>{})));toast(shieldOn?"Shield enabled on open WhatsApp tabs":"Shield disabled");}
$("#shieldToggle").onclick=toggleShield;$("#shieldBig").onclick=toggleShield;
async function pack(v){if(v instanceof Blob)return {__data:await blobToDataURL(v)};if(Array.isArray(v))return Promise.all(v.map(pack));if(v&&typeof v==="object"){const o={};for(const k in v)o[k]=await pack(v[k]);return o}return v}
function unpack(v){if(v?.__data)return dataURLBlob(v.__data);if(Array.isArray(v))return v.map(unpack);if(v&&typeof v==="object")for(const k in v)v[k]=unpack(v[k]);return v}
$("#export").onclick=async()=>{const full={format:"WAMemory backup",version:2,exportedAt:Date.now(),categories,memories:await pack(await wamAll())};downloadBlob(new Blob([JSON.stringify(full)],{type:"application/json"}),"wamemory-backup.json")};
function blobToDataURL(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(blob);});}
function dataURLBlob(url){const [meta,data]=url.split(",");const mime=(meta.match(/:(.*?);/)||[])[1]||"application/octet-stream";const bin=atob(data);const arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);return new Blob([arr],{type:mime});}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$("#import").onclick=async()=>{const file=$("#importFile").files[0];if(!file){toast("Choose a backup file first");return;}try{const data=JSON.parse(await file.text());if(data.format!=="WAMemory backup"||!Array.isArray(data.memories))throw Error("Invalid backup");for(const m of data.memories.map(unpack)){if(m.attachment?.dataURL){m.attachment.blob=dataURLBlob(m.attachment.dataURL);delete m.attachment.dataURL;}await wamPut(m);}if(Array.isArray(data.categories)){categories=[...new Set([...DEFAULT_CATS,...data.categories])];localStorage.setItem("wam-categories",JSON.stringify(categories));}await wamRebuildAlarms();await refresh();renderCategoryNav();toast("Backup restored");}catch(e){toast("Could not restore: "+e.message);}};
chrome.runtime.onMessage.addListener(msg=>{if(msg?.type==="REMINDER_DUE"){refresh();toast("A WAMemory reminder is due");}});
(async()=>{try{const saved=JSON.parse(localStorage.getItem("wam-categories")||"null");if(Array.isArray(saved))categories=[...new Set([...DEFAULT_CATS,...saved])];renderCategoryNav();await refresh();const hash=location.hash.match(/memory=([^&]+)/);if(hash){selectedId=decodeURIComponent(hash[1]);renderMemoryList();renderDetail(selectedId);}}catch(e){console.error(e);toast("Could not load local memory store");}})();

function files(m,quoted){const list=m.attachments?.length?m.attachments:m.attachment?[m.attachment]:[];return list.filter(f=>f.blob&&!!f.quoted===quoted).map(f=>{const u=URL.createObjectURL(f.blob);return (f.type.startsWith("video")?`<video controls class="saved-image-preview" src="${u}"></video>`:`<img class="saved-image-preview" src="${u}" alt="Saved photo">`)+(f.preview?"<small>Preview only</small>":"")}).join("")}

function catIcon(c){const p={'Important': '<path d="m12 3 3 6 6 1-4.500 4 1 6-5.500-3-5.500 3 1-6L3 10l6-1z"/>', 'Payments': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>', 'Promises': '<path d="M20 6 9 17l-5-5"/>', 'Work': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3"/>', 'Personal': '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-9 15-9 16 0"/>', 'Addresses': '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2"/>', 'Bookings': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', 'Documents': '<path d="M6 3h8l4 4v14H6zM9 12h6M9 16h6"/>', 'Other': '<path d="M3 12V3h9l9 9-9 9zM7.500 7.500h.01"/>'};return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${p[c]||p.Other}</svg>`}
