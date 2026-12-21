# System Architecture

## Ohm Sweet Ohm - Pizzeria & Soda

The restaurant system uses a distributed microservice
architecture connected through Kong API Gateway.

## Architecture Diagram

```mermaid
flowchart TD
    K[Member 3 - Customer Kiosk] --> G
    C[Member 4 - Cashier POS] --> G
    H[Member 5 - Kitchen Display] --> G
    D[Member 6 - Order Status Display] --> G
    G[Member 2 - Kong Gateway Port 8000] --> B
    B[Member 1 - FastAPI Port 8081] --> E
    E[ERPNext and HRMS] --> DB[(MariaDB)]
```

## Component Responsibilities

| Member | Component | Responsibility |
|---|---|---|
| 1 | ERPNext and FastAPI | Backend and transactions |
| 2 | Kong Gateway | API routing |
| 3 | Customer Kiosk | Customer ordering |
| 4 | Cashier POS | Payment processing |
| 5 | Kitchen Display | Order preparation |
| 6 | Order Status Display | Order status monitoring |

## Communication

Client services send HTTP requests to Kong.
Kong forwards requests to FastAPI through /api/v1.
FastAPI communicates with ERPNext.

## Deployment

Kong runs in Docker using declarative configuration.

## Security

The Kong Admin API is restricted to localhost.
Credentials must remain in local environment files.

## Verification

This architecture reflects the uploaded configuration.
Live service connectivity requires separate testing.
