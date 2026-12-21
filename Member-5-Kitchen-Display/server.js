"use strict";

// Reconstructed deployment service for the recovered KDS frontend.
// ERPNext remains the source of truth, via the team's Kong API Gateway.
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");

const PORT = Number(process.env.PORT || 3005);
const HOST = process.env.HOST || "0.0.0.0";
const gateway = new URL(process.env.BACKEND_URL || "http://127.0.0.1:8000");
if (!["http:", "https:"].includes(gateway.protocol) || gateway.username ||
    gateway.password || gateway.pathname !== "/" || gateway.search || gateway.hash) {
    throw new Error("BACKEND_URL must be an HTTP(S) origin, without credentials or a path.");
}
const token = process.env.KITCHEN_API_TOKEN || "";
const assets = {
    "/": ["index.html", "text/html; charset=utf-8"],
    "/index.html": ["index.html", "text/html; charset=utf-8"],
    "/styles.css": ["styles.css", "text/css; charset=utf-8"],
    "/app.js": ["app.js", "text/javascript; charset=utf-8"]
};

function json(res, status, value) {
    res.writeHead(status, {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    res.end(JSON.stringify(value));
}

const server = http.createServer(async (req, res) => {
    const requestPath = new URL(req.url, "http://localhost").pathname;
    const method = req.method;
    // Restrict proxy to these known routes. No client-selected upstream host
    // receives the server-side token. Redirects are not followed.
    const queue = method === "GET" && requestPath === "/api/v1/kitchen/orders";
    const transition = method === "POST" && /^\/api\/v1\/orders\/[A-Za-z0-9_.%-]+\/(preparing|ready|complete)$/.test(requestPath);
    try {
        if (method === "GET" && requestPath === "/health") {
            return json(res, 200, {service:"Ohm Sweet Ohm Kitchen Display",status:"running",hostname:os.hostname(),port:PORT});
        }
        if (queue || transition) {
            // Reject browser cross-origin mutation attempts on the local service.
            if (transition && req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) {
                return json(res, 403, {message:"Cross-origin update rejected"});
            }
            const headers = {Accept:"application/json"};
            if (token) headers["X-Kitchen-Token"] = token;
            const upstream = await fetch(new URL(requestPath, gateway), {
                method,headers,redirect:"error",signal:AbortSignal.timeout(15000)
            });
            if (!upstream.ok) {
                // Keep upstream private error content and token out of the browser/logs.
                console.error(`Gateway ${method} ${queue ? "queue" : "status"} HTTP ${upstream.status}`);
                return json(res, upstream.status, {message:"Gateway rejected the request",upstream_status:upstream.status});
            }
            const data = await upstream.json();
            console.log(`Gateway ${method} ${queue ? "queue" : "status"} HTTP ${upstream.status}`);
            return json(res, upstream.status, data);
        }
        if (method === "GET" && Object.hasOwn(assets, requestPath)) {
            const [file, type] = assets[requestPath];
            const bytes = await fs.readFile(path.join(__dirname,"public",file));
            res.writeHead(200, {"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
            return res.end(bytes);
        }
        return json(res, 404, {message:"Route not found"});
    } catch (err) {
        console.error("Kitchen request failed:", err.name);
        return json(res, 502, {message:"Gateway or kitchen service unavailable"});
    }
});
server.listen(PORT, HOST, () => console.log(`Ohm Sweet Ohm Kitchen Display on port ${PORT}; host ${os.hostname()}`));
