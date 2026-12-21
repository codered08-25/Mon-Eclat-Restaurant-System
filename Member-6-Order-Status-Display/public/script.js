
const preparing = document.getElementById("preparing-orders");
const ready = document.getElementById("ready-orders");
const connection = document.getElementById("connection");
const soundButton = document.getElementById("sound-button");

// ========================================
// VOICE ANNOUNCEMENT SETTINGS
// ========================================

const REPEAT_COUNT = 2;
const REPEAT_DELAY = 2000;
const POLL_INTERVAL = 3000;

let soundEnabled = false;
let firstSuccessfulLoad = true;
let connected = false;
let speaking = false;
let speechSession = 0;
let repeatTimer = null;

const announcedOrders = new Set();
const pendingAnnouncements = new Set();

let currentReadyOrders = new Set();

// ========================================
// SPEECH FUNCTION
// ========================================

function speak(message, callback) {

    const voice = new SpeechSynthesisUtterance(message);

    voice.lang = "en-US";
    voice.rate = 0.85;
    voice.pitch = 1;
    voice.volume = 1;

    voice.onend = () => callback(true);
    voice.onerror = () => callback(false);

    window.speechSynthesis.speak(voice);
}

// ========================================
// DOUBLE VOICE ANNOUNCEMENT
// ========================================

function speakRepeatedly(message, isValid, onComplete) {

    const session = speechSession;
    let count = 0;

    function playNext() {

        if (session !== speechSession) return;

        if (!soundEnabled || !isValid()) {
            onComplete(false);
            return;
        }

        speak(message, success => {

            if (session !== speechSession) return;

            if (!success) {
                onComplete(false);
                return;
            }

            count++;

            if (count >= REPEAT_COUNT) {
                onComplete(true);
                return;
            }

            repeatTimer = setTimeout(() => {

                repeatTimer = null;
                playNext();

            }, REPEAT_DELAY);
        });
    }

    playNext();
}

// ========================================
// ORDER ANNOUNCEMENT QUEUE
// ========================================

function processAnnouncements() {

    if (!soundEnabled || !connected || speaking) return;

    const orderNo = [...pendingAnnouncements].find(
        id => currentReadyOrders.has(id) &&
              !announcedOrders.has(id)
    );

    if (!orderNo) return;

    speaking = true;

    const shortOrderNo = orderNo.split("-").pop();

    const spokenNumber = /^\d+$/.test(shortOrderNo)
        ? String(Number(shortOrderNo))
        : shortOrderNo;

    const message =
        `Attention please. Order number ${spokenNumber}, ` +
        `your order is ready for pickup. Thank you.`;

    // Prevent duplicate announcements during polling.
    announcedOrders.add(orderNo);
    pendingAnnouncements.delete(orderNo);

    speakRepeatedly(
        message,

        () => connected &&
              currentReadyOrders.has(orderNo),

        success => {

            speaking = false;

            if (!success) {
                console.warn(
                    "Announcement interrupted:",
                    orderNo
                );
            }

            processAnnouncements();
        }
    );
}

// ========================================
// SOUND BUTTON
// ========================================

soundButton.addEventListener("click", () => {

    if (!("speechSynthesis" in window)) {

        alert(
            "Your browser does not support voice announcements."
        );

        return;
    }

    soundEnabled = !soundEnabled;
    speechSession++;

    clearTimeout(repeatTimer);
    repeatTimer = null;

    window.speechSynthesis.cancel();

    speaking = false;

    soundButton.classList.toggle(
        "active",
        soundEnabled
    );

    if (soundEnabled) {

        soundButton.textContent = "🔊 Sound ON";

        speaking = true;

        // Activation message repeats twice.

        speakRepeatedly(
            "Order announcement system activated.",

            () => true,

            () => {

                speaking = false;
                processAnnouncements();

            }
        );

    } else {

        soundButton.textContent = "🔊 Enable Sound";

    }
});

// ========================================
// ORDER CARDS
// ========================================

function addOrder(container, orderNo) {

    const card = document.createElement("div");

    card.className = "order";

    const fullOrderNo = String(orderNo);

    const shortOrderNo = fullOrderNo.split("-").pop();

    card.title = fullOrderNo;

    const label = document.createElement("span");

    label.className = "order-label";
    label.textContent = "ORDER";

    const number = document.createElement("span");

    number.className = "order-number";
    number.textContent = "#" + shortOrderNo;

    const status = document.createElement("span");

    status.className = "order-status";

    status.textContent = container === ready
        ? "Please collect your order"
        : "Being prepared";

    card.append(label, number, status);

    container.appendChild(card);
}

// ========================================
// EMPTY ORDER DISPLAY
// ========================================

function showEmpty(container, message) {

    const empty = document.createElement("div");

    empty.className = "empty-state";
    empty.textContent = message;

    container.appendChild(empty);
}

// ========================================
// BACKEND API CONNECTION
// ========================================

async function loadOrders() {

    try {

        const response = await fetch("/api/status", {
            cache: "no-store"
        });

        if (!response.ok) {

            throw new Error("Server unavailable");

        }

        const data = await response.json();

        const orders = Array.isArray(data)
            ? data
            : data.orders;

        if (!Array.isArray(orders)) {

            throw new Error("Invalid API response");

        }

        preparing.replaceChildren();
        ready.replaceChildren();

        const latestReadyOrders = new Set();

        orders.forEach(order => {

            const status = String(
                order.fulfillment_status ||
                order.status ||
                ""
            ).toUpperCase();

            const paymentStatus = String(
                order.payment_status || ""
            ).toUpperCase();

            const orderNo = order.order_no || order.id;

            if (!orderNo) return;

            // Hide unpaid orders.

            if (paymentStatus !== "PAID") return;

            const fullOrderNo = String(orderNo);

            // Preparing orders.

            if (
                status === "RECEIVED" ||
                status === "PREPARING"
            ) {

                addOrder(preparing, orderNo);

            }

            // Ready orders.

            if (status === "READY") {

                addOrder(ready, orderNo);

                latestReadyOrders.add(fullOrderNo);

                if (firstSuccessfulLoad) {

                    // Do not announce old ready orders.

                    announcedOrders.add(fullOrderNo);

                } else if (
                    !announcedOrders.has(fullOrderNo)
                ) {

                    pendingAnnouncements.add(fullOrderNo);

                }
            }
        });

        currentReadyOrders = latestReadyOrders;

        // Remove completed or unavailable orders
        // from the announcement queue.

        pendingAnnouncements.forEach(orderNo => {

            if (!currentReadyOrders.has(orderNo)) {

                pendingAnnouncements.delete(orderNo);

            }
        });

        connected = true;
        firstSuccessfulLoad = false;

        if (!preparing.children.length) {

            showEmpty(
                preparing,
                "No orders being prepared"
            );
        }

        if (!ready.children.length) {

            showEmpty(
                ready,
                "No orders ready for pickup"
            );
        }

        connection.textContent = "● Live - Connected";

        connection.style.color = "#386344";

        processAnnouncements();

    } catch (error) {

        connected = false;

        connection.textContent =
            "● Connection lost - Display not current";

        connection.style.color = "#b42318";

        console.error(
            "Order status error:",
            error
        );

    } finally {

        setTimeout(loadOrders, POLL_INTERVAL);

    }
}

loadOrders();

// ========================================
// LIVE CLOCK
// ========================================

function updateClock() {

    const clock = document.getElementById("clock");

    if (clock) {

        clock.textContent = new Date().toLocaleTimeString(
            "en-PH",
            {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hour12: true
            }
        );
    }
}

updateClock();

setInterval(updateClock, 1000);
