import {json,getSession} from "../../_lib.js";
export async function onRequestGet(context){const s=await getSession(context);if(!s)return json({authenticated:false},401);return json({authenticated:true,user:s.user,expiresAt:s.expiresAt});}
