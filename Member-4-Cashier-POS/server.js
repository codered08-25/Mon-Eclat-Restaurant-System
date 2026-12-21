
require("dotenv").config();

const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");
const api = require("./api");

const app = express();
const PORT = process.env.PORT || 3004;

const USERNAME = process.env.CASHIER_USERNAME;
const PASSWORD_HASH = process.env.CASHIER_PASSWORD_HASH;
const JWT_SECRET = process.env.JWT_SECRET;

// Cash and cashier-confirmed online payments are enabled.
const PAYMENT_ENABLED = true;

if (
    !USERNAME ||
    !PASSWORD_HASH ||
    !JWT_SECRET ||
    JWT_SECRET.length < 32 ||
    !process.env.CASHIER_API_TOKEN
) {
    console.error("Missing or invalid .env configuration");
    process.exit(1);
}

app.use(express.json({ limit: "16kb" }));

app.use((req, res, next) => {
    console.log(
        new Date().toISOString(),
        req.method,
        req.path
    );
    next();
});

app.use(express.static(path.join(__dirname, "public")));

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "Too many login attempts. Try again later."
    }
});

app.get("/health", (req, res) => {
    res.json({
        restaurant: "Mon Eclat",
        service: "Cashier Microservice",
        member: 4,
        status: "running",
        port: PORT
    });
});

// CASHIER LOGIN
app.post("/auth/login", loginLimiter, async (req, res) => {
    try {
        const { username, password } = req.body || {};

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                error: "Enter valid username and password."
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            PASSWORD_HASH
        );

        if (username !== USERNAME || !validPassword) {
            return res.status(401).json({
                error: "Invalid username or password."
            });
        }

        const token = jwt.sign(
            {
                username: USERNAME,
                role: "cashier"
            },
            JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: "2h",
                issuer: "mon-eclat-cashier",
                audience: "cashier"
            }
        );

        res.set("Cache-Control", "no-store");

        res.json({
            message: "Login successful",
            token,
            username: USERNAME,
            role: "cashier"
        });

    } catch (error) {
        console.error("Login failed");

        res.status(500).json({
            error: "Authentication failed."
        });
    }
});

// VERIFY CASHIER TOKEN
function requireCashier(req, res, next) {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
        return res.status(401).json({
            error: "Please log in first."
        });
    }

    try {
        const token = authorization.slice(7);

        const user = jwt.verify(token, JWT_SECRET, {
            algorithms: ["HS256"],
            issuer: "mon-eclat-cashier",
            audience: "cashier"
        });

        if (
            user.role !== "cashier" ||
            user.username !== USERNAME
        ) {
            return res.status(403).json({
                error: "Access denied."
            });
        }

        req.user = user;
        next();

    } catch (error) {
        res.status(401).json({
            error: "Invalid or expired session. Log in again."
        });
    }
}

// Only return known business validation errors. Keep upstream internals private.
const SAFE_PAYMENT_ERRORS = {
    "Cashier verification required": 400,
    "Invalid transaction reference": 400,
    "Incorrect payment amount": 400,
    "Invalid payment amount": 400,
    "Invalid payment method": 400,
    "Transaction reference already used": 409,
    "Order already paid using another method": 409,
    "Order already paid using another reference": 409,
    "Existing payment requires review": 409,
    "Invalid payment status": 409,
    "Invalid fulfillment status": 409,
    "Order is not a draft": 409
};

// FORWARD REQUESTS TO KONG
function forward(method, url) {
    return async (req, res) => {
        try {
            const endpoint = url.replace(
                ":id",
                encodeURIComponent(req.params.id || "")
            );

            const response = await api.request({
                method,
                url: endpoint,
                data: req.body,
                // ERPNext payment creation can take longer than a normal read.
                timeout: url.endsWith("/payment") ? 75000 :
                    url === "/reports/sales" ? 65000 : 20000,
                headers: {
                    "Idempotency-Key":
                        req.headers["idempotency-key"] || ""
                }
            });

            res.status(response.status).json(response.data);

        } catch (error) {
            console.error(
                "Backend request failed:",
                error.response?.status || error.code
            );

            const status = error.response?.status || 502;
            const detail = error.response?.data?.detail;
            if (url.endsWith("/payment") &&
                typeof detail === "string" &&
                Object.hasOwn(SAFE_PAYMENT_ERRORS, detail) &&
                SAFE_PAYMENT_ERRORS[detail] === status) {
                return res.status(status).json({error: detail});
            }
            // A failed response does not prove a payment was not recorded.
            res.status(status).json({
                error: url.endsWith("/payment")
                    ? "Payment outcome uncertain. Check order status before retrying."
                    : "Backend request failed."
            });
        }
    };
}

// PROTECTED CASHIER ROUTES
app.get(
    "/orders",
    requireCashier,
    forward("GET", "/orders")
);

app.get(
    "/orders/:id",
    requireCashier,
    forward("GET", "/orders/:id")
);

app.post(
    "/orders/:id/payment",
    requireCashier,
    (req, res, next) => {
        if (!PAYMENT_ENABLED) {
            return res.status(503).json({
                error: "Payment is temporarily disabled."
            });
        }

        next();
    },
    forward("POST", "/orders/:id/payment")
);

app.get(
    "/receipts/:id",
    requireCashier,
    forward("GET", "/receipts/:id")
);

app.get(
    "/reports/sales",
    requireCashier,
    forward("GET", "/reports/sales")
);

// START CASHIER SERVER
app.listen(PORT, "0.0.0.0", () => {
    console.log("==============================");
    console.log("MON ECLAT CASHIER MICROSERVICE");
    console.log("Member 4");
    console.log("Status: Running");
    console.log("Authentication: Enabled");
    console.log("Port: " + PORT);
    console.log("http://localhost:" + PORT);
    console.log("==============================");
});
