import { preparePayReceipt, uploadPayReceipt } from "./payReceiptUpload";
import { supabase, adminSupabase } from "./supabase";
import { dcNextPaymentUrl, normalizeRecipient, recipientReady, type PayTariff } from "./vizoraPay";

export const PAY_BANKS: ReadonlyArray<{code:string;name:string;logo?:string;verified:boolean}> = [
 {code:"dc",name:"DC Next",logo:"/banks/dc-bank.svg",verified:true},
 {code:"alif",name:"Alif Bank",logo:"/banks/alif.svg",verified:true},
 {code:"humo",name:"Humo",verified:false},{code:"eskhata",name:"Эсхата",verified:false},
 {code:"amonat",name:"Амонатбанк",verified:false},{code:"orien",name:"Ориёнбанк",verified:false},
 {code:"spitamen",name:"Спитамен",logo:"https://www.spitamenbank.tj/local/templates/sb-main-template/files/brand/logos/horizontal/svg/logo-horizontal-tj.svg",verified:false},{code:"arvand",name:"Арванд",verified:false},
 {code:"ibt",name:"IBT",verified:false},{code:"ssb",name:"Саноатсодиротбонк",verified:false},
 {code:"tawhid",name:"Тавхидбанк",verified:false},{code:"commerce",name:"Коммерцбанк",verified:false},
 {code:"icb",name:"ICB",verified:false},{code:"development",name:"Банк развития",verified:false},
 {code:"active",name:"Актив Банк",verified:false},{code:"tejarat",name:"Тиджорат",verified:false},
 {code:"freedom",name:"Freedom Bank",verified:false},{code:"vasl",name:"Васл",verified:false}
];
export type PayBankCode = string;
export type BankSetting = {code:string;enabled:boolean;updated_at:string};
export type PayOwnerProfile = {id:string;full_name:string|null;email:string|null;phone:string|null};
export async function getPayBankSettings():Promise<BankSetting[]>{
 const {data,error}=await client().from("pay_bank_settings").select("code,enabled,updated_at");
 if(error)throw error;return (data??[]) as BankSetting[];
}
async function getTariff(admin=false):Promise<PayTariff>{const {data,error}=await client(admin).from("pay_tariff").select("first_bank,second_bank,next_bank").single();if(error)throw error;return data as PayTariff;}
export type Merchant = {id:string;owner_id:string;name:string;description:string;status:string;review_note:string};
export type Branch = {id:string;merchant_id:string;name:string;address:string};
export type Register = {id:string;merchant_id:string;branch_id:string|null;slug:string;label:string;status:string;enable_payment:boolean;enable_card:boolean;enable_reviews:boolean;card_url:string;reviews_url:string};
export type Wallet = {id:string;register_id:string;bank_code:string;recipient:string;sort_order:number};
export type PayOrder = {id:string;owner_id:string;merchant_id:string|null;kind:string;addon_recipient?:string|null;addon_url?:string|null;addon_wallet_id?:string|null;addon_previous_recipient?:string|null;quantity:number;bank_codes:string[];design_option:string;notes:string;status:string;price_tjs:number|null;admin_note:string;created_at:string;items:PayOrderItem[];register_id:string|null;dc_qr_path:string|null;design_path?:string|null;receipt_path:string|null;payer_name:string|null;receipt_submitted_at:string|null;delivered_at:string|null;payment_status:"legacy"|"awaiting"|"review"|"paid"|"rejected"};
export type PayKind="stand"|"sticker"|"card"|"custom";
export const isPayAddon=(kind:string)=>["bank","bank_edit","service_card","service_reviews"].includes(kind);
export const PAY_ADDON_PRICE=30;
export type PayOrderItem={kind:PayKind;quantity:number};
/** Orders made before several types were possible carry only kind + quantity. */
export const orderItems=(o:PayOrder):PayOrderItem[]=>o.items?.length?o.items:[{kind:o.kind as PayKind,quantity:o.quantity}];
export const registerUrl=(slug:string)=>`https://vizora.tj/pay/m/${slug}`;
export type PayEvent = {id:string;order_id:string|null;merchant_id:string|null;action:string;detail:Record<string,unknown>;created_at:string};
export type PublicPayRegister = {id:string;label:string;business:string;branch:string;logo?:string;payment:boolean;card:string;reviews:string;wallets:{bank:string;recipient:string}[]};
type PayTable = "pay_merchants"|"pay_branches"|"pay_registers"|"pay_wallets"|"pay_orders"|"pay_prices"|"pay_events";
function client(admin=false){const db=admin?adminSupabase:supabase;if(!db)throw new Error("Соединение с базой данных не настроено");return db;}
async function select<T>(table:PayTable,admin=false):Promise<T[]>{
 const {data,error}=await client(admin).from(table).select("*").order("created_at",{ascending:false});
 if(error)throw error;return (data??[]) as T[];
}
async function mutate<T>(table:PayTable,method:"insert"|"update"|"delete",value:Record<string,unknown>,id?:string):Promise<T|null>{
 const q=client().from(table);
 const result=method==="insert"?await q.insert(value).select("*").single():
 method==="update"?await q.update(value).eq("id",id!).select("*").single():
 await q.delete().eq("id",id!);
 if(result.error)throw result.error;return (result.data??null) as T|null;
}
export const payRepository={
 bankSettings:getPayBankSettings,
 tariff:()=>getTariff(),
 merchants:()=>select<Merchant>("pay_merchants"),
 branches:()=>select<Branch>("pay_branches"),
 registers:()=>select<Register>("pay_registers"),
 wallets:()=>select<Wallet>("pay_wallets"),
 orders:()=>select<PayOrder>("pay_orders"),
 events:()=>select<PayEvent>("pay_events"),
 prices:async()=>{const {data,error}=await client().from("pay_prices").select("kind,price_tjs");if(error)throw error;return data as {kind:string;price_tjs:number|null}[];},
 deleteUnusedMerchant:async(id:string)=>{const {error}=await client().rpc("pay_delete_unused_merchant",{p_id:id});if(error)throw new Error(error.message);},
 createMerchant:(name:string,description="")=>mutate<Merchant>("pay_merchants","insert",{name,description}),
 updateMerchant:(id:string,name:string,description:string)=>mutate<Merchant>("pay_merchants","update",{name,description},id),
 createBranch:(merchant_id:string,name:string,address:string)=>mutate<Branch>("pay_branches","insert",{merchant_id,name,address}),
 updateBranch:(id:string,name:string,address:string)=>mutate<Branch>("pay_branches","update",{name,address},id),
 deleteBranch:(id:string)=>mutate<Branch>("pay_branches","delete",{},id),
 createRegister:(merchant_id:string,branch_id:string|null,label:string)=>{
  const bytes=new Uint8Array(12);crypto.getRandomValues(bytes);
  const slug=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  return mutate<Register>("pay_registers","insert",{merchant_id,branch_id,label,slug});
 },
 updateRegister:(id:string,changes:Partial<Register>)=>mutate<Register>("pay_registers","update",changes as Record<string,unknown>,id),
 deleteRegister:(id:string)=>mutate<Register>("pay_registers","delete",{},id),
 saveWallet:async(register_id:string,bank_code:string,recipient:string,sort_order:number,id?:string)=>{
  recipient=normalizeRecipient(bank_code,recipient);
  if(!recipientReady(bank_code,recipient))throw new Error(bank_code==="dc"?"DC Next: нужно ровно 16 цифр":bank_code==="alif"?"Alif: нужен номер телефона из 9 цифр":"Проверьте номер получателя");
  return id?mutate<Wallet>("pay_wallets","update",{bank_code,recipient,sort_order},id):
   mutate<Wallet>("pay_wallets","insert",{register_id,bank_code,recipient,sort_order});
 },
 requestBank:async(registerId:string,bank:string,recipient:string):Promise<string>=>{const value=normalizeRecipient(bank,recipient);if(!recipientReady(bank,value))throw new Error("Проверьте реквизиты банка");const {data,error}=await client().rpc("pay_request_bank",{p_register:registerId,p_bank:bank,p_recipient:value});if(error)throw new Error(error.message);return String(data);},
 requestService:async(registerId:string,kind:"service_card"|"service_reviews",url:string):Promise<string>=>{const {data,error}=await client().rpc("pay_request_service",{p_register:registerId,p_kind:kind,p_url:url.trim()});if(error)throw new Error(error.message);return String(data);},
 requestRecipientEdit:async(wallet:Wallet,recipient:string):Promise<string>=>{const value=normalizeRecipient(wallet.bank_code,recipient);if(!recipientReady(wallet.bank_code,value))throw new Error("Проверьте реквизиты банка");const {data,error}=await client().rpc("pay_request_recipient_edit",{p_wallet:wallet.id,p_recipient:value});if(error)throw new Error(error.message);return String(data);},
 deleteWallet:(id:string)=>mutate<Wallet>("pay_wallets","delete",{},id),
 checkoutDc:async():Promise<string|null>=>{const {data,error}=await client().rpc("pay_checkout_dc");if(error)throw error;return typeof data==="string"&&/^\d{16}$/.test(data)?data:null;},
 getMerchantLogo:async(id:string):Promise<string|null>=>{const {data,error}=await client().rpc("pay_get_merchant_logo",{p_merchant_id:id});if(error)throw error;return typeof data==="string"?data:null;},
 setMerchantLogo:async(id:string,logo:string|null)=>{const {error}=await client().rpc("pay_set_merchant_logo",{p_merchant_id:id,p_logo:logo});if(error)throw error;},
 submitOrder:async(order:{merchantId:string|null;business:string;items:Partial<Record<PayKind,number>>;wallets:Record<string,string>;contact:string;address:string;notes:string;dcQr?:File|null;logo?:string|null;logoChanged?:boolean;orderId?:string|null;design?:File|null}):Promise<{id:string;slug:string}>=>{
  const db=client();let qrPath:string|null=null;
  if(order.dcQr){const file=order.dcQr;if(!order.wallets.dc||!["image/jpeg","image/png"].includes(file.type)||!file.size||file.size>5*1024*1024)throw new Error("DC QR: JPG/PNG, max 5 MB");const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Войдите в аккаунт");qrPath=`${user.id}/pay-qr/${crypto.randomUUID()}/${file.type==="image/png"?"qr.png":"qr.jpg"}`;const {error:upload}=await db.storage.from("payment-receipts").upload(qrPath,file,{upsert:false,contentType:file.type});if(upload)throw upload;}
  let designPath:string|null=null;
  if(order.design){const file=order.design;if(!["image/jpeg","image/png","application/pdf"].includes(file.type)||!file.size||file.size>5*1024*1024)throw new Error("JPG/PNG/PDF, max 5 MB");const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("Войдите в аккаунт");designPath=`${user.id}/pay-design/${crypto.randomUUID()}/${file.type==="application/pdf"?"design.pdf":file.type==="image/png"?"design.png":"design.jpg"}`;const {error:upload}=await db.storage.from("payment-receipts").upload(designPath,file,{upsert:false,contentType:file.type});if(upload)throw upload;}
  const {data,error}=await db.rpc("pay_save_checkout",{p_order_id:order.orderId??null,p_logo_changed:!!order.logoChanged,p_design_path:designPath,p_merchant_id:order.merchantId,p_business:order.business,p_items:order.items,p_wallets:order.wallets,p_contact:order.contact,p_address:order.address,p_notes:order.notes,p_dc_qr_path:qrPath,p_logo:order.logo??null});
  if(error)throw new Error(error.message);return data as {id:string;slug:string};
 },
 submitReceipt:async(id:string,payer:string,file:File,amount:number)=>{
  const receipt=await preparePayReceipt(file);
  const db=client();const {data:{user}}=await db.auth.getUser();if(!user)throw new Error("receipt_auth");
  const folder=`${user.id}/${id}/${crypto.randomUUID()}`,name=`receipt.${receipt.extension}`,path=`${folder}/${name}`;
  const bucket=db.storage.from("payment-receipts");
  await uploadPayReceipt(receipt,async body=>{const {error}=await bucket.upload(path,body,{upsert:false,contentType:receipt.mime});return error;},async()=>{const {data,error}=await bucket.list(folder,{search:name});return !error&&!!data?.some(item=>item.name===name);});
  const {error}=await db.rpc("pay_submit_receipt",{p_id:id,p_payer:payer,p_receipt:path,p_amount:amount});
  if(error){
   const {data}=await db.from("pay_orders").select("receipt_path,payment_status").eq("id",id).maybeSingle();
   if(data?.receipt_path!==path||data.payment_status!=="review")throw new Error("receipt_submit: "+error.message);
  }
 },
 publicRegister:async(slug:string):Promise<PublicPayRegister|null>=>{
  const {data,error}=await client().rpc("pay_public_register",{p_slug:slug});
  if(error)throw error;return (data??null) as PublicPayRegister|null;
 }
};
export const payAdminRepository={
 editShopPage:async(input:{merchantId:string;registerId:string|null;name:string;label:string;payment:boolean;card:boolean;cardUrl:string;reviews:boolean;reviewsUrl:string;recipients:Record<string,string>})=>{const {error}=await client(true).rpc("pay_admin_edit_shop_page",{p_merchant:input.merchantId,p_register:input.registerId,p_name:input.name,p_label:input.label,p_payment:input.payment,p_card:input.card,p_card_url:input.cardUrl,p_reviews:input.reviews,p_reviews_url:input.reviewsUrl,p_recipients:input.recipients});if(error)throw new Error(error.message);},
 getMerchantLogo:async(id:string):Promise<string|null>=>{const {data,error}=await client(true).rpc("pay_get_merchant_logo",{p_merchant_id:id});if(error)throw error;return typeof data==="string"?data:null;},
 ownerProfiles:async():Promise<PayOwnerProfile[]>=>{const {data,error}=await client(true).from("profiles").select("id,full_name,email,phone").limit(1000);if(error)throw error;return (data??[]) as PayOwnerProfile[];},
 bankSettings:async()=>{const {data,error}=await client(true).from("pay_bank_settings").select("code,enabled,updated_at");if(error)throw error;return (data??[]) as BankSetting[];},
 setBankEnabled:async(code:string,enabled:boolean)=>{const {error}=await client(true).rpc("pay_admin_set_bank_enabled",{p_code:code,p_enabled:enabled});if(error)throw error;},
 /** One order brings its own business and register, so together they count once. */
 pendingCount:async()=>{
  const {count,error}=await client(true).from("pay_orders").select("id",{count:"exact",head:true}).eq("status","new").or("payment_status.eq.review,and(payment_status.eq.awaiting,price_tjs.is.null),kind.eq.bank_edit");if(error)throw error;return count??0;
 },
 checkoutDc:async():Promise<string|null>=>{const {data,error}=await client(true).rpc("pay_checkout_dc");if(error)throw error;return typeof data==="string"?data:null;},
 setCheckoutDc:async(value:string)=>{const {error}=await client(true).rpc("pay_admin_set_checkout_dc",{p_recipient:value});if(error)throw error;},
 receiptUrl:async(path:string)=>{const {data,error}=await client(true).storage.from("payment-receipts").createSignedUrl(path,300);if(error)throw error;return data.signedUrl;},
 confirmPayment:async(id:string,accept:boolean,note="")=>{const {error}=await client(true).rpc("pay_admin_payment",{p_id:id,p_accept:accept,p_note:note});if(error)throw error;},
 activateOrder:async(id:string)=>{const {error}=await client(true).rpc("pay_admin_activate_order",{p_id:id});if(error)throw new Error(error.message);},
 deleteUnusedMerchant:async(id:string)=>{const {error}=await client(true).rpc("pay_delete_unused_merchant",{p_id:id});if(error)throw new Error(error.message);},
 remove:async(kind:"order"|"register"|"merchant",id:string)=>{const {error}=await client(true).rpc("pay_admin_delete",{p_kind:kind,p_id:id});if(error)throw new Error(error.message);},
 latestOrders:async()=>{const {data,error}=await client(true).from("pay_orders").select("id,created_at,receipt_submitted_at,payment_status").eq("status","new").or("payment_status.eq.review,and(payment_status.eq.awaiting,price_tjs.is.null),kind.eq.bank_edit").order("receipt_submitted_at",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false}).limit(20);if(error)throw error;return (data??[]).map(o=>({id:o.id+":"+(o.receipt_submitted_at??"quote"),created_at:o.receipt_submitted_at??o.created_at})).sort((a,b)=>b.created_at.localeCompare(a.created_at));},
 deliver:async(id:string)=>{const {error}=await client(true).rpc("pay_admin_deliver",{p_id:id});if(error)throw error;},
 merchants:()=>select<Merchant>("pay_merchants",true),
 branches:()=>select<Branch>("pay_branches",true),
 registers:()=>select<Register>("pay_registers",true),
 wallets:()=>select<Wallet>("pay_wallets",true),
 orders:()=>select<PayOrder>("pay_orders",true),
 events:()=>select<PayEvent>("pay_events",true),
 prices:async()=>{const {data,error}=await client(true).from("pay_prices").select("kind,price_tjs");if(error)throw error;return data as {kind:string;price_tjs:number|null}[];},
 review:async(kind:"merchant"|"register"|"order",id:string,status:string,note="")=>{
  const {error}=await client(true).rpc("pay_admin_review",{p_kind:kind,p_id:id,p_status:status,p_note:note});
  if(error)throw error;
 },
 quoteOrder:async(id:string,total:number)=>{const {error}=await client(true).rpc("pay_admin_quote_order",{p_id:id,p_total:total});if(error)throw error;},
 tariff:()=>getTariff(true),
 setTariff:async(t:PayTariff)=>{const {error}=await client(true).rpc("pay_admin_set_tariff",{p_first:t.first_bank,p_second:t.second_bank,p_next:t.next_bank});if(error)throw error;},
 setPrice:async(kind:string,price:number|null)=>{
  const {error}=await client(true).rpc("pay_admin_set_price",{p_kind:kind,p_price:price});if(error)throw error;
 }
};
export function paymentUrl(bank:string,recipient:string):string|null{
 if(bank==="dc")try{return dcNextPaymentUrl(recipient);}catch{return null;}
 return null; // Do not invent links to bank applications.
}

