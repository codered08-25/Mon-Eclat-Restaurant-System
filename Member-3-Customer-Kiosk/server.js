"use strict";
require("dotenv").config({ quiet: true });
const express = require("express");
const axios = require("axios");
const path = require("node:path");
const os = require("node:os");
const { randomUUID } = require("node:crypto");
const demoMenu = require("./demo-menu.json");

function unwrap(payload) {
  if (!payload || typeof payload !== "object") return payload;
  if (payload.data && typeof payload.data === "object") return payload.data;
  if (payload.message && typeof payload.message === "object") return payload.message;
  return payload;
}

function normalizeMenu(payload) {
  const body = unwrap(payload);
  const list = Array.isArray(body) ? body : body?.menu ?? body?.items;
  if (!Array.isArray(list)) throw new Error("Invalid upstream menu response");
  return list.map(p => {
    const id = String(p.item_code ?? p.id ?? p.code ?? "").trim();
    const name = String(p.item_name ?? p.name ?? id).trim();
    const category = String(p.item_group ?? p.category ?? p.group ?? "Other").trim();
    const rawPrice = p.price ?? p.rate ?? p.price_list_rate ?? p.selling_price;
    const price = Number(rawPrice);
    if (!id || !name || rawPrice == null || !Number.isFinite(price) || price < 0) {
      throw new Error("Invalid item code or price in upstream menu");
    }
    const stock = p.available_qty ?? p.stock_qty ?? p.actual_qty;
    const available = !(p.available === false || p.is_available === false ||
      p.disabled === true || Number(p.disabled) === 1 ||
      (stock != null && Number.isFinite(Number(stock)) && Number(stock) <= 0));
    return { id, name, category: category || "Other", price, available };
  });
}
function normalizeOrder(payload) {
  const body = unwrap(payload);
  const order = body?.order && typeof body.order === "object" ? body.order : body;
  const orderNo = order?.order_no ?? order?.order_id ?? order?.name ?? order?.sales_order;
  if (typeof orderNo !== "string" || !orderNo.trim()) {
    throw new Error("Upstream response did not include an order number");
  }
  const rawTotal = order.total ?? order.grand_total ?? order.total_amount;
  const total = rawTotal == null ? null : Number(rawTotal);
  return {
    order_no: orderNo,
    order_id: orderNo,
    total: Number.isFinite(total) ? total : null,
    payment_status: order.payment_status ?? order.custom_payment_status ?? "PENDING",
    fulfillment_status: order.fulfillment_status ?? order.custom_fulfillment_status ?? "RECEIVED"
  };
}

function buildApp(config = {}) {
  const demo = config.demo ?? process.env.DEMO_MODE === "true";
  const gateway = String(config.gateway ?? process.env.API_GATEWAY_URL ?? "http://localhost:8000/api/v1").replace(/\/+$/, "");
  const key = config.key ?? process.env.KONG_API_KEY ?? "";
  const app = express();
  const requests = new Map();
  const http = axios.create({
    baseURL: gateway, timeout: 12000, maxRedirects: 0,
    // Kong is normally reached over a private network.
    proxy: false,
    headers: key ? { apikey: key } : {}
  });
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(express.static(path.join(__dirname, "public"), { etag: false, maxAge: 0 }));
  app.get(["/health", "/api/health"], (req, res) => res.json({
    service: "customer-kiosk", member: 3, status: "running",
    hostname: os.hostname(), port: Number(process.env.PORT || 3003),
    mode: demo ? "demo" : "live"
  }));
  app.get("/api/menu", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const source = demo ? demoMenu : (await http.get("/menu")).data;
      const menu = normalizeMenu(source);
      console.info("[menu]", demo ? "demo" : "live", menu.length, "items");
      res.json({ menu, total_items: menu.length, mode: demo ? "demo" : "live" });
    } catch (err) {
      console.error("[menu] upstream error", err.response?.status ?? err.code ?? "INVALID_RESPONSE");
      res.status(502).json({ error: "Unable to retrieve menu. Check the Kong gateway and backend." });
    }
  });

  app.post("/api/orders", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const { items, request_id, order_type } = req.body ?? {};
    if (!Array.isArray(items) || !items.length || items.length > 100 ||
      typeof request_id !== "string" || !/^[a-zA-Z0-9-]{8,100}$/.test(request_id)) {
      return res.status(400).json({ error: "Invalid cart or request ID." });
    }
    const merged = new Map();
    for (const line of items) {
      const id = line?.id;
      const quantity = line?.quantity;
      if (typeof id !== "string" || !id.trim() || id.length > 200 ||
          !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
        return res.status(400).json({ error: "Invalid item or quantity." });
      }
      const sum = (merged.get(id) || 0) + quantity;
      if (sum > 99) return res.status(400).json({ error: "Quantity limit exceeded." });
      merged.set(id, sum);
    }
    if (!["Dine In", "Take Out"].includes(order_type)) {
      return res.status(400).json({ error: "Select a dining preference." });
    }
    const lines = Array.from(merged, ([item_code, qty]) => ({ item_code, qty }));
    const fingerprint = JSON.stringify([order_type, [...lines].sort((a,b) => a.item_code.localeCompare(b.item_code))]);
    const old = requests.get(request_id);
    if (old) {
      if (old.fingerprint !== fingerprint) return res.status(409).json({ error: "Request ID already used for a different order." });
      if (old.order) return res.json(old.order);
      return res.status(409).json({ error: "Order submission is not confirmed. Ask the cashier to check before starting another order.", uncertain: true });
    }
    if (requests.size >= 10000) return res.status(503).json({ error: "Kiosk request limit reached. Contact the operator." });
    const state = { fingerprint, order: null };
    requests.set(request_id, state);
    try {
      if (demo) {
        let total = 0;
        for (const line of lines) {
          const item = demoMenu.find(p => p.id === line.item_code);
          if (!item) {
            requests.delete(request_id);
            return res.status(400).json({ error: "Unknown demo menu item." });
          }
          total += item.price * line.qty;
        }
        state.order = { order_no: "ME-DEMO-" + randomUUID().slice(0,8).toUpperCase(),
          total, payment_status: "PENDING", fulfillment_status: "RECEIVED",
          order_type, mode: "demo" };
      } else {
        // Verified historical backend contract: item_code and qty, not id and quantity.
        // order_type stays local until the shared backend supports it.
        const result = await http.post("/orders", { items: lines, request_id, source: "customer-kiosk" });
        state.order = { ...normalizeOrder(result.data), order_type, mode: "live" };
      }
      console.info("[order]", demo ? "demo" : "live", state.order.order_no, "created");
      res.status(201).json(state.order);
    } catch (err) {
      console.error("[order] upstream error", err.response?.status ?? err.code ?? "INVALID_RESPONSE", "request", request_id);
      // A timeout or malformed success response does not prove the order failed.
      // Do not retry automatically, even if upstream request id is ignored.
      res.status(502).json({ error: "Order not confirmed. Ask the cashier to verify before starting another order.", uncertain: true });
    }
  });
  app.use("/api", (req, res) => res.status(404).json({ error: "API route not found." }));
  app.use((err, req, res, next) => {
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid JSON." });
    console.error("[server]", err.code ?? "ERROR");
    res.status(500).json({ error: "Service error." });
  });
  return app;
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3003);
  const mode = process.env.DEMO_MODE === "true" ? "DEMO" : "LIVE";
  buildApp().listen(port, "0.0.0.0", () => {
    console.info("Member 3 - Customer Kiosk");
    console.info("Host:", os.hostname());
    console.info("Server: http://localhost:" + port);
    console.info("Mode:", mode);
    console.info("Server is running...");
  });
}
module.exports = { buildApp, normalizeMenu, normalizeOrder };
