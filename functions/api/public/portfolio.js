import {json,defaultState} from "../../_lib.js";

function safeHttps(value){
  try{
    const u=new URL(String(value||""));
    if(u.protocol!=="https:"||u.username||u.password)return "";
    return u.href;
  }catch(e){return "";}
}
function shortText(value,max=500){
  return String(value||"").trim().slice(0,max);
}
export async function onRequestGet(context){
  const row=await context.env.DB.prepare("SELECT state_json FROM app_state WHERE id=1").first();
  let state=defaultState();
  try{if(row?.state_json)state=JSON.parse(row.state_json);}catch(e){}
  const settings=state.settings||{};
  const enabled=settings.portfolioEnabled===true;
  const projects=enabled?(state.projects||[]).filter(p=>p.publicVisible===true).map(p=>({
    id:shortText(p.id,100),
    title:shortText(p.publicTitle||p.name,120),
    description:shortText(p.publicDescription,1200),
    coverUrl:safeHttps(p.coverUrl),
    technologies:Array.isArray(p.technologies)?p.technologies.map(x=>shortText(x,40)).filter(Boolean).slice(0,12):[],
    year:shortText(p.publicYear,12),
    links:(p.links||[]).filter(x=>x.visibility==="public"&&safeHttps(x.url)).map(x=>({
      label:shortText(x.label||"Tài liệu",80),
      type:shortText(x.type||"Tài liệu",40),
      url:safeHttps(x.url)
    })).slice(0,20),
    bomUrl:p.shareBomPublic===true?safeHttps(p.bomUrl):""
  })).slice(0,100):[];
  const categoryMap=new Map((state.categories||[]).map(c=>[c.id,c.name]));
  const components=enabled?(state.components||[]).filter(c=>c.publicVisible===true&&!c.archived).map(c=>{
    const links=[];
    for(const [key,label] of [["datasheet","Datasheet"],["footprint","Footprint / PCB"],["symbol","Schematic Symbol"],["model3d","3D Model"]]){
      if(c[key+"Visibility"]==="public"){const url=safeHttps(c[key]);if(url)links.push({label,url});}
    }
    if(c.imageVisibility==="public")for(const urlValue of (c.images||[]).slice(0,8)){const url=safeHttps(urlValue);if(url)links.push({label:"Hình ảnh",url});}
    return {
      id:shortText(c.id,100),
      title:shortText(c.name,120),
      category:shortText(categoryMap.get(c.categoryId)||"Linh kiện",80),
      value:shortText(c.value,100),
      package:shortText(c.package,80),
      manufacturer:shortText(c.manufacturer,100),
      mpn:shortText(c.mpn,100),
      description:shortText(c.publicDescription,800),
      links:links.slice(0,12)
    };
  }).slice(0,200):[];
  const contactUrl=safeHttps(settings.portfolioContactUrl);
  return json({
    enabled,
    brandName:shortText(settings.workspaceName||"THIÊN ENGINEERING HUB",80),
    headline:shortText(settings.portfolioHeadline||"Electronics · Embedded Systems · Engineering",160),
    intro:shortText(settings.portfolioIntro||"Không gian giới thiệu các dự án và sản phẩm kỹ thuật.",500),
    about:enabled?shortText(settings.portfolioAbout,1600):"",
    contactUrl:enabled?contactUrl:"",
    projects,
    components
  });
}
