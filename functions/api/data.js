import {json,originGuard,getSession,requireAdmin,hasPermission,validState,defaultState} from "../_lib.js";
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
function checkList(oldRows,newRows,createKey,editKey,deleteKey,label,session){
  const before=new Map((oldRows||[]).map(x=>[x.id,x])),after=new Map((newRows||[]).map(x=>[x.id,x]));
  for(const [id,oldItem] of before){
    if(!after.has(id)){if(!hasPermission(session,deleteKey))return "Bạn không có quyền xóa "+label+".";continue;}
    if(!same(oldItem,after.get(id))&&!hasPermission(session,editKey))return "Bạn không có quyền chỉnh sửa "+label+".";
  }
  for(const [id] of after)if(!before.has(id)&&!hasPermission(session,createKey))return "Bạn không có quyền thêm "+label+".";
  return "";
}
function appendOnly(oldRows,newRows,label){
  const oldMap=new Map((oldRows||[]).map(x=>[x.id,x]));
  const newMap=new Map((newRows||[]).map(x=>[x.id,x]));
  for(const [id,item] of oldMap){
    if(!newMap.has(id))return {error:"Nhật ký "+label+" không được phép xóa."};const nextItem=newMap.get(id);const before={...item},after={...nextItem};delete before.reversedBy;delete after.reversedBy;if(!same(before,after)||(item.reversedBy&&item.reversedBy!==nextItem.reversedBy)||(!item.reversedBy&&nextItem.reversedBy&&!newMap.has(nextItem.reversedBy)))return {error:"Nhật ký "+label+" không được phép chỉnh sửa."};
  }
  return {rows:[...(oldRows||[]),...(newRows||[]).filter(x=>!oldMap.has(x.id))]};
}
function filterReadableState(data,session){
  const out={...data},isClient=session.user?.permissions?.accountType==="client";
  if(!hasPermission(session,"viewComponents")){out.components=[];out.stock=[];}
  else if(!hasPermission(session,"viewStock"))out.stock=[];
  if(isClient&&hasPermission(session,"viewComponents")&&hasPermission(session,"viewProjectFiles")){
    out.components=(out.components||[]).map(c=>{const x={...c};for(const key of ["datasheet","footprint","symbol","model3d"])if(x[key+"Visibility"]!=="public")x[key]="";if(x.imageVisibility!=="public")x.images=[];return x;});
  }else if(isClient&&out.components){out.components=out.components.map(c=>({...c,datasheet:"",footprint:"",symbol:"",model3d:"",images:[]}));}
    if(!hasPermission(session,"viewCategories"))out.categories=[];
  if(!hasPermission(session,"viewLocations"))out.locations=[];
  if(!hasPermission(session,"viewProjects")){out.projects=[];out.bom=[];}
  else if(isClient){
    const allowed=new Set(session.user?.projectIds||[]);
    out.projects=(out.projects||[]).filter(p=>allowed.has(p.id)).map(p=>({...p,
      bomUrl:p.shareBom===true&&hasPermission(session,"viewProjectFiles")&&hasPermission(session,"viewProjectBom")?p.bomUrl:"",
      links:(p.links||[]).filter(x=>x.visibility==="public"&&hasPermission(session,"viewProjectFiles")),
      description:hasPermission(session,"viewProjectProgress")?p.description:"",
      status:hasPermission(session,"viewProjectProgress")?p.status:"",
      progress:hasPermission(session,"viewProjectProgress")?p.progress:0
    }));
    const ids=new Set(out.projects.map(p=>p.id));
    out.bom=hasPermission(session,"viewProjectBom")?(out.bom||[]).filter(x=>ids.has(x.projectId)):[];
    if(!hasPermission(session,"viewComponents")){out.components=[];out.stock=[];out.bom=[];}
    else if(!hasPermission(session,"viewStock"))out.stock=[];
  }
  if(!hasPermission(session,"viewHistory"))out.adjustments=[];
  if(!hasPermission(session,"viewSettings")){const savedName=String(data.settings?.workspaceName||"");out.settings={workspaceName:!savedName||/^THIEN COMPONENTS/i.test(savedName)?"THIÊN ENGINEERING HUB":savedName,lowStockDefault:3,publicBaseUrl:""};}
  return out;
}
function protectMemberUpdate(oldData,nextData,session){
  if(session.user.role==="admin")return {data:nextData};
  const next={...nextData};
  if(!hasPermission(session,"viewComponents")){next.components=oldData.components;next.stock=oldData.stock;}
  else{
    if(session.user?.role!=="admin"){
      const originalPublic=new Map((oldData.components||[]).map(x=>[x.id,x]));
      next.components=(next.components||[]).map(item=>{const old=originalPublic.get(item.id);return {...item,publicVisible:old?.publicVisible===true,publicDescription:old?.publicDescription||""};});
    }
    if(!hasPermission(session,"viewStock"))next.stock=oldData.stock;
    if(session.user?.permissions?.accountType==="client"&&!hasPermission(session,"uploadFiles")){
      const original=new Map((oldData.components||[]).map(x=>[x.id,x]));
      next.components=(next.components||[]).map(item=>{const old=original.get(item.id);if(!old)return item;const merged={...item};for(const key of ["datasheet","footprint","symbol","model3d","images","datasheetVisibility","footprintVisibility","symbolVisibility","model3dVisibility","imageVisibility"])merged[key]=old[key];return merged;});
    }
    const error=checkList(oldData.components,next.components,"editComponents","editComponents","deleteComponents","linh kiện",session);
    if(error)return {error};
    const before=new Map((oldData.components||[]).map(x=>[x.id,x]));
    for(const item of next.components||[]){
      const old=before.get(item.id);
      const keys=["datasheet","footprint","symbol","model3d"];
      if(!old){
        if(keys.some(k=>item[k])||(item.images||[]).length){if(!hasPermission(session,"uploadFiles"))return {error:"Bạn không có quyền thêm tài liệu đính kèm."};}
        continue;
      }
      for(const key of keys){
        if(same(old[key],item[key]))continue;
        if(old[key]&&!item[key]&&!hasPermission(session,"deleteFiles"))return {error:"Bạn không có quyền gỡ tài liệu khỏi linh kiện."};
        if(item[key]&&!hasPermission(session,"uploadFiles"))return {error:"Bạn không có quyền thêm hoặc thay tài liệu đính kèm."};
      }
      const oldImages=old.images||[],newImages=item.images||[];
      if(oldImages.some(x=>!newImages.includes(x))&&!hasPermission(session,"deleteFiles"))return {error:"Bạn không có quyền gỡ hình ảnh khỏi linh kiện."};
      if(newImages.some(x=>!oldImages.includes(x))&&!hasPermission(session,"uploadFiles"))return {error:"Bạn không có quyền tải hình ảnh lên."};
    }
    if(!same(oldData.stock,next.stock)&&!["adjustStock","performCount","consumeBom"].some(k=>hasPermission(session,k)))return {error:"Bạn không có quyền điều chỉnh số lượng tồn kho."};
  }
  if(!hasPermission(session,"viewCategories"))next.categories=oldData.categories;
  else{const e=checkList(oldData.categories,next.categories,"manageCategories","manageCategories","deleteCategories","danh mục",session);if(e)return {error:e};}
  if(!hasPermission(session,"viewLocations"))next.locations=oldData.locations;
  else{const e=checkList(oldData.locations,next.locations,"manageLocations","manageLocations","deleteLocations","vị trí lưu trữ",session);if(e)return {error:e};}
  if(session.user?.role!=="admin"){
    const originalProjects=new Map((oldData.projects||[]).map(x=>[x.id,x]));
    const publishKeys=["publicVisible","publicTitle","publicDescription","publicRole","publicCategory","publicChallenge","publicSolution","publicOutcome","coverUrl","publicYear","technologies","shareBomPublic"];
    next.projects=(next.projects||[]).map(item=>{const old=originalProjects.get(item.id),merged={...item};for(const key of publishKeys)merged[key]=old?old[key]:(key==="publicVisible"||key==="shareBomPublic"?false:key==="technologies"?[]:"");return merged;});
    const portfolioSettingsKeys=["portfolioHeadline","portfolioIntro","portfolioAbout","portfolioContactUrl","portfolioName","portfolioRole","portfolioLocation","portfolioAvatarUrl","portfolioHeroImageUrl","portfolioAboutTitle","portfolioSkills","portfolioHighlights","portfolioExperience","portfolioEducation","portfolioCertifications","portfolioEmail","portfolioGithubUrl","portfolioLinkedinUrl","portfolioResumeUrl","portfolioCtaTitle","portfolioCtaText"];
    next.settings={...(next.settings||{}),portfolioEnabled:oldData.settings?.portfolioEnabled===true};
    for(const key of portfolioSettingsKeys)next.settings[key]=oldData.settings?.[key]||"";
  }
  if(session.user?.permissions?.accountType==="client"){next.projects=oldData.projects;next.bom=oldData.bom;}
  else if(!hasPermission(session,"viewProjects")){next.projects=oldData.projects;next.bom=oldData.bom;}
  else{
    const e=checkList(oldData.projects,next.projects,"manageProjects","manageProjects","deleteProjects","dự án",session);if(e)return {error:e};
    if(!same(oldData.bom,next.bom)&&!hasPermission(session,"manageBom"))return {error:"Bạn không có quyền chỉnh sửa BOM."};
  }
  let log;if(!hasPermission(session,"viewHistory")){const oldIds=new Set((oldData.adjustments||[]).map(x=>x.id));log={rows:[...(oldData.adjustments||[]),...(next.adjustments||[]).filter(x=>!oldIds.has(x.id))]};}else log=appendOnly(oldData.adjustments,next.adjustments,"điều chỉnh");
  if(log.error)return {error:log.error};
  const oldLogs=oldData.adjustments||[],newRows=log.rows.filter(x=>!oldLogs.some(o=>o.id===x.id));
  const stockChanged=!same(oldData.stock,next.stock);
  if(newRows.length&&![ "adjustStock","performCount","consumeBom"].some(k=>hasPermission(session,k)))return {error:"Bạn không có quyền ghi lịch sử điều chỉnh."};
  if(stockChanged&&!newRows.length)return {error:"Mọi thay đổi tồn kho phải có bản ghi lịch sử điều chỉnh."};
  if(!stockChanged&&newRows.length)return {error:"Không thể thêm lịch sử điều chỉnh nếu không có thay đổi tồn kho."};
  if(stockChanged&&!hasPermission(session,"adjustStock")){
    const countOnly=hasPermission(session,"performCount")&&newRows.every(x=>x.reason==="Kiểm kê thực tế"||x.note==="Cập nhật từ phiếu kiểm kê hàng loạt");
    const bomOnly=hasPermission(session,"consumeBom")&&newRows.every(x=>x.reason==="Sử dụng cho dự án"&&!!x.projectId);
    if(!countOnly&&!bomOnly)return {error:"Quyền hiện tại chỉ cho phép điều chỉnh thông qua kiểm kê hoặc sử dụng BOM."};
  }
  next.adjustments=log.rows;
  if(!hasPermission(session,"viewSettings"))next.settings=oldData.settings;
  else if(!same(oldData.settings,next.settings)&&!hasPermission(session,"manageSettings"))return {error:"Bạn không có quyền thay đổi cài đặt."};
  return {data:next};
}
export async function onRequestGet(context){
  const session=await getSession(context);if(!session)return json({error:"Cần đăng nhập."},401);
  const row=await context.env.DB.prepare("SELECT state_json,version,updated_at FROM app_state WHERE id=1").first();
  let data=defaultState();try{if(row?.state_json)data=JSON.parse(row.state_json);}catch(e){}
  return json({data:filterReadableState(data,session),version:Number(row?.version||1),updatedAt:row?.updated_at||null});
}
export async function onRequestPut(context){
  const {request,env}=context;const blocked=originGuard(request);if(blocked)return blocked;
  const session=await getSession(context);if(!session)return json({error:"Cần đăng nhập."},401);
  let body;try{body=await request.json();}catch(e){return json({error:"Dữ liệu không hợp lệ."},400);}
  if(!validState(body.data))return json({error:"Cấu trúc dữ liệu kho không hợp lệ."},400);
  const rawInput=JSON.stringify(body.data);if(rawInput.length>1500000)return json({error:"Dữ liệu JSON vượt giới hạn 1,5 MB. Hãy đưa file PDF/hình ảnh vào kho tài liệu riêng."},413);
  const expected=Number(body.version);if(!Number.isInteger(expected)||expected<1)return json({error:"Thiếu phiên bản dữ liệu. Hãy tải lại trang."},400);
  const current=await env.DB.prepare("SELECT state_json,version FROM app_state WHERE id=1").first();
  let oldData=defaultState();try{if(current?.state_json)oldData=JSON.parse(current.state_json);}catch(e){}
  const guarded=protectMemberUpdate(oldData,body.data,session);if(guarded.error)return json({error:guarded.error},403);
  const raw=JSON.stringify(guarded.data);
  const updated=new Date().toISOString();
  const result=await env.DB.prepare("UPDATE app_state SET state_json=?,version=version+1,updated_at=? WHERE id=1 AND version=?").bind(raw,updated,expected).run();
  if(Number(result.meta?.changes||0)!==1){const latest=await env.DB.prepare("SELECT version FROM app_state WHERE id=1").first();return json({error:"Dữ liệu vừa được cập nhật trên một thiết bị khác. Đã chặn ghi đè để tránh mất dữ liệu.",code:"CONFLICT",version:Number(latest?.version||1)},409);}
  return json({ok:true,version:expected+1,updatedAt:updated});
}
export async function onRequestPost(context){
  const {request,env}=context;const blocked=originGuard(request);if(blocked)return blocked;
  const session=await requireAdmin(context);if(!session)return json({error:"Chỉ quản trị viên được nhập hoặc khôi phục toàn bộ dữ liệu."},403);
  let body;try{body=await request.json();}catch(e){return json({error:"Dữ liệu không hợp lệ."},400);}
  if(!validState(body.data))return json({error:"Cấu trúc dữ liệu backup không hợp lệ."},400);
  const raw=JSON.stringify(body.data);if(raw.length>1500000)return json({error:"Backup vượt giới hạn 1,5 MB."},413);
  const updated=new Date().toISOString();
  await context.env.DB.prepare("UPDATE app_state SET state_json=?,version=version+1,updated_at=? WHERE id=1").bind(raw,updated).run();
  return json({ok:true,updatedAt:updated});
}
