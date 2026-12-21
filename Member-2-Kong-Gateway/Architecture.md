# Architecture
```mermaid
flowchart TD
 K[Member 3 Kiosk] --> G[Member 2 Kong :8000]
 C[Member 4 Cashier] --> G
 H[Member 5 Kitchen] --> G
 D[Member 6 Display] --> G
 G --> B[Member 1 FastAPI :8081]
 B --> E[ERPNext]
```
Historical Docker host ports: kiosk 3103, cashier 3104, kitchen 3105, display 3106. Kong admin port 8001 is local only. Client source code belongs to the respective members and is not included.
