# Group API Dictionary

## Ohm Sweet Ohm - Pizzeria & Soda

## Member 1 and Member 2 - Backend and Gateway

Backend Port: 8081
Kong Proxy Port: 8000
Gateway Base Path: /api/v1

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/v1/health | Check backend health |
| GET | /api/v1/menu | Retrieve menu items |
| GET | /api/v1/orders | Retrieve orders |
| POST | /api/v1/orders | Create customer order |
| GET | /api/v1/orders/{order_no} | Retrieve order details |
| POST | /api/v1/orders/{order_no}/payment | Process payment |
| GET | /api/v1/kitchen/orders | Retrieve kitchen queue |
| POST | /api/v1/orders/{order_no}/preparing | Mark order as preparing |
| POST | /api/v1/orders/{order_no}/ready | Mark order as ready |
| POST | /api/v1/orders/{order_no}/complete | Complete order |
| GET | /api/v1/receipts/{order_no} | Retrieve receipt |
| GET | /api/v1/reports/sales | Retrieve sales reports |

The backend also provides GET / for service status.

## Member 3 - Customer Kiosk

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Check kiosk health |
| GET | /api/health | Check kiosk health |
| GET | /api/menu | Retrieve customer menu |
| POST | /api/orders | Submit customer order |

## Member 4 - Cashier POS

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Check cashier health |
| POST | /auth/login | Cashier authentication |

| GET | /orders | Retrieve orders |
| GET | /orders/:id | Retrieve order details |
| POST | /orders/:id/payment | Process payment |
| GET | /receipts/:id | Retrieve receipt |
| GET | /reports/sales | Retrieve sales reports |

These five routes require cashier authentication.
Payment returns HTTP 503 when payment is disabled.

## Member 5 - Kitchen Display

The central backend provides kitchen queue retrieval
and order fulfillment status updates.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Check kitchen service health |
| GET | /api/v1/kitchen/orders | Retrieve kitchen queue |
| POST | /api/v1/orders/{order_no}/preparing | Start preparation |
| POST | /api/v1/orders/{order_no}/ready | Mark order ready |
| POST | /api/v1/orders/{order_no}/complete | Complete order |

Kitchen routes forward requests to Kong.
The server attaches the kitchen token when configured.

## Member 6 - Order Status Display

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Check display service health |
| GET | /api/status | Retrieve order status |

## HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 400 | Invalid request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Resource not found |
| 409 | Conflict |
| 500 | Internal server error |
| 502 | Upstream service error |
| 503 | Service unavailable |

These are general HTTP status code definitions.
Individual endpoint responses depend on implementation.

## Authentication and Security

Protected endpoints require appropriate authentication.
Actual API keys and tokens must remain confidential.

## Verification Status

Backend routes were checked against main.py.
Kiosk and display routes were checked against server.js.
Cashier and Kitchen routes were checked against server.js.
Live integration testing is required separately.
