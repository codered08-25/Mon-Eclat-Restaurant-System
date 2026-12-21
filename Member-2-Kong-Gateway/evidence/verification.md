# Historical verification evidence
These are summaries of previously supplied terminal outputs, not newly executed tests.

- Kong 3.9.5 returned HTTP 200 for GET /api/v1/orders via 10.133.94.100:8000, with Via: kong/3.9.5.
- Kiosk health reported running/live; GET localhost:3103/api/menu returned 25 menu items.
- Cashier container ran on 3104 and retrieved existing orders.
- Kitchen GET localhost:3105/api/orders returned HTTP 200 with an existing Ready order after authentication troubleshooting.
- Display GET localhost:3106/health reported Running; GET localhost:3106/api/status returned HTTP 200 and total_orders:13 on 2026-12-19.
- Docker Compose ps showed all four client containers running on 3103 through 3106.

Full end-to-end payment, inventory and fulfillment testing was not established by these outputs. No new runtime tests were performed for this reconstruction.
