# Group Deployment Guide

## Ohm Sweet Ohm - Pizzeria & Soda

## Software Requirements

- Windows 11 or Linux
- Ubuntu WSL for Windows
- Docker Desktop or Docker Engine
- Python
- Node.js and npm
- Git
- Frappe Framework
- ERPNext and HRMS
- MariaDB

## Step 1. Clone the Repository

    git clone https://github.com/codered08-25/Mon-Eclat-Restaurant-System.git
    cd Mon-Eclat-Restaurant-System

Authorized GitHub access is required because
the repository is private.

## Step 2. Start ERPNext

Open Ubuntu WSL.

    cd ~/frappe-bench
    bench start

An existing configured ERPNext site is required.

## Step 3. Start the FastAPI Backend

Open another Ubuntu terminal.

    cd Member-1-ERPNext
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    cp -n .env.example .env

Configure the local .env file before starting.

    uvicorn main:app --host 0.0.0.0 --port 8081

## Step 4. Start Kong API Gateway

Open another terminal from the repository root.

    cd Member-2-Kong-Gateway
    docker compose up -d
    docker compose ps

Update kong.yml with the active backend IP address
before starting Kong.

## Step 5. Start the Client Microservices

Follow the configuration instructions in each
member's README or setup documentation.

- Member 3: Customer Kiosk
- Member 4: Cashier POS
- Member 5: Kitchen Display
- Member 6: Order Status Display

Configure each service to use its required API
address and authentication settings.

## Historical Service Ports

| Service | Port |
|---|---|
| ERPNext | 8000 |
| FastAPI | 8081 |
| Kong Proxy | 8000 |
| Kong Admin | 8001 |
| Customer Kiosk | 3103 |
| Cashier POS | 3104 |
| Kitchen Display | 3105 |
| Order Status Display | 3106 |

ERPNext and Kong must use separate host addresses
or different ports when running on the same host.

## Step 6. Verify Connectivity

Replace GATEWAY_IP with the active gateway address.

    curl http://GATEWAY_IP:8000/api/v1/health
    curl http://GATEWAY_IP:8000/api/v1/menu
    curl http://GATEWAY_IP:8000/api/v1/orders

## Step 7. Perform End-to-End Testing

1. Open the customer kiosk.
2. Select menu items.
3. Submit an order.
4. Process payment through the cashier.
5. Verify the order in the kitchen display.
6. Mark the order as preparing.
7. Mark the order as ready.
8. Verify the customer order status.
9. Complete the order.
10. Verify transaction records in ERPNext.

## Security Requirements

- Keep actual credentials outside GitHub.
- Restrict Kong Admin API to localhost.
- Verify network addresses before deployment.
- Use authorized accounts for protected operations.

## Verification Status

This guide combines the documented service setup
and historical deployment configuration.

A fresh installation and live integrated deployment
must be tested before claiming full reproducibility.
