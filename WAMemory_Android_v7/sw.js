const put=item=>new Promise((ok,no)=>{const r=indexedDB.open('wam-mobile',1);r.onupgradeneeded=()=>r.result.createObjectStore('items',{keyPath:'id'});r.onsuccess=()=>{const t=r.result.transaction('items','readwrite');t.objectStore('items').put(item);t.oncomplete=ok;t.onerror=no};r.onerror=no});
self.addEventListener('install',e=>e.waitUntil(caches.open('wam7').then(c=>c.addAll(['./','manifest.json','ui.css','content.css','db.js','dashboard.js','android.js','icons/icon128.png','icons/icon48.png']))));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method==='POST'&&u.pathname.endsWith('/share')){
    e.respondWith((async()=>{const f=await e.request.formData();
      await put({id:'inbox',kind:'inbox',text:[f.get('text'),f.get('url')].filter(Boolean).join('\n'),files:f.getAll('files')});
      return Response.redirect('./',303)})());
  }else if(e.request.method==='GET'&&u.origin===location.origin){
    e.respondWith(fetch(e.request).then(r=>{const c=r.clone();if(r.ok)caches.open('wam7').then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
  }
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>l.length?l[0].focus():clients.openWindow('./')))});
