const express = require("express");
const axios = require("axios");
const path = require("path");
const os = require("os");

require("dotenv").config();

const app = express();
const PORT = 3006;
const API_URL = process.env.API_URL;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/health", (req, res) => {
    res.json({
        service: "Mon Eclat Order Status",
        status: "Running",
        hostname: os.hostname(),
        port: PORT
    });
});

app.get("/api/status", async (req, res) => {
    try {
        const response = await axios.get(
           `${API_URL}/orders`,
            { timeout: 5000 }
        );

        console.log("Order status API: SUCCESS");

        res.json(response.data);

    } catch (error) {
        console.error(error.message);

        res.status(503).json({
            error: "Backend unavailable"
        });
    }
});

app.listen(PORT, "0.0.0.0", () => {
    console.log("Mon Eclat Order Status Service");
    console.log(`Running at http://localhost:${PORT}`);
});