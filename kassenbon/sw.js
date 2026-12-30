"use strict";
const CACHE="kassenbon-shell-v0.5.1";
const SHELL=[
 "./",
 "index.html",
 "manifest.webmanifest",
 "version.json",
 "icons/icon.svg",
 "icons/icon-192.png.b64.txt",
 "icons/icon-512.png.b64.txt",
 "icons/icon-maskable-512.png.b64.txt",
 "icons/apple-touch-icon.png.b64.txt"
];
const ICON_B64={
 "icon-192.png":"icons/icon-192.png.b64.txt",
 "icon-512.png":"icons/icon-512.png.b64.txt",
 "icon-maskable-512.png":"icons/icon-maskable-512.png.b64.txt",
 "apple-touch-icon.png":"icons/apple-touch-icon.png.b64.txt"
};
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil(
  caches.keys()
   .then(keys=>Promise.all(keys.filter(k=>k.startsWith("kassenbon-shell-")&&k!==CACHE).map(k=>caches.delete(k))))
   .then(()=>self.clients.claim())
 );
});
function decodePng(text){
 const bin=atob(text.replace(/\s+/g,""));
 const bytes=new Uint8Array(bin.length);
 for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
 return new Response(bytes,{headers:{"Content-Type":"image/png","Cache-Control":"public, max-age=86400"}});
}
async function iconResponse(url){
 const name=url.pathname.split("/").pop();
 const b64Path=ICON_B64[name];
 if(!b64Path)return fetch(url);
 const cache=await caches.open(CACHE);
 let hit=await cache.match(b64Path);
 if(!hit){
  hit=await fetch(new URL(b64Path,self.registration.scope));
  if(hit.ok)cache.put(b64Path,hit.clone());
 }
 if(!hit||!hit.ok)return fetch(url);
 return decodePng(await hit.text());
}
async function networkFirst(request,cacheKey){
 const cache=await caches.open(CACHE);
 try{
  const fresh=await fetch(request);
  if(fresh.ok)cache.put(cacheKey||request,fresh.clone());
  return fresh;
 }catch(e){
  const hit=await cache.match(cacheKey||request,{ignoreSearch:true});
  if(hit)return hit;
  throw e;
 }
}
async function cacheFirst(request){
 const cache=await caches.open(CACHE);
 const hit=await cache.match(request,{ignoreSearch:true});
 if(hit)return hit;
 const fresh=await fetch(request);
 if(fresh.ok)cache.put(request,fresh.clone());
 return fresh;
}
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 const scopePath=new URL(self.registration.scope).pathname;
 if(!url.pathname.startsWith(scopePath))return;
 const rel=url.pathname.slice(scopePath.length);
 // OCR-Dateien und alles andere: normal laden, nichts ungefragt groß vorladen/cachen.
 if(rel.startsWith("ocr/"))return;
 if(ICON_B64[rel.split("/").pop()]&&rel.startsWith("icons/")){
  event.respondWith(iconResponse(url));
  return;
 }
 if(request.mode==="navigate"||rel===""||rel==="index.html"){
  event.respondWith(networkFirst(request,"index.html"));
  return;
 }
 if(rel==="version.json"||rel==="manifest.webmanifest"){
  event.respondWith(networkFirst(request,rel));
  return;
 }
 if(SHELL.includes(rel)){
  event.respondWith(cacheFirst(request));
 }
});
