import {json,defaultState} from "../_lib.js";
export async function onRequestGet(context){
  const row=await context.env.DB.prepare("SELECT state_json FROM app_state WHERE id=1").first();
  let state=defaultState();try{if(row?.state_json)state=JSON.parse(row.state_json);}catch(e){}
  const savedName=String(state.settings?.workspaceName||"");const workspaceName=!savedName||/^THIEN COMPONENTS/i.test(savedName)?"THIÊN ENGINEERING HUB":savedName;return json({workspaceName:workspaceName.slice(0,80)});
}
