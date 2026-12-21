# API Dictionary
All paths below are gateway paths forwarded unchanged to Member 1.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/health | Backend health |
| GET | /api/v1/menu | Menu |
| GET | /api/v1/orders | Order list |
| POST | /api/v1/orders | Create order |
| GET | /api/v1/orders/{order_no} | Order details |
| POST | /api/v1/orders/{order_no}/payment | Payment |
| GET | /api/v1/kitchen/orders | Kitchen queue |
| POST | /api/v1/orders/{order_no}/preparing | Preparing |
| POST | /api/v1/orders/{order_no}/ready | Ready |
| POST | /api/v1/orders/{order_no}/complete | Complete |
| GET | /api/v1/receipts/{order_no} | Receipt |
| GET | /api/v1/reports/sales | Sales report |

Authentication is enforced by the upstream where required. Confirm current schemas and permissions in Member 1's OpenAPI documentation.
