// Cashier-to-Kong API client. Credentials stay on the server.
require("dotenv").config();
const axios = require("axios");
const baseURL = process.env.API_BASE_URL;
if (!baseURL || !process.env.CASHIER_API_TOKEN) {
    throw new Error("Missing cashier API configuration.");
}
module.exports = axios.create({
    baseURL,
    timeout: 10000,
    maxRedirects: 0,
    headers: {
        "Content-Type": "application/json",
        "x-cashier-token": process.env.CASHIER_API_TOKEN
    }
});
