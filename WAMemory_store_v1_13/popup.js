document.getElementById("dashboard").onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL("dashboard.html")});
document.getElementById("quickSave").onclick=async()=>{const [tab]=await chrome.tabs.query({url:"https://web.whatsapp.com/*",active:true,currentWindow:true});if(tab){try{await chrome.tabs.sendMessage(tab.id,{type:"QUICK_SAVE"})}catch(_){alert("Refresh WhatsApp Web and try again.")}}else alert("Open WhatsApp Web first.");window.close()};
document.getElementById("shield").onclick=async()=>{const tabs=await chrome.tabs.query({url:"https://web.whatsapp.com/*",active:true,currentWindow:true});if(tabs[0])chrome.tabs.sendMessage(tabs[0].id,{type:"TOGGLE_SHIELD"});window.close()};
const away=document.getElementById("away");
chrome.storage.local.get("wamAway",v=>away.checked=!!v.wamAway);
away.onchange=()=>chrome.storage.local.set({wamAway:away.checked});
