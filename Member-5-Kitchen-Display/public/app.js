// =====================================================
// MEMBER 5 - OHM SWEET OHM KITCHEN DISPLAY SYSTEM
// Kong Gateway Integration
// =====================================================

const STORAGE_KEY_KDS = "ohm_sweet_ohm_kds_enabled_v2";
const STORAGE_KEY_KONG_URL = "ohm_sweet_ohm_kong_url";
const STORAGE_KEY_KONG_PATH = "ohm_sweet_ohm_kong_path";

const DEFAULT_KONG_URL = window.location.origin === "null" ? "http://localhost:8000" : window.location.origin;
const DEFAULT_KONG_PATH = "/api/v1/kitchen/orders";
const POLL_INTERVAL_MS = 5000;

let KDS_ENABLED =
  localStorage.getItem(STORAGE_KEY_KDS) !== "false";

let kongBaseUrl =
  localStorage.getItem(STORAGE_KEY_KONG_URL) ||
  DEFAULT_KONG_URL;

let kongQueuePath =
  localStorage.getItem(STORAGE_KEY_KONG_PATH) ||
  DEFAULT_KONG_PATH;

let kongConnected = false;
let kongStatusDetail = "Connecting to Kong Gateway...";

let orders = [];
let isFetching = false;
let isUpdating = false;

// =====================================================
// BUILD API URL
// =====================================================

function buildKongUrl(path) {
  const base = kongBaseUrl.trim().replace(/\/+$/, "");
  const endpoint = path.startsWith("/") ? path : "/" + path;

  return base + endpoint;
}

// =====================================================
// SAFE HTML
// =====================================================

function escapeHtml(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]
  );
}

// =====================================================
// KONG CONNECTION UI
// =====================================================

function syncKongUi() {
  const urlInput = document.getElementById("kong-url-input");
  const pathInput = document.getElementById("kong-path-input");
  const badgeEl = document.getElementById("kong-status-badge");
  const detailEl = document.getElementById("kong-status-detail");

  if (urlInput && document.activeElement !== urlInput) {
    urlInput.value = kongBaseUrl;
  }

  if (pathInput && document.activeElement !== pathInput) {
    pathInput.value = kongQueuePath;
  }

  if (badgeEl) {
    badgeEl.textContent = kongConnected
      ? "Kong: Connected"
      : "Kong: Disconnected";

    badgeEl.classList.toggle("connected", kongConnected);
    badgeEl.classList.toggle("disconnected", !kongConnected);
  }

  if (detailEl) {
    detailEl.textContent = kongStatusDetail;
  }
}

// =====================================================
// KITCHEN ON/OFF SWITCH
// =====================================================

function syncToggleUi() {
  const toggle = document.getElementById("kds-toggle");

  if (toggle) {
    toggle.checked = KDS_ENABLED;
  }
}

function setKdsEnabled(enabled) {
  KDS_ENABLED = Boolean(enabled);

  localStorage.setItem(
    STORAGE_KEY_KDS,
    String(KDS_ENABLED)
  );

  syncToggleUi();

  if (KDS_ENABLED) {
    fetchKitchenQueue(true);
  } else {
    renderQueue();
  }
}

// =====================================================
// NORMALIZE ORDER STATUS
// =====================================================

function normalizeStatus(rawStatus) {
  const status = String(rawStatus || "").toUpperCase();

  if (status === "PENDING" || status === "RECEIVED") {
    return "RECEIVED";
  }

  if (status === "PREPARING") return "PREPARING";
  if (status === "READY") return "READY";

  if (status === "SERVED" || status === "COMPLETED") {
    return "COMPLETED";
  }

  if (status === "CANCELLED") return "CANCELLED";

  return "UNKNOWN";
}

// =====================================================
// MAP API ORDERS
// =====================================================

function mapErpOrder(row) {
  const orderNo = row.order_no || row.order_id || row.name;

  // The kitchen endpoint is expected to return paid orders only.
  // Explicit unpaid or cancelled orders are still rejected.

  const paymentStatus = String(
    row.payment_status || ""
  ).toUpperCase();

  return {
    order_id: orderNo,
    order_no: orderNo,

    is_approved: row.is_approved !== false,

    payment_status: paymentStatus,

    fulfillment_status: normalizeStatus(
      row.fulfillment_status || row.remarks
    ),

    created_at: row.created_at || row.creation,

    items: Array.isArray(row.items)
      ? row.items.map(item => ({
          name:
            item.item_name ||
            item.name ||
            item.item_code ||
            "Unknown Item",

          qty: Number(item.qty) || 0
        }))
      : []
  };
}

// =====================================================
// FILTER ACTIVE KITCHEN ORDERS
// =====================================================

function getVisibleOrders(list) {
  return list
    .filter(order =>
      order.order_no &&
      order.is_approved &&
      (
        order.payment_status === "PAID" ||
        order.payment_status === ""
      ) &&
      [
        "RECEIVED",
        "PREPARING",
        "READY"
      ].includes(order.fulfillment_status)
    )
    .sort(
      (a, b) =>
        new Date(a.created_at) -
        new Date(b.created_at)
    );
}

// =====================================================
// FETCH LIVE KITCHEN ORDERS THROUGH KONG
// =====================================================

async function fetchKitchenQueue(showLoading = false) {
  if (!KDS_ENABLED) {
    renderQueue();
    return;
  }

  if (isFetching || isUpdating) return;

  isFetching = true;

  const queueEl = document.getElementById("queue");

  if (showLoading && queueEl) {
    queueEl.innerHTML = "<p>Loading kitchen orders...</p>";
  }

  const endpoint = buildKongUrl(kongQueuePath);

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();

    let rawOrders;

    if (Array.isArray(data)) {
      rawOrders = data;
    } else if (Array.isArray(data.orders)) {
      rawOrders = data.orders;
    } else if (Array.isArray(data.message?.orders)) {
      rawOrders = data.message.orders;
    } else {
      throw new Error("Invalid kitchen API response");
    }

    orders = rawOrders.map(mapErpOrder);

    kongConnected = true;

    kongStatusDetail =
      `Connected | ${getVisibleOrders(orders).length} active orders`;

    console.log("Kitchen queue refreshed:", getVisibleOrders(orders).length, "active orders");

  } catch (error) {
    kongConnected = false;

    kongStatusDetail =
      "Connection failed: " + error.message;

    console.error("Kitchen API error:", error);

  } finally {
    isFetching = false;

    syncKongUi();
    renderQueue();
  }
}

// =====================================================
// UPDATE PREPARING / READY STATUS
// =====================================================

async function setFulfillmentStatus(orderId, nextUiStatus) {
  if (!KDS_ENABLED || !kongConnected || isUpdating || isFetching) {
    return;
  }

  const order = orders.find(
    item => item.order_id === orderId
  );

  if (!order) {
    alert("Order not found.");
    return;
  }

  const status = String(nextUiStatus).toUpperCase();

  if (!["PREPARING", "READY"].includes(status)) {
    return;
  }

  if (
    status === "PREPARING" &&
    order.fulfillment_status !== "RECEIVED"
  ) {
    return;
  }

  if (
    status === "READY" &&
    order.fulfillment_status !== "PREPARING"
  ) {
    return;
  }

  const endpoint = buildKongUrl(
    `/api/v1/orders/${encodeURIComponent(order.order_no)}/${status.toLowerCase()}`
  );

  isUpdating = true;

  renderQueue();

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "omit",
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const updatedOrder = await response.json();

    const confirmedStatus = normalizeStatus(
      updatedOrder.fulfillment_status || updatedOrder.order?.fulfillment_status || updatedOrder.message?.fulfillment_status
    );

    if (confirmedStatus !== status) {
      throw new Error("Backend did not confirm the requested status.");
    }

    orders = orders.map(item =>
      item.order_id === orderId
        ? {
            ...item,
            fulfillment_status: confirmedStatus
          }
        : item
    );

    kongStatusDetail =
      `Order ${order.order_no} marked ${confirmedStatus}`;

    console.log("Order status updated:", confirmedStatus);

  } catch (error) {
    console.error("Status update failed:", error);

    alert(
      "Unable to update order status.\n" +
      error.message
    );

  } finally {
    isUpdating = false;

    syncKongUi();
    renderQueue();

    await fetchKitchenQueue(false);
  }
}

// =====================================================
// RENDER KITCHEN ORDER CARDS
// =====================================================

function renderQueue() {
  for (const status of ["RECEIVED", "PREPARING", "READY"]) {
    const count = document.getElementById("count-" + status.toLowerCase());
    if (count) count.textContent = KDS_ENABLED && kongConnected ? getVisibleOrders(orders).filter(o => o.fulfillment_status === status).length : "—";
  }
  const queueEl = document.getElementById("queue");
  const bannerEl = document.getElementById("status-banner");

  if (!queueEl) return;

  syncToggleUi();
  syncKongUi();

  if (!KDS_ENABLED) {
    if (bannerEl) {
      bannerEl.textContent = "Kitchen Display: OFF";
    }

    queueEl.innerHTML = `
      <p>
        Kitchen Display is currently OFF.
        Turn on the switch to receive orders.
      </p>
    `;

    return;
  }

  if (bannerEl) {
    bannerEl.textContent = kongConnected
      ? "Kitchen Display: ON (Live Orders)"
      : "Kitchen Display: ON (Disconnected)";
  }

  if (!kongConnected && orders.length === 0) {
    queueEl.innerHTML = `
      <p>
        Unable to connect to Kong Gateway.
        Check the gateway URL and network connection.
      </p>
    `;

    return;
  }

  const visibleOrders = getVisibleOrders(orders);


  if (visibleOrders.length === 0) {
    queueEl.innerHTML = `
      <p>No paid orders in the kitchen queue.</p>
    `;

    return;
  }

  queueEl.innerHTML = visibleOrders
    .map(order => {
      const status = order.fulfillment_status;

      const badgeClass =
        status === "READY"
          ? "ready"
          : status === "PREPARING"
          ? "preparing"
          : "";

      const timeLabel = order.created_at && Number.isFinite(Date.parse(order.created_at))
        ? new Date(order.created_at).toLocaleTimeString(
            "en-PH",
            {
              timeZone: "Asia/Manila",
              hour: "2-digit",
              minute: "2-digit"
            }
          )
        : "--:--";

      const itemsHtml = order.items
        .map(item => `
          <li>
            ${escapeHtml(item.qty)}x
            ${escapeHtml(item.name)}
          </li>
        `)
        .join("");

      const preparingDisabled =
        status !== "RECEIVED" ||
        !kongConnected ||
        isUpdating ||
        isFetching;

      const readyDisabled =
        status !== "PREPARING" ||
        !kongConnected ||
        isUpdating ||
        isFetching;

      return `
        <article class="order-card">

          <div class="order-top">

            <strong>
              #${escapeHtml(order.order_no)}
            </strong>

            <span class="badge ${badgeClass}">
              ${escapeHtml(status)}
            </span>

          </div>

          <small>
            Order Time: ${escapeHtml(timeLabel)}
          </small>

          <ul class="item-list">
            ${itemsHtml}
          </ul>

          <div class="actions">

            <button
              type="button"
              data-order-id="${escapeHtml(order.order_id)}"
              data-status="PREPARING"
              ${preparingDisabled ? "disabled" : ""}
            >
              Mark Preparing
            </button>

            <button
              type="button"
              data-order-id="${escapeHtml(order.order_id)}"
              data-status="READY"
              ${readyDisabled ? "disabled" : ""}
            >
              Mark Ready
            </button>

          </div>

        </article>
      `;
    })
    .join("");

  if (!kongConnected) {
    queueEl.insertAdjacentHTML(
      "afterbegin",
      "<p>Disconnected. Showing last received orders.</p>"
    );
  }
}

// =====================================================
// INITIALIZE WEBSITE
// =====================================================

function initializeKDS() {
  const toggleInput = document.getElementById("kds-toggle");
  const connectBtn = document.getElementById("kong-connect-btn");
  const queueEl = document.getElementById("queue");

  if (toggleInput) {
    toggleInput.addEventListener("change", event => {
      setKdsEnabled(event.target.checked);
    });
  }

  if (connectBtn) {
    connectBtn.addEventListener("click", () => {
      if (isFetching || isUpdating) return;

      const urlInput =
        document.getElementById("kong-url-input");

      const pathInput =
        document.getElementById("kong-path-input");

      kongBaseUrl =
        urlInput?.value.trim() || DEFAULT_KONG_URL;

      kongQueuePath =
        pathInput?.value.trim() || DEFAULT_KONG_PATH;

      localStorage.setItem(
        STORAGE_KEY_KONG_URL,
        kongBaseUrl
      );

      localStorage.setItem(
        STORAGE_KEY_KONG_PATH,
        kongQueuePath
      );

      orders = [];
      kongConnected = false;

      fetchKitchenQueue(true);
    });
  }

  if (queueEl) {
    queueEl.addEventListener("click", event => {
      const button = event.target.closest(
        "button[data-order-id][data-status]"
      );

      if (!button || button.disabled || isFetching) return;

      setFulfillmentStatus(
        button.dataset.orderId,
        button.dataset.status
      );
    });
  }

  document.getElementById("refresh-orders")?.addEventListener("click", () => fetchKitchenQueue(true));
  syncKongUi();
  syncToggleUi();

  fetchKitchenQueue(true);

  setInterval(() => {
    fetchKitchenQueue(false);
  }, POLL_INTERVAL_MS);
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeKDS
  );
} else {
  initializeKDS();
}