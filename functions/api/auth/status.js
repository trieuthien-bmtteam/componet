import {json} from "../../_lib.js";
export async function onRequestGet({env}){
  const row=await env.DB.prepare("SELECT COUNT(*) AS count FROM users").first();
  let workspaceName="THIÊN ENGINEERING HUB";
  try{
    const state=await env.DB.prepare("SELECT state_json FROM app_state WHERE id=1").first();
    const settings=JSON.parse(state?.state_json||"{}").settings||{};
    if(typeof settings.workspaceName==="string"&&settings.workspaceName.trim())workspaceName=settings.workspaceName.trim();
    if(workspaceName.toUpperCase()==="THIEN COMPONENTS")workspaceName="THIÊN ENGINEERING HUB";
  }catch(e){}
  return json({setupRequired:Number(row?.count||0)===0,workspaceName});
}
