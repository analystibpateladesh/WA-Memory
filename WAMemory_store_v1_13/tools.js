(async()=>{
let {wamLater=[],wamReplies={}}=await chrome.storage.local.get(["wamLater","wamReplies"]);
const row=(label,key)=>`<div class="cat-row"><span>${esc(label)}</span><button data-key="${esc(key)}" aria-label="Remove">×</button></div>`;
function draw(){
  $("#lList").innerHTML=wamLater.filter(s=>!s.done).map(s=>row(`${date(s.when)}, ${s.phone}: ${s.text}`,s.id)).join("");
  $("#qList").innerHTML=Object.entries(wamReplies).map(([k,v])=>row(`/${k}  ${v}`,k)).join("");
}
async function save(){await chrome.storage.local.set({wamLater,wamReplies});await wamRebuildAlarms();draw()}
$("#lAdd").onclick=async()=>{
  const phone=$("#lPhone").value.replace(/\D/g,""),text=$("#lText").value.trim(),when=new Date($("#lWhen").value).getTime();
  if(phone.length<8||!text||!(when>Date.now()))return toast("Add a number, a message and a future time");
  ({wamLater=[]}=await chrome.storage.local.get("wamLater"));
  wamLater.push({id:wamId(),phone,text,when});await save();$("#lText").value="";toast("Scheduled");
};
$("#qAdd").onclick=async()=>{
  const name=$("#qName").value.trim().replace(/^\//,"").toLowerCase(),text=$("#qText").value.trim();
  if(!/^[\p{L}\p{N}_-]+$/u.test(name)||!text)return toast("Use a one-word name and add some text");
  wamReplies[name]=text;await save();$("#qName").value=$("#qText").value="";toast("Reply saved");
};
$("#lList").onclick=e=>{const k=e.target.dataset.key;if(k){wamLater=wamLater.filter(s=>s.id!==k);save()}};
$("#qList").onclick=e=>{const k=e.target.dataset.key;if(k){delete wamReplies[k];save()}};
chrome.storage.onChanged.addListener(ch=>{if(ch.wamLater){wamLater=ch.wamLater.newValue||[];draw()}});
draw();
})();
