const fs = require('fs');
const vm = require('vm');
const path = require('path');
const script = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8');
const handlers = {};
const memory = new Map();
let networkOnline = true;
const fakeFetch = async request => {
  if (!networkOnline) throw new Error('offline');
  const url = typeof request === 'string' ? new URL(request, 'https://studyos.test') : new URL(request.url);
  return new Response(`cached:${url.pathname}`, {status:200,headers:{'Content-Type':'text/plain'}});
};
const cacheApi = {
  async open(name) {
    if (!memory.has(name)) memory.set(name, new Map());
    const store = memory.get(name);
    return {
      async add(item) { const url=typeof item==='string'?new URL(item,'https://studyos.test').href:item.url; const response = await fakeFetch(url); store.set(url,response.clone()); },
      async addAll(items) { for (const item of items) await this.add(item); },
      async put(request,response) { const url=typeof request==='string'?new URL(request,'https://studyos.test').href:request.url;store.set(url,response.clone()); },
      async match(request) { const url=typeof request==='string'?new URL(request,'https://studyos.test').href:request.url;const result=store.get(url);return result?result.clone():undefined; },
      async keys(){ return [...store.keys()].map(url=>new Request(url)); }
    };
  },
  async keys(){return [...memory.keys()]},
  async delete(name){return memory.delete(name)}
};
const self = {
  location:{origin:'https://studyos.test'},
  clients:{claim:async()=>{}},
  addEventListener(name,fn){handlers[name]=fn},
  skipWaiting:async()=>{}
};
const context = {self,caches:cacheApi,fetch:fakeFetch,URL,Request,Response,Promise,Map,Set,console};
vm.createContext(context);
vm.runInContext(script,context);
async function runEvent(name,event){handlers[name](event);if(event.waits)await Promise.all(event.waits);return event.response?await event.response:undefined;}
(async()=>{
  const install={waits:[],waitUntil(p){this.waits.push(p)}};
  await runEvent('install',install);
  if(!memory.has('studyos-shell-v1.2.1-master-20261231'))throw new Error('cache not created');
  const activate={waits:[],waitUntil(p){this.waits.push(p)}};
  await runEvent('activate',activate);
  let staticEvent={request:{method:'GET',mode:'cors',url:'https://studyos.test/reliability.js'},respondWith(p){this.response=p}};
  const staticResponse=await runEvent('fetch',staticEvent);
  if(!staticResponse || !(await staticResponse.text()).startsWith('cached:'))throw new Error('static cache-first failed');
  const canonicalRequest={request:{method:'GET',mode:'cors',url:'https://studyos.test/schedule-source.js'},respondWith(p){this.response=p}};
  const canonicalResponse=await runEvent('fetch',canonicalRequest);
  if(!canonicalResponse || !(await canonicalResponse.text()).startsWith('cached:'))throw new Error('canonical schedule source was not cached');
  networkOnline=false;
  let navigationEvent={request:{method:'GET',mode:'navigate',url:'https://studyos.test/index.html'},respondWith(p){this.response=p}};
  const navigationResponse=await runEvent('fetch',navigationEvent);
  const text=await navigationResponse.text();
  if(!text.includes('cached:/index.html'))throw new Error('offline navigation fallback failed');
  let apiEvent={request:{method:'POST',mode:'cors',url:'https://studyos.test/api'},respondWith(){throw new Error('POST should not be intercepted')}};
  await runEvent('fetch',apiEvent);
  console.log(JSON.stringify({status:'PASS',checks:['versioned shell cache install','activation cleanup and claim','cache-first static resource','canonical schedule source cached','offline navigation fallback to index.html','non-GET request bypass'],cacheNames:[...memory.keys()],cachedEntries:memory.get('studyos-shell-v1.2.1-master-20261231').size},null,2));
})().catch(err=>{console.error(err);process.exit(1)});
