import { supabase,adminSupabase } from "./supabase";
const KEY="vizora.pay.session",SOURCE="vizora.pay.source";
let fallback="";
export function paySessionId(){try{let id=sessionStorage.getItem(KEY);if(!id){id=crypto.randomUUID();sessionStorage.setItem(KEY,id);}return id;}catch{return fallback||(fallback=crypto.randomUUID());}}
export function restorePaySession(id:string){fallback=id;try{sessionStorage.setItem(KEY,id);}catch{/* private mode */}}
export function clearPaySession(){fallback="";try{sessionStorage.removeItem(KEY);sessionStorage.removeItem(SOURCE);}catch{/* private mode */}}
function source(){try{const param=new URLSearchParams(location.search).get("utm_source");if(param&&/^[a-z0-9_.-]{1,40}$/i.test(param))sessionStorage.setItem(SOURCE,param);return sessionStorage.getItem(SOURCE)||"direct";}catch{return "direct";}}
export async function trackPayStep(step:string,order?:string,id=paySessionId()){try{await supabase?.rpc("track_pay_step",{p_session:id,p_step:step,p_source:source(),p_order:order??null});}catch{/* analytics never block checkout */}}
export async function getPayDraft<T>(){const result=await supabase?.rpc("get_pay_draft");if(result?.error)throw result.error;return result?.data as {id:string;payload:T;consent:boolean}|null;}
export async function savePayDraft(id:string,payload:unknown,consent:boolean,language:string){const result=await supabase?.rpc("save_pay_draft",{p_id:id,p_payload:payload,p_consent:consent,p_language:language});if(result?.error)throw result.error;}
export async function completePayDraft(id:string,order:string,consent:boolean,language:string){const result=await supabase?.rpc("complete_pay_draft",{p_id:id,p_order:order,p_consent:consent,p_language:language});if(result?.error)throw result.error;}
export async function stopPayReminders(){const result=await supabase?.rpc("stop_pay_reminders");if(result?.error||!result)throw result?.error??new Error("Unavailable");}
export type PayLead={id:string;owner_id:string;business:string;order_id:string|null;updated_at:string;consent:boolean;reminders_sent:number};
export async function adminPayFunnel(days:number){const result=await adminSupabase?.rpc("get_pay_funnel",{p_days:days});if(!result||result.error)throw result?.error??new Error("Unavailable");return result.data as {counts:Record<string,number>;sources:{source:string;n:number}[]};}
export async function adminPayLeads(){const result=await adminSupabase?.rpc("get_pay_draft_leads");if(!result||result.error)throw result?.error??new Error("Unavailable");return result.data as PayLead[];}
