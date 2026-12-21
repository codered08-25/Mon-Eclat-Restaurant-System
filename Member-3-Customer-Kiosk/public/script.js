"use strict";
const $ = id => document.getElementById(id);
const type = sessionStorage.getItem("orderType");
if (!["Dine In","Take Out"].includes(type)) location.replace("/");
$("order-type").textContent = type || "";
const fmt = n => Number(n).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const icons = { Coffee:"☕", Drinks:"🥤", Bread:"🥖", Pastries:"🥐", Pizza:"🍕", Other:"🍽️" };
const categoryIcon = category => icons[category] || (/pizza/i.test(category) ? "🍕" : /drink|beverage|soda/i.test(category) ? "🥤" : "🍽️");
const slug = name => name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
let menu = [];
let cart = new Map();
let category = "All";
let busy = false;
let uncertain = !!sessionStorage.getItem("pendingOrder");
let complete = false;
const review = $("review-overlay");

function productImage(item, className) {
  const box = el("div", className, categoryIcon(item.category));
  box.setAttribute("aria-hidden","true");
  const jpg = "/images/" + slug(item.name) + ".jpg";
  const image = el("img");
  image.alt = "";
  image.loading = "lazy";
  let attempt = 0;
  image.onerror = () => { if (attempt++ === 0) image.src = jpg.replace(/\.jpg$/, ".png"); else image.remove(); };
  image.src = jpg;
  box.append(image);
  return box;
}
function setStatus(msg, ok) {
  const connection = $("connection");
  connection.textContent = msg;
  connection.classList.toggle("online", ok);
}
function setConfirmation(msg, style = "") {
  const node = $("confirmation");
  node.textContent = msg; node.className = style;
}
async function reloadMenu() {
  if (busy || uncertain || complete) return;
  $("refresh-menu").disabled = true;
  $("menu-status").textContent = "Loading menu…";
  setStatus("Connecting…", false);
  try {
    const res = await fetch("/api/menu", { cache: "no-store" });
    if (!res.ok) throw new Error("Menu unavailable. Check Member 2's gateway.");
    const body = await res.json();
    menu = body.menu;
    if (!Array.isArray(menu)) throw new Error("Invalid menu response.");
    let changed = false;
    for (const id of cart.keys()) {
      if (!menu.find(x=>x.id===id && x.available)) {cart.delete(id); changed=true;}
    }
    if (!categories().includes(category)) category="All";
    $("menu-status").textContent = changed ? "Unavailable items were removed. Review your cart." : menu.length ? "" : "No items available.";
    setStatus(body.mode === "demo" ? "DEMO MODE" : "LIVE MENU", true);
  } catch (err) {
    menu = []; cart.clear();
    $("menu-status").textContent = err.message;
    setStatus("OFFLINE", false);
  } finally {
    $("refresh-menu").disabled = false;
    renderCategories(); renderMenu(); renderCart();
  }
}
function categories() { return ["All", ...new Set(menu.map(p => p.category).filter(x=>x!=="All"))]; }
function renderCategories() {
  $("categories").replaceChildren(...categories().map(name=>{
    const b = el("button","category" + (category===name?" active":""));
    b.type="button"; b.setAttribute("aria-pressed",String(category===name));
    const symbol = el("span","",name==="All"?"🍽️":categoryIcon(name));
    symbol.setAttribute("aria-hidden","true");
    b.append(symbol,el("strong","",name==="All"?"All Menu":name));
    b.onclick=()=>{category=name;renderCategories();renderMenu();};
    return b;
  }));
}
function renderMenu() {
  $("category-title").textContent = category==="All"?"Choose your favorites":category;
  $("menu").replaceChildren();
  for (const item of menu.filter(p=>category==="All"||p.category===category)) {
    const card=el("article","product");
    const button=el("button","",item.available?"Add to Order":"Unavailable");
    button.disabled=!item.available||busy||uncertain||complete;
    button.onclick=()=>change(item.id,1);
    card.append(productImage(item,"product-image"),el("h3","",item.name),el("p","","₱"+fmt(item.price)),button);
    $("menu").append(card);
  }
}
function change(id, delta) {
  if(busy||uncertain||complete||!menu.some(p=>p.id===id&&p.available)) return;
  const count=Math.max(0, Math.min(99,(cart.get(id)||0)+delta));
  if(count)cart.set(id,count);else cart.delete(id);
  if(!uncertain)setConfirmation("");
  renderCart();
}
function renderCart() {
  let total=0,count=0;
  $("cart").replaceChildren();
  for(const [id,qty] of cart) {
    const item=menu.find(p=>p.id===id); if(!item)continue;
    total+=item.price*qty; count+=qty;
    const row=el("div","cart-item"), details=el("div","cart-details"), controls=el("div","cart-controls");
    const minus=el("button","","−"), plus=el("button","","+");
    minus.setAttribute("aria-label","Remove one "+item.name); plus.setAttribute("aria-label","Add one "+item.name);
    minus.disabled=busy||uncertain||complete; plus.disabled=minus.disabled||qty>=99;
    minus.onclick=()=>change(id,-1); plus.onclick=()=>change(id,1);
    controls.append(minus,el("strong","",String(qty)),plus);
    details.append(el("h3","",item.name),el("p","","₱"+fmt(item.price*qty)),controls);
    row.append(productImage(item,"cart-image"),details); $("cart").append(row);
  }
  if(!cart.size&&!complete&&!uncertain)$("cart").append(el("p","","Your cart is empty."));
  $("count").textContent=count; $("total").textContent=fmt(total); $("review-total").textContent=fmt(total);
  $("review-button").disabled=!count&&!uncertain&&!complete;
  $("submit").disabled=busy||uncertain||complete||!count;
  $("submit").hidden=complete||uncertain;
  $("close-review").disabled=busy;
  $("continue-button").disabled=busy||uncertain||complete;
  $("continue-button").hidden=complete||uncertain;
  $("refresh-menu").disabled=busy||uncertain||complete;
  $("new-order").hidden=!complete;
  $("resolve-order").hidden=!uncertain;
}
function showReview() {
  if (!review.open) review.showModal();
  if (uncertain) setConfirmation("Order submission is not confirmed. Ask the cashier to check before starting another order.","error");
  renderCart();
}
async function placeOrder() {
  if(busy||uncertain||complete||!cart.size) return;
  busy=true; renderCart(); renderMenu();
  const requestId = globalThis.crypto?.randomUUID?.() || Date.now()+"-"+Math.random().toString(36).slice(2);
  sessionStorage.setItem("pendingOrder",requestId);
  try {
    const res = await fetch("/api/orders", {
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({request_id:requestId,order_type:type,items:[...cart].map(([id,quantity])=>({id,quantity}))})
    });
    const order=await res.json();
    if(!res.ok) {
      if(res.status===400&&!order.uncertain) {sessionStorage.removeItem("pendingOrder");setConfirmation(order.error,"error");return;}
      throw new Error("Unconfirmed order");
    }
    if(!order.order_no)throw new Error("Missing order number");
    sessionStorage.removeItem("pendingOrder");
    complete=true;
    $("review-title").textContent="Order received";
    const amount=order.total==null?"":"\nTotal: ₱"+fmt(order.total);
    setConfirmation((order.mode==="demo"?"DEMO ONLY\n":"")+"Order number: "+order.order_no+amount+"\nPlease proceed to the cashier.","success");
  } catch {
    uncertain=true;
    setConfirmation("Order submission is not confirmed. Ask the cashier to check before starting another order.","error");
  } finally {busy=false;renderCart();renderMenu();}
}
$("refresh-menu").onclick=reloadMenu;
$("review-button").onclick=showReview;
$("close-review").onclick=()=>{if(!busy)review.close();};
$("continue-button").onclick=()=>{if(!busy)review.close();};
$("submit").onclick=placeOrder;
$("new-order").onclick=()=>{sessionStorage.removeItem("orderType");location.href="/";};
$("resolve-order").onclick=()=>{
  if(confirm("Confirm the cashier has checked whether the previous order exists. Start a new order only after resolving it.")){
    sessionStorage.removeItem("pendingOrder");location.href="/";
  }
};
$("back").onclick=e=>{
  if(busy||uncertain){e.preventDefault();showReview();}
  else if(cart.size&&!complete&&!confirm("Return to welcome and discard this cart?"))e.preventDefault();
};
review.addEventListener("cancel",e=>{if(busy)e.preventDefault();});
renderCart(); renderCategories();
if(uncertain)showReview();else reloadMenu();
