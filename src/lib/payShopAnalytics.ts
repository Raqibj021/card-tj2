import { supabase,adminSupabase } from "./supabase";
import { payRepository,type PublicPayRegister } from "./payRepository";

export type ShopStatsDay={day:string;visits:number;intents:number;confirmed:number|null};
export type ShopStats={today:string;days:ShopStatsDay[];banks:{bank:string;n:number}[]};

export async function openPayShop(slug:string,visit:string|null):Promise<PublicPayRegister|null>{
 if(visit&&supabase){
  try{
   const {data,error}=await supabase.rpc("pay_public_register_visit",{p_slug:slug,p_visit:visit});
   if(!error)return data as PublicPayRegister|null;
  }catch{/* payment must work even when analytics is unavailable */}
 }
 return payRepository.publicRegister(slug);
}

/** A keepalive request survives leaving for an external banking app. It never blocks payment. */
export function trackShopBank(slug:string,visit:string|null,bank:string){
 if(!visit)return;
 const url=import.meta.env.VITE_SUPABASE_URL;
 const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY??import.meta.env.VITE_SUPABASE_ANON_KEY;
 const body={p_slug:slug,p_visit:visit,p_bank:bank};
 if(url&&key){
  try{
   void fetch(url.replace(/\/$/,"")+"/rest/v1/rpc/pay_track_shop_bank",{method:"POST",keepalive:true,headers:{"Content-Type":"application/json",apikey:key,...(key.startsWith("eyJ")?{Authorization:`Bearer ${key}`}:{})},body:JSON.stringify(body)}).catch(()=>{});
   return;
  }catch{/* fall back */}
 }
 try{void supabase?.rpc("pay_track_shop_bank",body).then(()=>{},()=>{});}catch{/* never interrupt payment */}
}
export async function getShopStats(merchant:string,days:number,admin=false):Promise<ShopStats>{
 const result=await (admin?adminSupabase:supabase)?.rpc("pay_shop_stats",{p_merchant:merchant,p_days:days});
 if(!result||result.error)throw result?.error??new Error("Unavailable");
 return result.data as ShopStats;
}
export async function saveShopConfirmedCount(merchant:string,day:string,count:number|null){
 const result=await supabase?.rpc("pay_shop_confirmed_count",{p_merchant:merchant,p_day:day,p_count:count});
 if(!result||result.error)throw result?.error??new Error("Unavailable");
}
