"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const {spawn} = require("node:child_process");
const {once} = require("node:events");

test("KDS serves the recovered UI and routes paid test orders and status changes", async t => {
    let status = "RECEIVED";
    const requests = [];
    const mock = http.createServer((req,res) => {
        requests.push([req.method,req.url]);
        const send = (code, data) => {res.writeHead(code,{"Content-Type":"application/json"});res.end(JSON.stringify(data));};
        if (req.headers["x-kitchen-token"] !== "test-placeholder") return send(403,{});
        if (req.method === "GET" && req.url === "/api/v1/kitchen/orders") {
            return send(200,{orders:[{order_no:"DEMO-001",payment_status:"PAID",fulfillment_status:status,items:[{item_name:"Example Pizza",qty:1}]}]});
        }
        if (req.method === "POST" && req.url === "/api/v1/orders/DEMO-001/preparing" && status === "RECEIVED") {
            status = "PREPARING"; return send(200,{fulfillment_status:status});
        }
        if (req.method === "POST" && req.url === "/api/v1/orders/DEMO-001/ready" && status === "PREPARING") {
            status = "READY"; return send(200,{fulfillment_status:status});
        }
        return send(409,{});
    });
    mock.listen(0,"127.0.0.1");
    await once(mock,"listening");
    t.after(() => {mock.closeAllConnections();mock.close();});
    const reserve = http.createServer();
    reserve.listen(0,"127.0.0.1");
    await once(reserve,"listening");
    const port = reserve.address().port;
    await new Promise(resolve => reserve.close(resolve));
    const child = spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),HOST:"127.0.0.1",BACKEND_URL:`http://127.0.0.1:${mock.address().port}`,KITCHEN_API_TOKEN:"test-placeholder"},stdio:["ignore","pipe","pipe"]});
    t.after(() => child.kill());
    const base = `http://127.0.0.1:${port}`;
    for (let i=0;i<100;i++) {
        try {if ((await fetch(base+"/health")).ok) break;} catch {}
        await new Promise(r=>setTimeout(r,50));
    }
    const health = await (await fetch(base+"/health")).json();
    assert.equal(health.status,"running");
    assert.match(await (await fetch(base)).text(),/Ohm Sweet Ohm/);
    assert.equal((await fetch(base+"/app.js")).status,200);
    assert.equal((await fetch(base+"/styles.css")).status,200);
    assert.equal((await fetch(base+"/.env")).status,404);
    const queue = async () => (await (await fetch(base+"/api/v1/kitchen/orders")).json()).orders[0];
    assert.equal((await queue()).fulfillment_status,"RECEIVED");
    assert.equal((await fetch(base+"/api/v1/orders/DEMO-001/ready",{method:"POST"})).status,409);
    for (const next of ["preparing","ready"]) {
        const response = await fetch(base+"/api/v1/orders/DEMO-001/"+next,{method:"POST"});
        assert.equal(response.status,200);
        assert.equal((await response.json()).fulfillment_status,next.toUpperCase());
        assert.equal((await queue()).fulfillment_status,next.toUpperCase());
    }
    assert.equal((await fetch(base+"/api/v1/orders/DEMO-001/complete",{method:"POST",headers:{Origin:"http://untrusted.invalid"}})).status,403);
    assert.equal((await fetch(base+"/api/v1/orders/DEMO-001/payment",{method:"POST"})).status,404);
    assert.ok(requests.length >= 6);
});
