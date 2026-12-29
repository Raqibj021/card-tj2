import test from "node:test";
import assert from "node:assert/strict";
import { matchesPayAdminOrderStatus, dcNextOpenUrl, dcNextPaymentUrl, formatRecipient, normalizeRecipient, recipientReady, signOpens, signPrice } from "../src/lib/vizoraPay.ts";

test("DC Next QR URL contains the supplied receiver without changing its digits",()=>{
 const url=new URL(dcNextPaymentUrl("9762000086987848"));
 assert.equal(url.origin,"https://pay.dc.tj");
 assert.equal(url.searchParams.get("a"),"9762000086987848");
 assert.equal(url.searchParams.get("f1"),"133");
 assert.equal(url.searchParams.get("s"),"");
 assert.equal(url.searchParams.get("c"),"");
 assert.equal(url.searchParams.get("FIELD2"),"");
 assert.equal(url.searchParams.get("FIELD3"),"");
});
test("DC Next rejects malformed recipient identifiers",()=>{
 for(const bad of ["","12345","9762 000086987848","976200008698784x","1234567890123456789"]){
  assert.throws(()=>dcNextPaymentUrl(bad));
 }
});

test("recipient input is cleaned and checked per bank",()=>{
 assert.equal(normalizeRecipient("dc","9762 0000 8698 7848"),"9762000086987848");
 assert.equal(normalizeRecipient("alif","+992 900 11 22 33"),"900112233");
 assert.equal(normalizeRecipient("alif","992112233"),"992112233");
 assert.equal(recipientReady("dc","976200008698784"),false);
 assert.equal(recipientReady("alif","90011223"),false);
 assert.equal(formatRecipient("dc","9762000086987848"),"9762 0000 8698 7848");
 assert.equal(formatRecipient("alif","900112233"),"900 11 22 33");
 assert.equal(formatRecipient("alif","9001"),"900 1");
});
test("sign price grows with the number of banks",()=>{
 assert.deepEqual([1,2,3,4,5].map(n=>signPrice(n)),[100,130,140,150,160]);
});
test("one bank opens at once, anything more opens the shop page",()=>{
 assert.deepEqual([signOpens(0,0),signOpens(1,0),signOpens(2,0),signOpens(1,1),signOpens(0,1)],["empty","bank","page","page","page"]);
});

test("DC calls the app on Android and keeps the web page elsewhere",()=>{
 const id="9762000086987848",page=dcNextPaymentUrl(id);
 assert.equal(dcNextOpenUrl(id,"Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"),page);
 const link=dcNextOpenUrl(id,"Mozilla/5.0 (Linux; Android 15) EdgA/130");
 assert.ok(link.startsWith(`intent://dcwallet/?a=${id}&s=&c=&f1=133&f2=&f3=#Intent;scheme=app;package=tj.dc.next1;`));
 assert.equal(decodeURIComponent(link.match(/S\.browser_fallback_url=([^;]+);end$/)[1]),page);
 assert.throws(()=>dcNextOpenUrl("123","Android"));
});


test("overlong or malformed recipient IDs are not silently truncated",()=>{
 assert.equal(recipientReady("dc",normalizeRecipient("dc","12345678901234567")),false);
 assert.equal(recipientReady("dc",normalizeRecipient("dc","123456789012345a")),false);
 assert.equal(recipientReady("alif",normalizeRecipient("alif","9001122334")),false);
 assert.equal(recipientReady("alif",normalizeRecipient("alif","+992 900 11 22 33")),true);
});

test("admin sees unpaid submitted bank orders and distinguishes receipt states",()=>{
 const o={kind:"bank",status:"new",payment_status:"awaiting",price_tjs:30,delivered_at:null};
 assert.equal(matchesPayAdminOrderStatus(o,"all"),true);
 assert.equal(matchesPayAdminOrderStatus(o,"new"),true);
 assert.equal(matchesPayAdminOrderStatus(o,"awaiting"),true);
 assert.equal(matchesPayAdminOrderStatus(o,"review"),false);
 assert.equal(matchesPayAdminOrderStatus({...o,payment_status:"review"},"review"),true);
 assert.equal(matchesPayAdminOrderStatus({...o,payment_status:"rejected"},"rejected"),true);
 assert.equal(matchesPayAdminOrderStatus({...o,price_tjs:null},"quote"),true);
 assert.equal(matchesPayAdminOrderStatus({...o,status:"completed",delivered_at:"2026-12-29",payment_status:"paid"},"completed"),true);
});
