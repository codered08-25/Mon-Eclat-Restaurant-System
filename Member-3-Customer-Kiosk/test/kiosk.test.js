"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const express = require("express");
const { buildApp } = require("../server");

async function serve(app, t) {
  const server = await new Promise(resolve => {
    const s = app.listen(0,"127.0.0.1",()=>resolve(s));
  });
  t.after(() => new Promise(resolve=>server.close(resolve)));
  return "http://127.0.0.1:"+server.address().port;
}
const json = async (url, body) => {
  const res = await fetch(url,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{});
  return [res.status,await res.json()];
};
const input = (request_id,items=[{id:"C001",quantity:2},{id:"C004",quantity:1},{id:"B001",quantity:1}]) => ({request_id,items,order_type:"Dine In"});

test("demo: health, welcome, menu, cart totals, validation and duplicate protection",async t=>{
  const base = await serve(buildApp({demo:true}),t);
  const [healthCode, health] = await json(base+"/health");
  assert.equal(healthCode,200); assert.equal(health.member,3); assert.equal(health.mode,"demo");
  assert.ok(health.hostname);
  for (const file of ["/","/menu.html","/script.js","/style.css","/images/background.png"]) {
    assert.equal((await fetch(base+file)).status,200);
  }
  const [menuCode, m] = await json(base+"/api/menu");
  assert.equal(menuCode,200); assert.equal(m.total_items,25);
  assert.equal(m.menu.find(p=>p.name==="Espresso").price,85);
  assert.equal((await json(base+"/api/orders",input("empty-test",[])))[0],400);
  assert.equal((await json(base+"/api/orders",input("invalid-qty",[{id:"C001",quantity:0}])))[0],400);
  const [status, order] = await json(base+"/api/orders",input("demo-test-order"));
  assert.equal(status,201); assert.equal(order.total,400); assert.match(order.order_no,/^ME-DEMO-/);
  assert.equal(order.payment_status,"PENDING");
  const [duplicateStatus, duplicate] = await json(base+"/api/orders",input("demo-test-order"));
  assert.equal(duplicateStatus,200); assert.equal(duplicate.order_no,order.order_no);
  assert.equal((await json(base+"/api/orders",input("demo-test-order",[{id:"C001",quantity:1}])))[0],409);
});

test("live: mock Kong menu normalization and precise order contract",async t=>{
  const upstream=express(); upstream.use(express.json());
  let sent; let calls=0;
  upstream.get("/api/v1/menu",(req,res)=>res.json({total_items:2,menu:[
    {item_code:"COF-001",item_name:"Espresso",item_group:"Coffee",price:85},
    {item_code:"BRD-002",item_name:"Brioche",item_group:"Bread",price:85,available_qty:0}
  ]}));
  upstream.post("/api/v1/orders",(req,res)=>{calls++;sent=req.body;res.status(201).json({order_no:"MOCK-SAL-ORD-001",grand_total:170,payment_status:"PENDING",fulfillment_status:"RECEIVED"});});
  const gateway=await serve(upstream,t);
  const base=await serve(buildApp({demo:false,gateway:gateway+"/api/v1"}),t);
  const [status,m]=await json(base+"/api/menu");
  assert.equal(status,200); assert.equal(m.mode,"live"); assert.equal(m.menu[0].id,"COF-001"); assert.equal(m.menu[1].available,false);
  const payload=input("mock-live-order",[{id:"COF-001",quantity:2}]);
  const [created,order]=await json(base+"/api/orders",payload);
  assert.equal(created,201); assert.equal(order.order_no,"MOCK-SAL-ORD-001");assert.equal(order.total,170);
  assert.deepEqual(sent.items,[{item_code:"COF-001",qty:2}]);
  assert.equal(sent.source,"customer-kiosk");
  assert.equal(sent.request_id,"mock-live-order");
  assert.equal((await json(base+"/api/orders",payload))[0],200); assert.equal(calls,1);
});

test("live: failure does not silently fall back to demo or resend uncertain order",async t=>{
  const upstream=express(); upstream.use(express.json());
  let calls=0;
  upstream.get("/api/v1/menu",(req,res)=>res.status(503).json({}));
  upstream.post("/api/v1/orders",(req,res)=>{calls++;res.status(502).json({});});
  const gateway=await serve(upstream,t);
  const base=await serve(buildApp({demo:false,gateway:gateway+"/api/v1"}),t);
  assert.equal((await json(base+"/api/menu"))[0],502);
  const payload=input("uncertain-order",[{id:"COF-001",quantity:1}]);
  const [failed,error]=await json(base+"/api/orders",payload);
  assert.equal(failed,502);assert.equal(error.uncertain,true);
  assert.equal((await json(base+"/api/orders",payload))[0],409);assert.equal(calls,1);
});
