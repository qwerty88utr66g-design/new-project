(() => {
  const stores = new Map();
  let dbVersion = 0;
  const names = () => ({ contains: n => stores.has(n), [Symbol.iterator]: function*(){ yield* stores.keys(); }, get length(){return stores.size;} });
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const db = {
    get objectStoreNames(){ return names(); },
    createObjectStore(name, opts={}) { if(!stores.has(name)) stores.set(name,{keyPath:opts.keyPath||'id', rows:new Map()}); return this.transaction(name,'readwrite').objectStore(name); },
    transaction(storeNames, mode='readonly') {
      const list = Array.isArray(storeNames) ? storeNames : [storeNames];
      const tx = { error:null, oncomplete:null, onerror:null, onabort:null, objectStore(name) {
        if(!list.includes(name) || !stores.has(name)) throw new Error('Object store not found: '+name);
        const store=stores.get(name);
        const issue=(fn)=>{const req={result:undefined,error:null,onsuccess:null,onerror:null};setTimeout(()=>{try{req.result=fn();if(req.onsuccess)req.onsuccess({target:req});if(tx.oncomplete)tx.oncomplete({target:tx});}catch(e){req.error=e;tx.error=e;if(req.onerror)req.onerror({target:req});if(tx.onerror)tx.onerror({target:tx});}},0);return req;};
        return {
          createIndex(){return {};},
          get(key){return issue(()=>clone(store.rows.get(key)));},
          put(value){return issue(()=>{const v=clone(value);const key=v[store.keyPath];store.rows.set(key,v);return key;});},
          getAll(){return issue(()=>[...store.rows.values()].map(clone));},
          delete(key){return issue(()=>{store.rows.delete(key);return undefined;})}
        };
      }};
      return tx;
    },
    close(){}, onversionchange:null
  };
  const factory={open(name,version){const req={result:null,error:null,onupgradeneeded:null,onsuccess:null,onerror:null,onblocked:null};setTimeout(()=>{req.result=db;if(version>dbVersion){dbVersion=version;if(req.onupgradeneeded)req.onupgradeneeded({target:req,oldVersion:dbVersion-1,newVersion:version});}if(req.onsuccess)req.onsuccess({target:req});},0);return req;},databases:async()=>[{name:'studyos-reliability',version:dbVersion}]};
  Object.defineProperty(window,'indexedDB',{configurable:true,value:factory});
  const data=new Map();
  data.set('studyos_core_app_v2', JSON.stringify({app:'StudyOS Core App',version:'0.6.0',savedAt:'2026-12-22T09:00:00.000Z',state:{schema:2,schemaVersion:2,records:{'legacy-stage6-probe':{date:'2026-12-23',status:'completed',quality:8,usefulness:9}},customTasks:[],errors:[],reviews:{},focusSessions:[],settings:{},taskMeta:{},pomodoro:{mode:'focus',durationSec:1500,remainingSec:1500,running:false,startedAt:null,elapsedBefore:0,taskId:'',updatedAt:null}}}));
  Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),clear:()=>data.clear(),key:i=>[...data.keys()][i]||null,get length(){return data.size;}}});
  window.__STUDYOS_TEST_TODAY__='2026-12-31';
  window.__S7_FAKE_DB_STORES=stores;
})();
