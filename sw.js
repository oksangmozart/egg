"use strict";
const CACHE="egg-hatch-v1.7.0";
const ASSETS=["./index.html","./style.css","./questions.js","./game.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png","./icons/maskable-512.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS);await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(k=>k.startsWith("egg-hatch-")&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim();})()));
self.addEventListener("fetch",event=>{
  if(event.request.method!=="GET" || new URL(event.request.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(event.request.mode==="navigate"){
      const saved=await cache.match("./index.html");if(saved)return saved;
      return fetch(event.request);
    }
    const hit=await cache.match(event.request,{ignoreSearch:true});if(hit)return hit;
    return fetch(event.request);
  })());
});
