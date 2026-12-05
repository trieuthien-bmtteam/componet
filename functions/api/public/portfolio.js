import {json,defaultState,requireAdmin} from "../../_lib.js";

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
function parseList(value,limit=20,maxLength=120){
  return String(value||"").split(/[\r\n,]+/).map(x=>shortText(x,maxLength)).filter(Boolean).slice(0,limit);
}
function parseEntries(value){
  return String(value||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,16).map(line=>{
    const parts=line.split("|").map(x=>x.trim());
    return {title:shortText(parts[0],140),organization:shortText(parts[1],140),period:shortText(parts[2],80),description:shortText(parts.slice(3).join(" | "),700)};
  }).filter(x=>x.title||x.organization||x.description);
}
function safeEmail(value){
  const email=String(value||"").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email.slice(0,160):"";
}
export async function onRequestGet(context){
  const row=await context.env.DB.prepare("SELECT state_json FROM app_state WHERE id=1").first();
  let state=defaultState();
  try{if(row?.state_json)state=JSON.parse(row.state_json);}catch(e){}
  const settings=state.settings||{};
  const preview=new URL(context.request.url).searchParams.get("preview")==="1";
  if(preview&&!await requireAdmin(context))return json({error:"Chỉ quản trị viên mới được xem bản nháp Portfolio."},403);
  const enabled=preview||settings.portfolioEnabled===true;
  const projects=enabled?(state.projects||[]).filter(p=>p.publicVisible===true).map(p=>({
    id:shortText(p.id,100),
    title:shortText(p.publicTitle||p.name,120),
    description:shortText(p.publicDescription,1200),
    role:shortText(p.publicRole,140),
    category:shortText(p.publicCategory,100),
    challenge:shortText(p.publicChallenge,1000),
    solution:shortText(p.publicSolution,1400),
    outcome:shortText(p.publicOutcome,1000),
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
  const profile=enabled?{
    displayName:shortText(settings.portfolioName,100),
    role:shortText(settings.portfolioRole,140),
    location:shortText(settings.portfolioLocation,120),
    avatarUrl:safeHttps(settings.portfolioAvatarUrl),
    heroImageUrl:safeHttps(settings.portfolioHeroImageUrl),
    aboutTitle:shortText(settings.portfolioAboutTitle||"Định hướng kỹ thuật",140),
    skills:parseList(settings.portfolioSkills,24,80),
    highlights:parseList(settings.portfolioHighlights,16,260),
    experience:parseEntries(settings.portfolioExperience),
    education:parseEntries(settings.portfolioEducation),
    certifications:parseList(settings.portfolioCertifications,20,200),
    email:safeEmail(settings.portfolioEmail),
    githubUrl:safeHttps(settings.portfolioGithubUrl),
    linkedinUrl:safeHttps(settings.portfolioLinkedinUrl),
    resumeUrl:safeHttps(settings.portfolioResumeUrl),
    ctaTitle:shortText(settings.portfolioCtaTitle,160),
    ctaText:shortText(settings.portfolioCtaText,600)
  }:{};
  return json({
    enabled,
    preview,
    brandName:shortText(settings.workspaceName||"THIÊN ENGINEERING HUB",80),
    headline:shortText(settings.portfolioHeadline||"Electronics · Embedded Systems · Engineering",160),
    intro:shortText(settings.portfolioIntro||"Không gian giới thiệu các dự án và sản phẩm kỹ thuật.",500),
    about:enabled?shortText(settings.portfolioAbout,1600):"",
    contactUrl:enabled?contactUrl:"",
    profile,
    projects,
    components
  });
}
