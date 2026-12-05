(() => {
  const FILES = ["inventory.json","stock.json","categories.json","locations.json","projects.json","bom.json","adjustments.json","settings.json"];
  let mode = "locked";
  let version = 0;
  let db = null;
  const clone = x => JSON.parse(JSON.stringify(x));
  const fallback = {
    "inventory.json":{schemaVersion:2,components:[]},
    "stock.json":{schemaVersion:2,stock:[]},
    "categories.json":{schemaVersion:2,categories:[]},
    "locations.json":{schemaVersion:2,locations:[]},
    "projects.json":{schemaVersion:2,projects:[]},
    "bom.json":{schemaVersion:2,items:[]},
    "adjustments.json":{schemaVersion:2,adjustments:[]},
    "settings.json":{schemaVersion:2,workspaceName:"THIEN COMPONENTS",lowStockDefault:3,publicBaseUrl:""}
  };
  function normalize(b) {
    return {
      components:b["inventory.json"]?.components || b.components || [],
      stock:b["stock.json"]?.stock || b.stock || [],
      categories:b["categories.json"]?.categories || b.categories || [],
      locations:b["locations.json"]?.locations || b.locations || [],
      projects:b["projects.json"]?.projects || b.projects || [],
      bom:b["bom.json"]?.items || b.bom || [],
      adjustments:b["adjustments.json"]?.adjustments || b.adjustments || [],
      settings:b["settings.json"] || b.settings || fallback["settings.json"]
    };
  }
  function denormalize(data) {
    const stamp=new Date().toISOString();
    return {
      "inventory.json":{schemaVersion:2,updatedAt:stamp,components:data.components||[]},
      "stock.json":{schemaVersion:2,updatedAt:stamp,stock:data.stock||[]},
      "categories.json":{schemaVersion:2,categories:data.categories||[]},
      "locations.json":{schemaVersion:2,locations:data.locations||[]},
      "projects.json":{schemaVersion:2,projects:data.projects||[]},
      "bom.json":{schemaVersion:2,items:data.bom||[]},
      "adjustments.json":{schemaVersion:2,adjustments:data.adjustments||[]},
      "settings.json":{...(data.settings||{}),schemaVersion:2,updatedAt:stamp}
    };
  }
  async function api(url,options={}) {
    const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options,headers:{...(options.headers||{})}});
    let payload={};
    try{payload=await response.json();}catch(e){}
    if(!response.ok){const err=new Error(payload.error||payload.message||`Lỗi máy chủ (${response.status})`);err.status=response.status;err.code=payload.code||payload.errorCode||"API_ERROR";err.payload=payload;throw err;}
    return payload;
  }
  async function load() {
    const result=await api("/api/data");
    db=normalize(result.data||{});version=Number(result.version||1);mode="cloud";
    return {data:db,mode,version};
  }
  async function init(){return await load();}
  async function save(data){
    if(mode!=="cloud"||!window.ThienAuth?.user)throw new Error("Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại.");
    const result=await api("/api/data",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({data,version})});
    version=Number(result.version||version+1);db=clone(data);return true;
  }
  async function refresh(){return await load();}
  async function saveAttachment(file,folder){
    if(mode!=="cloud"||!window.ThienAuth?.user)throw new Error("Cần đăng nhập để tải tài liệu lên.");
    const form=new FormData();form.append("file",file);form.append("folder",folder||"documents/misc");
    const result=await api("/api/files",{method:"POST",body:form});
    return "r2:"+result.key;
  }
  async function deleteAttachment(path){
    if(!String(path||"").startsWith("r2:"))return false;
    const key=String(path).slice(3);
    await api("/api/files?key="+encodeURIComponent(key),{method:"DELETE"});
    return true;
  }
  function fileUrl(path){
    if(!path)return "";
    if(String(path).startsWith("r2:"))return "/api/files?key="+encodeURIComponent(String(path).slice(3));
    return String(path);
  }
  async function exportBackup(data){
    const backup={format:"thien-components-v2",exportedAt:new Date().toISOString(),files:denormalize(data)};
    const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="thien-components-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
  }
  async function importBackup(file){
    const parsed=JSON.parse(await file.text());let data;
    if(parsed.format==="thien-components-v2"&&parsed.files)data=normalize(parsed.files);
    else if(Array.isArray(parsed.components)&&Array.isArray(parsed.categories)){
      const locations=Array.isArray(parsed.locations)?parsed.locations:[];
      const components=parsed.components.map(c=>({...c,specs:c.specs||{},images:c.images||[],alternatives:c.alternatives||[],favorite:!!c.favorite,archived:!!c.archived}));
      const stock=components.map(c=>({id:"stk-migrated-"+c.id,componentId:c.id,locationId:c.locationId||locations[0]?.id||"",quantity:Number(c.quantity||0)})).filter(x=>x.locationId);
      const adjustments=(parsed.adjustments||[]).map(a=>({...a,type:a.type||(Number(a.change)>0?"increase":Number(a.change)<0?"decrease":"set"),locationId:a.locationId||components.find(c=>c.id===a.componentId)?.locationId||locations[0]?.id||"",createdAt:a.createdAt||new Date().toISOString()}));
      data={components,stock,categories:parsed.categories.map(c=>({...c,specFields:c.specFields||[]})),locations,projects:parsed.projects||[],bom:parsed.bom||[],adjustments,settings:{workspaceName:parsed.settings?.workspaceName||"THIEN COMPONENTS",lowStockDefault:parsed.settings?.lowStockDefault??3,publicBaseUrl:"",schemaVersion:2}};
    }else throw new Error("File backup không đúng định dạng V1 hoặc V2.");
    await api("/api/data/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({data})});
    const result=await load();return result.data;
  }
  async function migrateLegacyFiles(data){
    if(!window.showDirectoryPicker||!window.isSecureContext)throw new Error("Cần Chrome/Edge và website HTTPS để chọn thư mục repository cũ.");
    const root=await window.showDirectoryPicker({id:"thien-legacy-repository",mode:"read"});
    const copy=clone(data),seen=new Map();let migrated=0,missing=[];
    const refs=[];
    for(const c of copy.components||[]){
      for(const key of ["datasheet","footprint","symbol","model3d"]){if(c[key])refs.push({c,key,path:c[key]});}
      (c.images||[]).forEach((path,i)=>refs.push({c,key:"images",index:i,path}));
    }
    for(const ref of refs){
      const raw=String(ref.path||"");
      if(!raw.startsWith("documents/")||raw.startsWith("r2:"))continue;
      if(seen.has(raw)){if(ref.key==="images")ref.c.images[ref.index]=seen.get(raw);else ref.c[ref.key]=seen.get(raw);continue;}
      try{
        const parts=raw.split("/").filter(Boolean);let dir=root;
        for(const part of parts.slice(0,-1))dir=await dir.getDirectoryHandle(part);
        const fh=await dir.getFileHandle(parts[parts.length-1]);const file=await fh.getFile();
        const newRef=await saveAttachment(file,parts.slice(0,-1).join("/"));seen.set(raw,newRef);
        if(ref.key==="images")ref.c.images[ref.index]=newRef;else ref.c[ref.key]=newRef;
        migrated++;
      }catch(e){missing.push(raw);}
    }
    return {data:copy,migrated,missing};
  }
  function getCapabilities(){return {secureContext:!!window.isSecureContext,directoryPicker:typeof window.showDirectoryPicker==="function",isBrave:/Brave/i.test(navigator.userAgent)||!!navigator.brave,cloud:true};}
  function isWritable(){return mode==="cloud"&&!!window.ThienAuth?.user;}
  window.ThienStore={init,save,refresh,saveAttachment,deleteAttachment,fileUrl,exportBackup,importBackup,migrateLegacyFiles,getCapabilities,getMode:()=>mode,isWritable,denormalize};
})();