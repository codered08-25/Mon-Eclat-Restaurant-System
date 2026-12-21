# System architecture

```mermaid
flowchart LR
  C[Customer browser] -->|HTTP localhost:3003 or host:3103| K[Member 3 Node.js Express kiosk]
  K -->|GET menu and POST orders via Axios| G[Member 2 Kong gateway :8000]
  G --> B[Member 1 FastAPI :8081]
  B --> E[ERPNext]
  E --> D[(MariaDB)]
  G -->|Shared API order retrieval| C4[Member 4 Cashier]
  G -->|Shared API kitchen queue| C5[Member 5 Kitchen]
  G -->|Shared API order statuses| C6[Member 6 Display]
```

The other member interfaces query the API through their own configured services; the diagram describes logical communication and ownership, not a verified physical deployment. The browser does not access MariaDB or ERPNext credentials directly. The kiosk is an independently runnable HTTP process/container. Payment, stock deduction, receipts and reports are central services rather than kiosk functions.

Demo mode uses an in-memory order response and historical catalog, with no upstream requests. There is no separate production database for Member 3.
