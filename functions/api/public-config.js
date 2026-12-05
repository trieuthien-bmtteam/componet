import {json,defaultState} from "../_lib.js";
export async function onRequestGet(context){
  const row=await context.env.DB.prepare("SELECT state_json FROM app_state WHERE id=1").first();
  let state=defaultState();try{if(row?.state_json)state=JSON.parse(row.state_json);}catch(e){}
  return json({workspaceName:String(state.settings?.workspaceName||"THIÊN ENGINEERING HUB").slice(0,80)});
}
