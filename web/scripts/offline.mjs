import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const root=new URL('../dist/',import.meta.url)
const names=(await readdir(root,{recursive:true,withFileTypes:true})).filter(e=>e.isFile() && e.name!=='sw.js')
const {relative,join}=await import('node:path')
const {fileURLToPath}=await import('node:url')
const paths=names.map(e=>relative(fileURLToPath(root),join(e.parentPath,e.name)).replaceAll('\\','/')).sort()
const hash=createHash('sha256')
for(const path of paths)hash.update(path).update(await readFile(new URL(path,root)))
const worker=`const prefix='semi-next:'+self.registration.scope+':',cache=prefix+'${hash.digest('hex').slice(0,16)}';
const fonts=${JSON.stringify(paths.filter(p=>/\.(otf|ttf|woff2?)$/i.test(p)))}.map(p=>new URL(p,self.registration.scope).href);
const assets=${JSON.stringify(paths.filter(p=>!/\.(otf|ttf|woff2?)$/i.test(p)))}.map(p=>new URL(p,self.registration.scope).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
const url=e.request.mode==='navigate' && [self.registration.scope,new URL('index.html',self.registration.scope).href].includes(e.request.url.split('?')[0])?new URL('index.html',self.registration.scope).href:e.request.url;
if(fonts.includes(url)){
  e.respondWith((async()=>{
    const c=await caches.open(cache),cached=await c.match(url);if(cached)return cached;
    const response=await fetch(e.request);
    if(response.ok)try{await c.put(url,response.clone())}catch{/* Storage quota is optional. */}
    return response;
  })());return;
}
if(assets.includes(url))e.respondWith(caches.open(cache).then(async c=>(await c.match(url))||fetch(e.request)));});`
await writeFile(new URL('sw.js',root),worker)

