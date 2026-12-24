/**
 * Imports real bank logo images from public banking directories/official websites.
 * No recreation, favicon substitution, or generated approximation.
 *
 * This runs in GitHub Actions; assets are committed to public/banks/ so they
 * remain independent of 3rd-party hotlinks after download.
 */
import fs from "node:fs/promises";
import path from "node:path";

const bankiRoot="https://banki.tj/Content/logo/";
const npmRoot="https://npm.tj/en/members";
const records=[
 {code:"humo",match:["humo"],files:["humo.PNG","humo.png"]},
 {code:"eskhata",match:["eskhata","eshkata","eskhat"],refresh:true,files:["eshata.png","esxata.PNG","eskhata.png","eshkata.png"],official:["https://cis.visa.com/dam/VCOM/regional/cemea/genericcis/tajikistan/bank-logos/eskhata-bank-logo-800x450.png"]},
 {code:"amonat",match:["amonat","ammonat"],files:["amonatbank.png","amonatt.PNG","amb.PNG"]},
 {code:"orien",match:["oriyon","orien","orion"],files:["oriyonbank.png","oriyon.png","orienbank.png","orionbank.png"]},
 {code:"spitamen",match:["spitamen"],files:["spitamen.png","spitamen.PNG","spitamenbank.png"],official:["https://www.spitamenbank.tj/local/templates/sb-main-template/files/brand/logos/horizontal/svg/logo-horizontal-tj.svg"]},
 {code:"arvand",match:["arvand"],files:["MDO ARVAND.png","arvand.png","arvand.PNG"]},
 {code:"ibt",match:["international bank","internationalbank"],files:["ibt.png","ibtt.png"]},
 {code:"ssb",match:["sanoat","sanoatsodirot"],files:["sanoatsodirotbank.png","sodirotbank.png","ssb.png"]},
 {code:"tawhid",match:["tawhid","tavhid"],files:["tavhidbank.png","tawhid.png","tavhid.png"]},
 {code:"commerce",match:["commerce","komers","коммерц"],files:["komersbank.PNG"]},
 {code:"icb",match:["investment","credit","инвестиционно"],files:["icb.png","ikbt.png","investcreditbank.png"],official:["https://themoney.tj/api/media/file/icb.png?prefix=themoney.tj"]},
 {code:"development",match:["development bank","banki rushd","банк развития"],files:["bank_razvitiya_tj.png","Bonki rushdi Tojikiston.jpg"]},
 {code:"active",match:["activbank","active bank"],files:["activbank.png"]},
 {code:"tejarat",match:["tejarat","тиджорат"],files:["tejarat.png","tijorat.png"],official:["https://themoney.tj/api/media/file/tejarat-bank-iri-branch.png"]},
 {code:"freedom",match:["freedom"],files:["freedom.png","freedombank.png"],official:["https://gofortravel.ru/wp-content/uploads/other/mastercard/freedom-finance-bank-logo.jpg","https://dif.tj/wp-content/uploads/2024/11/Logo-Fridom-2-1.jpg"]},
 {code:"vasl",match:["vasl"],files:["Васл_лого.jpg","vasl.png","vaslbank.png"]}
];

async function fetchSafe(url,ms=12000){
 const response=await fetch(url,{redirect:"follow",signal:AbortSignal.timeout(ms),headers:{"User-Agent":"VizoraPayLogoSync/1.0 (public identity assets)","Accept":"image/avif,image/webp,image/svg+xml,image/png,image/jpeg,text/html;q=0.8,*/*;q=0.2"}});
 if(!response.ok)throw new Error("HTTP "+response.status);
 const length=Number(response.headers.get("content-length")||"0");
 if(length>3_000_000)throw new Error("Asset too large");
 return response;
}
async function loadIndex(url){try{const response=await fetchSafe(url);return await response.text();}catch(e){console.log("Index unavailable",url,String(e));return "";}}
function getAttr(tag,attribute){const regex=new RegExp(attribute+"\\s*=\\s*[\"']([^\"']+)[\"']","i");return tag.match(regex)?.[1]??"";}
function decode(value){return value.replace(/&amp;/g,"&").replace(/&quot;/g,"\"");}
function validate(bytes,contentType){
 if(bytes.length<80||bytes.length>3_000_000)return null;
 const signature=bytes.subarray(0,12);
 if(signature[0]===0x89&&signature.subarray(1,4).toString()==="PNG")return "png";
 if(signature[0]===0xff&&signature[1]===0xd8&&signature[2]===0xff)return "jpg";
 if(signature.subarray(0,4).toString()==="RIFF"&&signature.subarray(8,12).toString()==="WEBP")return "webp";
 const head=bytes.subarray(0,800).toString("utf8").trimStart();
 if((contentType.includes("svg")||head.includes("<svg"))&&/<svg[\s>]/i.test(head)
   &&!/<script|<foreignObject|onload\s*=|javascript:/i.test(bytes.toString("utf8")))return "svg";
 return null;
}
const dir="public/banks";await fs.mkdir(dir,{recursive:true});
const bankiIndex=await loadIndex(bankiRoot);
const membersIndex=await loadIndex(npmRoot);
const listed=[...bankiIndex.matchAll(/href=["']([^"']+)["']/gi)]
  .map(x=>decode(x[1]).split("/").at(-1)).filter(Boolean);
console.log("Banki directory image names: ",listed.filter(n=>/\.(png|svg|jpg|jpeg|webp)$/i.test(n)).join(" | ").slice(0,8000));
const npmImages=[...membersIndex.matchAll(/<img\b[^>]*>/gi)]
 .map(x=>({alt:decode(getAttr(x[0],"alt")).toLowerCase(),src:decode(getAttr(x[0],"src"))}))
 .filter(x=>x.alt&&x.src&&/\\.(svg|png|jpg|jpeg|webp)(\?|$)/i.test(x.src));
console.log("Member logo images found:",npmImages.length);
let saved=0;
for(const record of records){
 const knownLocal=(await fs.readdir(dir)).some(n=>n.startsWith(record.code+"."));
 if(knownLocal&&!record.refresh){console.log("SKIP, already local",record.code);continue;}
 const candidates=[...(record.official??[])];
 if(knownLocal&&record.refresh)console.log("REFRESH official original only",record.code);
 if(!(knownLocal&&record.refresh))for(const file of record.files){
  const item=listed.find(n=>n.toLowerCase()===file.toLowerCase())??file;
  candidates.push(new URL(encodeURIComponent(decodeURIComponent(item)),bankiRoot).href);
 }
 if(!(knownLocal&&record.refresh))for(const item of npmImages){
  if(record.match.some(n=>item.alt.includes(n)))candidates.push(new URL(item.src,npmRoot).href);
 }
 // Prefer recognizably matching filenames discovered in the banking directory.
 if(!(knownLocal&&record.refresh))for(const file of listed){
  const stripped=file.toLowerCase().replace(/[^a-z0-9]/g,"");
  if(record.match.some(n=>n.replace(/[^a-z0-9]/g,"")===stripped.replace(/(png|jpg|jpeg|webp|svg)$/,""))){
   candidates.push(new URL(encodeURIComponent(file),bankiRoot).href);
  }
 }
 let done=false;
 for(const candidate of [...new Set(candidates)]){
  try{
   const url=new URL(candidate);
   if(url.protocol!=="https:"||!["banki.tj","npm.tj","www.npm.tj","www.spitamenbank.tj","themoney.tj","dif.tj","cis.visa.com","gofortravel.ru"].includes(url.hostname))continue;
   const response=await fetchSafe(url.href,9500);
   const bytes=Buffer.from(await response.arrayBuffer());
   const ext=validate(bytes,response.headers.get("content-type")??"");
   if(!ext)throw new Error("Not a valid image");
   const target=path.join(dir,record.code+"."+ext);
   await fs.writeFile(target,bytes);
   console.log("SAVED",record.code,bytes.length,url.href,"->",target);
   done=true;saved++;break;
  }catch(e){console.log("attempt",record.code,candidate,String(e).slice(0,100));}
 }
 if(!done)console.log("UNAVAILABLE, no original logo found:",record.code);
}
console.log("Vizora Pay original bank assets saved:",saved);
