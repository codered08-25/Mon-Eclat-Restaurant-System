# Member 3 API Dictionary

The kiosk serves HTML/CSS/JavaScript and a same-origin JSON API at port 3003. The host port in Docker is 3103 by default.

| Method | Kiosk route | Purpose | Status |
| --- | --- | --- | --- |
| GET | / | Welcome page | 200 |
| GET | /menu.html | Menu page | 200 |
| GET | /health | Service name, member, hostname, port, mode | 200 |
| GET | /api/menu | Normalized live or demo menu | 200, 502 |
| POST | /api/orders | Validate cart and submit order | 201, 200 replay, 400, 409, 502, 503 |

## GET /api/menu

Example demo response excerpt:

```json
{"menu":[{"id":"C001","name":"Espresso","category":"Coffee","price":85,"available":true}],"total_items":25,"mode":"demo"}
```

In live mode, the proxy accepts an array or a menu/items wrapper from Kong and maps item_code, item_name, item_group and price (or rate) to the kiosk representation. Where stock availability is explicitly provided, sold-out items are disabled. The live backend determines authoritative availability.

## POST /api/orders

Browser request example:

```json
{"request_id":"example-order-001","order_type":"Dine In","items":[{"id":"COF-001","quantity":2}]}
```

Kong-bound body:

```json
{"request_id":"example-order-001","source":"customer-kiosk","items":[{"item_code":"COF-001","qty":2}]}
```

Example illustrative response:

```json
{"order_no":"SAL-ORD-EXAMPLE","total":170,"payment_status":"PENDING","fulfillment_status":"RECEIVED","order_type":"Dine In","mode":"live"}
```

Real order numbers come from Member 1's backend. The client does not send prices. The backend calculates the authoritative amount. An upstream error or missing order number is treated as unconfirmed; the service does not automatically resubmit.

## Upstream Kong endpoints

| Method | Path | Responsibility |
| --- | --- | --- |
| GET | /api/v1/menu | ERPNext menu and prices via Member 1 |
| POST | /api/v1/orders | Create central Sales Order via Member 1 |

The current live gateway address must be confirmed with Member 2. Tests use an isolated mock, not the production gateway.
