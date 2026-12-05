const enc=new TextEncoder();
export const COOKIE_NAME="thien_session";
export function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, private","X-Content-Type-Options":"nosniff",...headers}});}
export function originGuard(request){const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"Yêu cầu không cùng nguồn."},403);const site=request.headers.get("Sec-Fetch-Site");if(site&&site!=="same-origin"&&site!=="none")return json({error:"Yêu cầu không hợp lệ."},403);return null;}
export function getCookie(header,name){for(const item of String(header||"").split(";")){const [k,...v]=item.trim().split("=");if(k===name)return v.join("=");}return "";}
export function cookie(token,maxAge){return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict${maxAge?`; Max-Age=${maxAge}`:""}`;}
export function clearCookie(){return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;}
export function b64url(bytes){let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");}
export async function sha256(value){const h=await crypto.subtle.digest("SHA-256",enc.encode(value));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("");}
function hexBytes(hex){return new Uint8Array(hex.match(/.{1,2}/g).map(x=>parseInt(x,16)));}
export async function passwordHash(password,saltHex){const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:hexBytes(saltHex),iterations:100000,hash:"SHA-256"},material,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("");}
export function safeEqual(a,b){a=String(a);b=String(b);let diff=a.length^b.length;const n=Math.max(a.length,b.length);for(let i=0;i<n;i++)diff|=(a.charCodeAt(i%Math.max(1,a.length))||0)^(b.charCodeAt(i%Math.max(1,b.length))||0);return diff===0;}
export function validUsername(s){return /^[A-Za-z0-9_.-]{3,32}$/.test(String(s||""));}
export function validPassword(s){return typeof s==="string"&&s.length>=10&&s.length<=128;}
export const MEMBER_PERMISSION_DEFAULTS={
  viewDashboard:true,viewComponents:true,viewStock:true,editComponents:true,deleteComponents:false,adjustStock:true,
  viewCategories:true,manageCategories:false,deleteCategories:false,
  viewLocations:true,manageLocations:false,deleteLocations:false,
  viewProjects:true,manageProjects:true,deleteProjects:false,manageBom:true,consumeBom:false,viewProjectBom:true,viewProjectFiles:true,viewProjectProgress:true,
  viewLibrary:true,uploadFiles:true,deleteFiles:false,
  viewCount:true,performCount:true,viewHistory:true,
  viewData:false,backupData:false,viewSettings:false,manageSettings:false
};
export function normalizePermissions(value){
  let parsed=value;
  if(typeof parsed==="string"){try{parsed=JSON.parse(parsed);}catch(e){parsed={};}}
  const out={};
  for(const [key,fallback] of Object.entries(MEMBER_PERMISSION_DEFAULTS))out[key]=typeof parsed?.[key]==="boolean"?parsed[key]:fallback;
  out.accountType=parsed?.accountType==="client"?"client":"member";
  if(out.editComponents||out.deleteComponents||out.adjustStock||out.viewStock)out.viewComponents=true;
  if(out.manageCategories||out.deleteCategories)out.viewCategories=true;
  if(out.manageLocations||out.deleteLocations)out.viewLocations=true;
  if(out.manageProjects||out.deleteProjects||out.manageBom||out.consumeBom)out.viewProjects=true;
  if(out.uploadFiles||out.deleteFiles)out.viewLibrary=true;
  if(out.performCount)out.viewCount=true;
  if(out.backupData)out.viewData=true;
  if(out.manageSettings)out.viewSettings=true;
  return out;
}
export async function loadUserPermissions(env,userId,role){
  if(role==="admin")return Object.fromEntries(Object.keys(MEMBER_PERMISSION_DEFAULTS).map(k=>[k,true]));
  const row=await env.DB.prepare("SELECT value FROM app_meta WHERE key=?").bind("user_permissions:"+userId).first();
  return normalizePermissions(row?.value||null);
}
export async function loadUserProjectAccess(env,userId,role){if(role==="admin")return [];const row=await env.DB.prepare("SELECT value FROM app_meta WHERE key=?").bind("user_projects:"+userId).first();try{return JSON.parse(row?.value||"[]").filter(x=>typeof x==="string");}catch(e){return [];}}
export function hasPermission(session,key){
  if(!session)return false;
  if(session.user?.role==="admin")return true;
  return session.user?.permissions?.[key]===true;
}

export async function createSession(env,user,request,remember=true,deviceName="Thiết bị"){
  const raw=new Uint8Array(32);crypto.getRandomValues(raw);const token=b64url(raw),tokenHash=await sha256(token),id=crypto.randomUUID();
  const days=remember?30:1,created=new Date(),expires=new Date(created.getTime()+days*86400000).toISOString();
  const ua=(request.headers.get("User-Agent")||"").slice(0,240);
  await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,device_name,user_agent,created_at,last_seen_at,expires_at,revoked_at) VALUES(?,?,?,?,?,?,?,?,NULL)").bind(id,user.id,tokenHash,String(deviceName||"Thiết bị").slice(0,80),ua,created.toISOString(),created.toISOString(),expires).run();
  await env.DB.prepare("UPDATE users SET last_login_at=? WHERE id=?").bind(created.toISOString(),user.id).run();
  return {token,cookie:cookie(token,remember?days*86400:null),sessionId:id,expiresAt:expires};
}
export async function getSession(context){
  const token=getCookie(context.request.headers.get("Cookie"),COOKIE_NAME);if(!token)return null;
  const tokenHash=await sha256(token),now=new Date().toISOString();
  const row=await context.env.DB.prepare("SELECT s.id AS session_id,s.user_id,s.expires_at,u.username,u.role,u.is_active FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? LIMIT 1").bind(tokenHash,now).first();
  if(!row||!row.is_active)return null;
  await context.env.DB.prepare("UPDATE sessions SET last_seen_at=? WHERE id=?").bind(now,row.session_id).run();
  const permissions=await loadUserPermissions(context.env,row.user_id,row.role);const projectIds=await loadUserProjectAccess(context.env,row.user_id,row.role);return {id:row.session_id,user:{id:row.user_id,username:row.username,role:row.role,permissions,projectIds},expiresAt:row.expires_at};
}
export async function requireUser(context){const s=await getSession(context);return s||null;}
export async function requireAdmin(context){const s=await getSession(context);return s&&s.user.role==="admin"?s:null;}
export function defaultState(){return {components:[],stock:[],categories:[],locations:[],projects:[],bom:[],adjustments:[],settings:{workspaceName:"THIÊN ENGINEERING HUB",lowStockDefault:3,publicBaseUrl:"",portfolioEnabled:false,portfolioHeadline:"Electronics · Embedded Systems · Engineering",portfolioIntro:"Không gian giới thiệu các dự án và sản phẩm kỹ thuật.",portfolioAbout:"",portfolioContactUrl:"",portfolioName:"",portfolioRole:"",portfolioLocation:"",portfolioAvatarUrl:"",portfolioHeroImageUrl:"",portfolioAboutTitle:"Định hướng kỹ thuật",portfolioSkills:"",portfolioHighlights:"",portfolioExperience:"",portfolioEducation:"",portfolioCertifications:"",portfolioEmail:"",portfolioGithubUrl:"",portfolioLinkedinUrl:"",portfolioResumeUrl:"",portfolioCtaTitle:"Cùng tạo ra sản phẩm tiếp theo.",portfolioCtaText:""}};}
export function validState(data){return data&&Array.isArray(data.components)&&Array.isArray(data.stock)&&Array.isArray(data.categories)&&Array.isArray(data.locations)&&Array.isArray(data.projects)&&Array.isArray(data.bom)&&Array.isArray(data.adjustments)&&data.settings&&typeof data.settings==="object";}
export async function loginRateLimit(env,request,username){const ip=request.headers.get("CF-Connecting-IP")||"unknown",key=await sha256(String(username).toLowerCase()+"|"+ip),now=Date.now(),row=await env.DB.prepare("SELECT attempts,window_started_at FROM login_attempts WHERE key=?").bind(key).first();if(row&&now-Number(row.window_started_at)<900000&&Number(row.attempts)>=8)return false;await env.DB.prepare("INSERT INTO login_attempts(key,attempts,window_started_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN ?-window_started_at>=900000 THEN 1 ELSE attempts+1 END,window_started_at=CASE WHEN ?-window_started_at>=900000 THEN excluded.window_started_at ELSE window_started_at END").bind(key,now,now,now).run();return true;}
export async function clearLoginRateLimit(env,request,username){const ip=request.headers.get("CF-Connecting-IP")||"unknown",key=await sha256(String(username).toLowerCase()+"|"+ip);await env.DB.prepare("DELETE FROM login_attempts WHERE key=?").bind(key).run();}
