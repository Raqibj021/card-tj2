import test from "node:test";
import assert from "node:assert/strict";
import { preparePayReceipt, uploadPayReceipt } from "../src/lib/payReceiptUpload.ts";
test("reads mobile file into independent bytes before upload",async()=>{
 const bytes=new Uint8Array([1,2,3]);
 const receipt=await preparePayReceipt(new File([bytes],"receipt.jpg",{type:"image/jpeg"}));
 assert.deepEqual(new Uint8Array(receipt.bytes),bytes);
 assert.equal(receipt.extension,"jpg");
});
test("unreadable picker file reports a read error, not a network error",async()=>{
 await assert.rejects(preparePayReceipt({type:"image/jpeg",size:3,arrayBuffer:async()=>{throw Error("NotReadableError")}}),/receipt_read/);
});
test("failed binary fetch retries with a buffered Blob on the same path",async()=>{
 const r=await preparePayReceipt(new File(["pdf"],"receipt.pdf",{type:"application/pdf"}));
 const bodies=[];
 await uploadPayReceipt(r,async body=>{bodies.push(body);return bodies.length===1?{message:"Failed to fetch"}:null;},async()=>false);
 assert.equal(bodies.length,2);assert.ok(bodies[0] instanceof ArrayBuffer);assert.ok(bodies[1] instanceof Blob);
});
test("if storage already saved the file after a lost response, do not upload again",async()=>{
 const r=await preparePayReceipt(new File(["png"],"receipt.png",{type:"image/png"}));
 let attempts=0;
 await uploadPayReceipt(r,async()=>{attempts++;return {message:"Failed to fetch"};},async()=>true);
 assert.equal(attempts,1);
});
test("permissions errors are not retried",async()=>{
 const r=await preparePayReceipt(new File(["png"],"receipt.png",{type:"image/png"}));
 let attempts=0;
 await assert.rejects(uploadPayReceipt(r,async()=>{attempts++;return {message:"row-level security"};},async()=>false),/receipt_upload/);
 assert.equal(attempts,1);
});
