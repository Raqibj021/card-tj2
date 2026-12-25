import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const html=readFileSync(new URL("../deployment/github-pages-404.html",import.meta.url),"utf8");
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function redirect(path){
 const u=new URL(path,"https://vizora.tj"),saved=new Map();
 let target;
 runInNewContext(script,{location:{pathname:u.pathname,search:u.search,hash:u.hash,origin:u.origin,replace:v=>{target=v;}},sessionStorage:{setItem:(k,v)=>saved.set(k,v)},Date:{now:()=>123}});
 return {target,path:saved.get("vizora-spa-redirect")};
}
test("Pay fallback preserves the NFC path, bank and fragment while avoiding cached root HTML",()=>{
 assert.deepEqual(redirect("/pay/m/test?bank=alif#pay"),{target:"https://vizora.tj/?__vizora_spa=123",path:"/pay/m/test?bank=alif#pay"});
 assert.equal(redirect("/admin/pay").target,"https://vizora.tj/?__vizora_spa=123");
});
test("Other application paths retain the original fallback behavior",()=>{
 assert.deepEqual(redirect("/organization/test?view=1"),{target:"https://vizora.tj/",path:"/organization/test?view=1"});
 assert.equal(redirect("/payment").target,"https://vizora.tj/");
});
