import {json} from "../../_lib.js";
export async function onRequestGet({env}){const row=await env.DB.prepare("SELECT COUNT(*) AS count FROM users").first();return json({setupRequired:Number(row?.count||0)===0});}
