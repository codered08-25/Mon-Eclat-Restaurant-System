
/* MON ECLAT CASHIER MICROSERVICE */

let token = "";
let order = null;
let paymentKey = null;
let paymentPending = false;
let paymentUnverified = false;
let paymentMethod = "cash";
let selectingOrder = false;
let receiptOrder = null;
let loginPending = false;

const PAYMENT_ENABLED = true;

const LOCK_KEY = "moneclat_unverified_payment";

const el = id => document.getElementById(id);

/* GCASH AND MARIBANK ONLY */

const PAYMENT_QR_CODES = {

    GCash: {
        image: "images/gcash-demo.png",
        name: "GCash Payment",
        color: "#007dfe",
        button: "gcashButton"
    },

    MariBank: {
        image: "images/maribank-demo.png",
        name: "MariBank Payment",
        color: "#ef6b24",
        button: "maribankButton"
    }

};

/* PERSISTENT PAYMENT LOCK */

function readPaymentLock() {
    const raw = localStorage.getItem(LOCK_KEY);
    if (!raw) return null;
    const lock = JSON.parse(raw);
    if (!lock || typeof lock.id !== "string" || !lock.id ||
        typeof lock.key !== "string" || !lock.key ||
        !Number.isFinite(Number(lock.amount)) || Number(lock.amount) <= 0) {
        throw new Error("Invalid payment lock. Ask Member 1 to reconcile.");
    }
    // Older versions only supported cash.
    const method = lock.method ?? "Cash";
    const reference = normalizeReference(lock.reference);
    if (!["Cash", "GCash", "MariBank"].includes(method) ||
        (method === "Cash" ? reference !== "" : !validReference(reference))) {
        throw new Error("Invalid payment lock. Ask Member 1 to reconcile.");
    }
    return {...lock, method, reference};
}

function savePaymentLock(id, key, amount, method, reference) {
    localStorage.setItem(LOCK_KEY, JSON.stringify({
        id, key, amount, method, reference
    }));
}

function clearPaymentLock() {

    localStorage.removeItem(LOCK_KEY);

}

/* FORMATTING */

function money(value) {

    return new Intl.NumberFormat("en-PH", {

        style: "currency",
        currency: "PHP"

    }).format(Number(value) || 0);

}

function escapeHTML(value) {

    return String(value ?? "").replace(

        /[&<>"']/g,

        char => ({

            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"

        }[char])

    );

}

function paymentStatus(value) {

    return String(value || "UNKNOWN")
        .trim()
        .toUpperCase();

}

function eligibleOrder(item) {
    return !!item &&
        paymentStatus(item.payment_status) === "PENDING" &&
        paymentStatus(item.fulfillment_status) === "RECEIVED" &&
        (!item.erp_status || paymentStatus(item.erp_status) === "DRAFT");
}

function normalizeReference(value) {
    return String(value ?? "").trim().toUpperCase();
}

function validReference(value) {
    return /^[A-Z0-9-]{6,100}$/.test(value);
}

function validMoney(value) {
    return Number.isFinite(value) && value >= 0 &&
        Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
}

function onlineReady() {
    return Object.hasOwn(PAYMENT_QR_CODES, el("onlineProvider").value) &&
        !el("paymentQR").hidden &&
        validReference(normalizeReference(el("onlineReference").value));
}

async function verifiedReceipt(lock) {
    const current = await request("/orders/" + encodeURIComponent(lock.id));
    if (current.order_no !== lock.id ||
        paymentStatus(current.payment_status) !== "PAID" ||
        current.total == null || Number(current.total) !== Number(lock.amount)) {
        throw new Error("Order payment status or amount is unverified.");
    }
    const receipt = await request("/receipts/" + encodeURIComponent(lock.id));
    if (receipt.order_no !== lock.id ||
        paymentStatus(receipt.payment_status) !== "PAID" ||
        receipt.total == null || Number(receipt.total) !== Number(lock.amount) ||
        receipt.payment_method !== lock.method ||
        normalizeReference(receipt.reference_number) !== lock.reference ||
        !receipt.receipt_no || !receipt.payment_entry) {
        throw new Error("Receipt does not match the submitted payment.");
    }
    return current;
}

// Only these explicit backend validation responses are treated as rejections.
// An unknown error, timeout, or conflicting receipt leaves the lock intact.
const DEFINITE_REJECTIONS = {
    "Cashier verification required": 400,
    "Invalid transaction reference": 400,
    "Incorrect payment amount": 400,
    "Invalid payment amount": 400,
    "Invalid payment method": 400,
    "Transaction reference already used": 409,
    "Invalid payment status": 409,
    "Invalid fulfillment status": 409,
    "Order is not a draft": 409
};

/* API CONNECTION */

async function request(
    url,
    method = "GET",
    body,
    key
) {

    const headers = {

        "Content-Type": "application/json"

    };

    if (token) {

        headers.Authorization =
            "Bearer " + token;

    }

    if (key) {

        headers["Idempotency-Key"] = key;

    }

    const response = await fetch(url, {

        method,

        headers,

        cache: "no-store",

        body: body !== undefined
            ? JSON.stringify(body)
            : undefined

    });

    const text = await response.text();

    let data;

    try {

        data = JSON.parse(text);

    } catch {

        throw new Error(
            "Invalid server response."
        );

    }

    if (!response.ok) {

        if (response.status === 401 && token) {

            token = "";

            order = null;

            receiptOrder = null;

            el("loginSection").hidden = false;

            el("sessionStatus").textContent =
                "Session expired";

            el("orders").textContent =
                "Please log in again.";

            el("orderDetails").textContent =
                "No order selected.";

            el("receipt").textContent =
                "No receipt selected.";

            el("sales").textContent =
                "No sales report loaded.";

            el("totalOrders").textContent = "0";

            el("pendingOrders").textContent = "0";

            el("paidOrders").textContent = "0";

            el("total").textContent = "0.00";

            el("cash").value = "";

            resetPaymentQR();

            calculateChange();

        }

        const error = new Error(
            data.error ||
            (typeof data.detail === "string"
                ? data.detail
                : `Request failed (${response.status})`)
        );
        error.status = response.status;
        throw error;

    }

    return data;

}

async function fetchOrders() {

    const data = await request("/orders");

    if (!Array.isArray(data.orders)) {

        throw new Error(
            "Invalid orders response."
        );

    }

    return data.orders;

}

/* LOGIN */

async function login() {

    if (loginPending) return;

    loginPending = true;

    try {

        const username =
            el("username").value.trim();

        const password =
            el("password").value;

        if (!username || !password) {

            return alert(
                "Enter username and password."
            );

        }

        const data = await request(

            "/auth/login",

            "POST",

            { username, password }

        );

        if (!data.token) {

            throw new Error(
                "Missing login token."
            );

        }

        token = data.token;

        el("password").value = "";

        el("sessionStatus").textContent =
            "Logged in: " + username;

        el("loginSection").hidden = true;

        await loadOrders();

        const locked = readPaymentLock();

        if (locked) {

            paymentUnverified = true;

            paymentKey = locked.key;

            el("orderId").value = locked.id;

            await getOrder();

        }

        calculateChange();

    } catch (error) {

        alert(error.message);

    } finally {

        loginPending = false;

        calculateChange();

    }

}

/* LOAD CUSTOMER ORDERS */

async function loadOrders() {

    if (!token) {

        return alert(
            "Please log in first."
        );

    }

    try {

        const orders = await fetchOrders();

        el("totalOrders").textContent =
            orders.length;

        el("pendingOrders").textContent =
            orders.filter(
                item => eligibleOrder(item)
            ).length;

        el("paidOrders").textContent =
            orders.filter(

                item =>
                    paymentStatus(
                        item.payment_status
                    ) === "PAID"

            ).length;

        const container = el("orders");

        container.replaceChildren();

        if (!orders.length) {

            container.textContent =
                "No customer orders.";

            return;

        }

        orders.forEach(item => {

            const id = String(
                item.order_no || ""
            );

            const status = paymentStatus(
                item.payment_status
            );

            const card =
                document.createElement("article");

            card.className = "order-card";

            card.innerHTML = `

                <div class="order-icon">📋</div>

                <h3 class="order-number">
                    Order #${escapeHTML(id.split("-").pop())}
                </h3>

                <p>
                    ${escapeHTML(item.customer || "Customer")}
                </p>

                <p>
                    ${escapeHTML(item.date || "")}
                </p>

                <div>

                    <span class="status ${
                        status === "PAID"
                            ? "paid"
                            : "pending"
                    }">

                        ${escapeHTML(status)}

                    </span>

                </div>

                <p>
                    ${escapeHTML(item.fulfillment_status || "")}
                </p>

                <div class="order-price">

                    ${money(item.total)}

                </div>

            `;

            const button =
                document.createElement("button");

            button.textContent = "View Order";

            button.addEventListener(

                "click",

                async () => {

                    if (
                        paymentPending ||
                        selectingOrder
                    ) return;

                    el("orderId").value = id;

                    await getOrder();

                    el("paymentSection")
                        .scrollIntoView({
                            behavior: "smooth"
                        });

                }

            );

            card.appendChild(button);

            container.appendChild(card);

        });

    } catch (error) {

        alert(error.message);

    }

}

/* SELECT ORDER */

async function getOrder() {

    if (paymentPending || selectingOrder) return;

    if (!token) {

        return alert(
            "Please log in first."
        );

    }

    const id = el("orderId").value.trim();

    if (!id) {

        return alert(
            "Enter an Order ID."
        );

    }

    try {

        const locked = readPaymentLock();

        if (locked && locked.id !== id) {

            return alert(
                "Verify the previous payment first."
            );

        }

        if (
            paymentUnverified &&
            !locked &&
            order?.id !== id
        ) {

            return alert(
                "Verify the previous payment first."
            );

        }

        selectingOrder = true;

        resetPaymentQR();

        calculateChange();

        const data = await request(

            "/orders/" +
            encodeURIComponent(id)

        );

        if (

            data.order_no !== id ||

            data.total == null ||

            !Number.isFinite(Number(data.total)) ||

            Number(data.total) < 0

        ) {

            throw new Error(
                "Invalid order response."
            );

        }

        const orders = await fetchOrders();

        const summary = orders.find(

            item => item.order_no === id

        );

        if (!summary) {

            throw new Error(
                "Order not found."
            );

        }

        if (

            summary.total == null ||

            !Number.isFinite(Number(summary.total)) ||

            Number(summary.total) !== Number(data.total)

        ) {

            throw new Error(
                "Order total changed. Reload the order."
            );

        }

        order = {

            ...data,
            ...summary,

            id,

            payment_status: paymentStatus(

                summary.payment_status ||
                data.payment_status

            ),

            items: Array.isArray(data.items)
                ? data.items
                : []

        };

        if (locked) {
            paymentUnverified = true;
            paymentKey = locked.key;
            if (order.payment_status === "PAID") {
                try {
                    await verifiedReceipt(locked);
                    clearPaymentLock();
                    paymentUnverified = false;
                    paymentKey = null;
                } catch {
                    // Keep the lock if the server receipt cannot prove this payment.
                }
            }
        }

        if (
            !paymentUnverified &&
            !readPaymentLock()
        ) {

            paymentKey = null;

        }

        receiptOrder = null;

        el("receipt").textContent =
            "No receipt selected.";

        el("total").textContent =
            Number(order.total).toFixed(2);

        el("cash").value = "";

        resetPaymentQR();

        el("paymentMessage").textContent =

            paymentUnverified || readPaymentLock()

                ? "Payment unverified. Check ERPNext before retrying."

                : "";

        renderOrderDetails();

    } catch (error) {

        if (!paymentUnverified) {

            order = null;

            receiptOrder = null;

            el("total").textContent = "0.00";

            el("cash").value = "";

            el("orderDetails").textContent =
                "No valid order selected.";

            el("receipt").textContent =
                "No receipt selected.";

            resetPaymentQR();

        }

        alert(error.message);

    } finally {

        selectingOrder = false;

        calculateChange();

    }

}

/* ORDER DETAILS */

function renderOrderDetails() {

    if (!order) return;

    el("orderDetails").innerHTML = `

        <h3>${escapeHTML(order.id)}</h3>

        <p>
            Customer:
            ${escapeHTML(order.customer)}
        </p>

        <p>
            Payment Status:
            ${escapeHTML(order.payment_status)}
        </p>

        <p>
            Order Status:
            ${escapeHTML(order.fulfillment_status || "")}
        </p>

        <div class="table-wrap">

            <table>

                <thead>

                    <tr>
                        <th>Item</th>
                        <th>Quantity</th>
                        <th>Amount</th>
                    </tr>

                </thead>

                <tbody>

                    ${(order.items || []).map(item => `

                        <tr>

                            <td>

                                ${escapeHTML(
                                    item.item_name ||
                                    item.item_code
                                )}

                            </td>

                            <td>
                                ${escapeHTML(item.qty)}
                            </td>

                            <td>

                                ${money(
                                    item.amount ??
                                    Number(item.qty) *
                                    Number(item.price ?? item.rate)
                                )}

                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

        <h3>Total: ${money(order.total)}</h3>

    `;

}

/* SELECT PAYMENT METHOD */

function selectPaymentMethod(method) {

    if (

        paymentPending ||

        paymentUnverified ||

        selectingOrder

    ) {

        return alert(
            "Verify the current transaction first."
        );

    }

    if (

        method !== "cash" &&

        method !== "online"

    ) return;

    paymentMethod = method;

    const isCash = method === "cash";

    el("cashMethod").classList.toggle(
        "active",
        isCash
    );

    el("onlineMethod").classList.toggle(
        "active",
        !isCash
    );

    el("cashFields").hidden = !isCash;

    el("onlineFields").hidden = isCash;

    el("cash").value = "";

    el("change").textContent = "0.00";

    resetPaymentQR();

    el("payButton").textContent =

        isCash

            ? "Confirm Cash Payment"

            : "Confirm Online Payment";

    el("paymentMessage").textContent =

        isCash

            ? ""

            : "Select a provider and verify the received payment.";

    calculateChange();

}

/* SELECT GCASH OR MARIBANK */

function selectProvider(provider) {

    if (

        !token ||

        !order ||

        paymentMethod !== "online" ||

        paymentPending ||

        paymentUnverified ||

        selectingOrder ||

        !eligibleOrder(order)

    ) {

        return alert(
            "Select an eligible unpaid order first."
        );

    }

    if (

        !Object.hasOwn(
            PAYMENT_QR_CODES,
            provider
        )

    ) return;

    resetPaymentQR();

    el("onlineProvider").value = provider;

    const selected = PAYMENT_QR_CODES[provider];

    el(selected.button)
        .classList.add("active");

    updatePaymentQR();

}

/* DISPLAY QR CODE */

function updatePaymentQR() {

    const provider =
        el("onlineProvider").value;

    const selected =
        PAYMENT_QR_CODES[provider];

    const total =
        Number(order?.total || 0);

    if (

        !selected ||

        !token ||

        !eligibleOrder(order) ||

        paymentMethod !== "online" ||

        paymentPending ||

        paymentUnverified ||

        selectingOrder ||

        !Number.isFinite(total) ||

        total <= 0

    ) {

        resetPaymentQR();

        return;

    }

    el("qrContainer").hidden = false;

    el("qrProvider").textContent =
        selected.name;

    el("qrProvider").style.color =
        selected.color;

    el("qrContainer").style.borderColor =
        selected.color;

    el("qrAmount").textContent =
        total.toFixed(2);

    el("onlineAmount").value =
        total.toFixed(2);

    el("qrInstructions").textContent =
        "Demo image only (not a payment QR). Use simulated references and confirm test payments only.";

    el("qrPlaceholder").hidden = false;

    el("qrPlaceholder").textContent =
        "Loading QR image...";

    const image = el("paymentQR");

    image.hidden = true;

    const selectedOrderId = order.id;

    image.onload = function () {

        if (

            el("onlineProvider").value === provider &&

            order?.id === selectedOrderId &&

            paymentMethod === "online" &&

            !el("qrContainer").hidden

        ) {

            image.hidden = false;

            el("qrPlaceholder").hidden = true;
            calculateChange();
        }
    };

    image.onerror = function () {

        image.hidden = true;

        el("qrPlaceholder").hidden = false;

        el("qrPlaceholder").textContent =

            selected.name +

            " QR image not found. Check public/images.";
        resetVerification();
    };

    image.src = selected.image;
    calculateChange();
}

/* RESET QR DISPLAY */

function resetPaymentQR() {

    const image = el("paymentQR");

    image.onload = null;

    image.onerror = null;

    image.hidden = true;

    image.removeAttribute("src");

    el("qrContainer").hidden = true;

    el("qrPlaceholder").hidden = false;

    el("onlineProvider").value = "";

    el("onlineReference").value = "";

    el("paymentVerified").checked = false;

    Object.values(PAYMENT_QR_CODES)
        .forEach(provider => {

            el(provider.button)
                .classList.remove("active");

        });

}

function resetVerification() {

    el("paymentVerified").checked = false;

    calculateChange();

}

/* AUTOMATIC CHANGE */

function calculateChange() {
    const cashInput = el("cash").value.trim();
    const cash = Number(cashInput);
    const total = Number(order?.total || 0);
    const validCash = cashInput !== "" && validMoney(cash);
    const change = paymentMethod === "cash" && validCash && order
        ? Math.max(0, cash - total) : 0;

    el("change").textContent = change.toFixed(2);
    el("onlineAmount").value = Number.isFinite(total) ? total.toFixed(2) : "0.00";

    let hasLock = true;
    try {
        hasLock = Boolean(readPaymentLock());
    } catch {
        // Fail closed when browser storage is unavailable.
    }

    const busy = paymentPending || selectingOrder || paymentUnverified || hasLock;
    const ready = PAYMENT_ENABLED && token && eligibleOrder(order) &&
        validMoney(total) && total > 0 && !busy;
    const referenceReady = paymentMethod === "online" && onlineReady();

    el("paymentVerified").disabled = !ready || !referenceReady;
    if (!referenceReady || (!ready && !paymentPending)) {
        el("paymentVerified").checked = false;
    }

    el("payButton").disabled = !(ready && (
        paymentMethod === "cash" ? validCash && cash >= total :
        referenceReady && el("paymentVerified").checked
    ));

    el("cashMethod").disabled = busy;
    el("onlineMethod").disabled = busy;
    el("cash").disabled = busy;
    el("onlineReference").disabled = busy;
    Object.values(PAYMENT_QR_CODES).forEach(provider => {
        el(provider.button).disabled = busy;
    });
}

/* PROCESS CASH OR MANUALLY VERIFIED ONLINE PAYMENT */

async function pay() {
    if (paymentPending || selectingOrder) return;
    if (!PAYMENT_ENABLED || !token || !eligibleOrder(order)) {
        return alert("Log in and select an eligible unpaid order.");
    }

    try {
        if (paymentUnverified || readPaymentLock()) {
            return alert("Previous payment requires verification. Do not retry.");
        }
    } catch {
        return alert("Payment storage unavailable. Payment disabled.");
    }

    const id = order.id;
    const total = Number(order.total);
    const cash = Number(el("cash").value);
    const isCash = paymentMethod === "cash";
    const method = isCash ? "Cash" : el("onlineProvider").value;
    const reference = isCash ? "" : normalizeReference(el("onlineReference").value);
    const manuallyVerified = !isCash && el("paymentVerified").checked;

    if (!validMoney(total) || total <= 0) {
        return alert("Invalid order total.");
    }
    if (isCash && (el("cash").value.trim() === "" || !validMoney(cash) || cash < total)) {
        return alert("Invalid or insufficient cash.");
    }
    if (!isCash && (!onlineReady() || !manuallyVerified)) {
        return alert("Select a provider, enter the reference and verify the payment first.");
    }
    const details = isCash
        ? "Cash: " + money(cash) + "\nChange: " + money(cash - total)
        : "Reference: " + reference + "\nManual cashier confirmation (not a provider API check).";
    if (!confirm("Confirm " + method + " payment?\n\nOrder: " + id +
        "\nTotal: " + money(total) + "\n" + details)) return;

    paymentPending = true;
    calculateChange();
    el("paymentMessage").textContent = "Processing payment...";
    let payloadLock = null;

    try {
        const current = await request("/orders/" + encodeURIComponent(id));
        if (current.order_no !== id || !eligibleOrder(current) ||
            Number(current.total) !== total) {
            throw new Error("Order changed. Reload before payment.");
        }
        if (readPaymentLock()) {
            throw new Error("Another payment requires verification.");
        }
        paymentKey = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
        savePaymentLock(id, paymentKey, total, method, reference);
        payloadLock = {id, key: paymentKey, amount: total, method, reference};
        paymentUnverified = true;

        try {
            await request("/orders/" + encodeURIComponent(id) + "/payment", "POST", {
                amount: total,
                payment_method: method,
                reference_number: reference,
                manually_verified: manuallyVerified
            }, paymentKey);
        } catch (error) {
            if (Object.hasOwn(DEFINITE_REJECTIONS, error.message) &&
                DEFINITE_REJECTIONS[error.message] === error.status) {
                // A known validation rejection plus an unchanged pending order
                // permits correction. Never do this for transport/unknown errors.
                try {
                    const after = await request("/orders/" + encodeURIComponent(id));
                    const stored = readPaymentLock();
                    if (after.order_no === id &&
                        paymentStatus(after.payment_status) === "PENDING" &&
                        paymentStatus(after.erp_status) === "DRAFT" &&
                        Number(after.total) === total &&
                        stored?.key === payloadLock.key) {
                        clearPaymentLock();
                        paymentUnverified = false;
                        paymentKey = null;
                    }
                } catch {
                    // Keep the lock if verification fails.
                }
            }
            throw error;
        }

        const confirmed = await verifiedReceipt(payloadLock);
        if (readPaymentLock()?.key !== payloadLock.key) {
            throw new Error("Payment lock changed. Check ERPNext.");
        }
        order = {...order, ...confirmed, id, payment_status: "PAID"};
        clearPaymentLock();
        paymentUnverified = false;
        paymentKey = null;
        receiptOrder = null;
        resetPaymentQR();
        el("paymentMessage").textContent = isCash
            ? "Payment successful! Change: " + money(cash - total)
            : method + " payment recorded and receipt verified.";
        renderOrderDetails();
        await loadOrders();
        await getReceipt();
    } catch (error) {
        el("paymentMessage").textContent = paymentUnverified
            ? error.message + " Payment unverified. Reload the same order or ask Member 1 to check ERPNext. Do not retry."
            : error.message;
        alert(el("paymentMessage").textContent);
    } finally {
        paymentPending = false;
        calculateChange();
    }
}

/* CUSTOMER RECEIPT */

async function getReceipt() {

    if (!token) {

        return alert(
            "Please log in first."
        );

    }

    try {

        if (!order || selectingOrder || paymentUnverified) {

            return alert(
                "Select an order first."
            );

        }

        if (

            paymentStatus(
                order.payment_status
            ) !== "PAID"

        ) {

            return alert(
                "Payment must be verified first."
            );

        }

        const id = order.id;

        const receipt = await request(

            "/receipts/" +

            encodeURIComponent(id)

        );

        if (

            order?.id !== id ||

            selectingOrder

        ) return;

        if (

            receipt.order_no !== id ||
            receipt.total == null ||
            Number(receipt.total) !== Number(order.total) ||
            !receipt.receipt_no || !receipt.payment_entry ||

            paymentStatus(
                receipt.payment_status
            ) !== "PAID"

        ) {

            throw new Error(
                "Invalid receipt response."
            );

        }

        el("receipt").innerHTML = `

            <h2>MON ÉCLAT</h2>

            <p style="text-align:center">
                Customer Transaction Receipt
            </p>

            <hr>

            <p>
                Receipt No:
                ${escapeHTML(receipt.receipt_no)}
            </p>

            <p>
                Order No:
                ${escapeHTML(receipt.order_no)}
            </p>

            <p>
                Customer:
                ${escapeHTML(receipt.customer)}
            </p>

            <p>
                Date:
                ${escapeHTML(receipt.date)}
            </p>

            <div class="table-wrap">

                <table>

                    <thead>

                        <tr>
                            <th>Item</th>
                            <th>Qty</th>
                            <th>Amount</th>
                        </tr>

                    </thead>

                    <tbody>

                        ${(receipt.items || []).map(item => `

                            <tr>

                                <td>
                                    ${escapeHTML(item.item_name)}
                                </td>

                                <td>
                                    ${escapeHTML(item.qty)}
                                </td>

                                <td>
                                    ${money(item.amount)}
                                </td>

                            </tr>

                        `).join("")}

                    </tbody>

                </table>

            </div>

            <hr>

            <h3>
                Total: ${money(receipt.total)}
            </h3>

            <p>
                Payment Status:
                ${escapeHTML(receipt.payment_status)}
            </p>
            <p>Payment Method: ${escapeHTML(receipt.payment_method || "Not recorded")}</p>
            ${receipt.reference_number ? `<p>Reference: ${escapeHTML(receipt.reference_number)}</p>` : ""}
            <p>Payment Entry: ${escapeHTML(receipt.payment_entry || "")}</p>

            <hr>

            <p style="text-align:center">
                Thank you for visiting Mon Éclat!
            </p>

        `;

        receiptOrder = id;

    } catch (error) {

        receiptOrder = null;

        alert(error.message);

    }

}

/* PRINT RECEIPT */

function printReceipt() {

    if (!token) {

        return alert(
            "Please log in first."
        );

    }

    if (

        !order ||

        selectingOrder ||

        paymentStatus(
            order.payment_status
        ) !== "PAID" ||

        paymentUnverified ||
        receiptOrder !== order.id

    ) {

        return alert(
            "Load a valid paid receipt first."
        );

    }

    window.print();

}

/* SALES REPORT */

async function getReports() {

    if (!token) {

        return alert(
            "Please log in first."
        );

    }

    try {

        const reports = await request(
            "/reports/sales"
        );

        el("output").textContent = "";

        el("sales").innerHTML = `

            <h2>
                Total Sales:
                ${money(reports.total_sales)}
            </h2>

            <p>
                Total Transactions:
                ${escapeHTML(reports.total_transactions)}
            </p>

            <div class="table-wrap">

                <table>

                    <thead>

                        <tr>
                            <th>Order Number</th>
                            <th>Customer</th>
                            <th>Date</th>
                            <th>Method</th>
                            <th>Reference</th>
                            <th>Total</th>
                        </tr>

                    </thead>

                    <tbody>

                        ${(reports.transactions || []).map(item => `

                            <tr>

                                <td>
                                    ${escapeHTML(item.order_no)}
                                </td>

                                <td>
                                    ${escapeHTML(item.customer)}
                                </td>

                                <td>
                                    ${escapeHTML(item.date)}
                                </td>
                                <td>${escapeHTML(item.payment_method || "Not recorded")}</td>
                                <td>${escapeHTML(item.reference_number || "N/A")}</td>
                                <td>
                                    ${money(item.total)}
                                </td>

                            </tr>

                        `).join("")}

                    </tbody>

                </table>

            </div>

        `;

    } catch (error) {

        alert(error.message);

    }

}

/* INITIALIZE INTERFACE */

document.addEventListener(

    "DOMContentLoaded",

    () => {

        el("sessionStatus").textContent =
            "Not logged in";

        el("payButton").disabled = true;

        selectPaymentMethod("cash");

        try {

            const locked = readPaymentLock();

            if (locked) {

                paymentUnverified = true;

                paymentKey = locked.key;

                el("orderId").value = locked.id;

                el("paymentMessage").textContent =

                    "Previous payment requires verification. Log in to check.";

            }

        } catch {

            el("paymentMessage").textContent =

                "Payment storage unavailable. Payment is disabled.";

        }

        calculateChange();

    }

);

window.addEventListener("storage", event => {
    if (event.key === LOCK_KEY || event.key === null) {
        if (!paymentPending) {
            try {
                const locked = readPaymentLock();
                if (locked) {
                    paymentUnverified = true;
                    paymentKey = locked.key;
                    el("orderId").value = locked.id;
                    el("paymentMessage").textContent =
                        "Payment requires verification. Reload the indicated order.";
                } else if (paymentUnverified) {
                    // Reload from the server before using this tab again.
                    order = null;
                    paymentUnverified = false;
                    paymentKey = null;
                    receiptOrder = null;
                    el("orderDetails").textContent = "Reload the order to check payment status.";
                    el("receipt").textContent = "No receipt selected.";
                    el("total").textContent = "0.00";
                    resetPaymentQR();
                }
            } catch {
                paymentUnverified = true;
            }
        }
        calculateChange();
    }
});
