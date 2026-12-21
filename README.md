# Ohm Sweet Ohm
### Pizzeria & Soda

Restaurant Ordering and Fulfillment System
Final Project and Final Examination

## Project Overview

Ohm Sweet Ohm is a restaurant ordering and fulfillment
system designed to manage customer orders, payments,
kitchen operations, inventory, and order status tracking.

The system uses a microservice architecture with Kong
API Gateway and ERPNext backend integration.

## Project Objectives

- Provide a digital customer ordering system.
- Process and record customer payments.
- Manage kitchen order preparation.
- Display real-time order status.
- Integrate restaurant transactions with ERPNext.
- Connect distributed services through Kong API Gateway.

## System Components

| Member | Assigned Component | Source Code |
|---|---|---|
| 1 | ERPNext and HRMS Backend | [View](./Member-1-ERPNext) |
| 2 | Kong API Gateway | [View](./Member-2-Kong-Gateway) |
| 3 | Customer Kiosk | [View](./Member-3-Customer-Kiosk) |
| 4 | Cashier POS | [View](./Member-4-Cashier-POS) |
| 5 | Kitchen Display System | [View](./Member-5-Kitchen-Display) |
| 6 | Order Status Display | [View](./Member-6-Order-Status-Display) |

## Technologies

- ERPNext
- Frappe Framework
- HRMS
- MariaDB
- Python
- FastAPI
- Kong API Gateway
- Node.js
- Docker
- HTML, CSS, and JavaScript
- Git and GitHub

## System Workflow

1. Customer selects an order through the kiosk.
2. The system creates an order in the backend.
3. The cashier processes and confirms payment.
4. The kitchen receives the paid order.
5. Kitchen staff prepare the order.
6. Kitchen staff mark the order as ready.
7. The order status display informs the customer.
8. The order is released and completed.
9. Transaction records are available in ERPNext.

## Technical Documentation

- [ERPNext Backend](./Member-1-ERPNext/README.md)
- [API Dictionary](./Member-2-Kong-Gateway/API-Dictionary.md)
- [System Architecture](./Member-2-Kong-Gateway/Architecture.md)
- [Gateway Deployment](./Member-2-Kong-Gateway/Deployment.md)
- [Customer Kiosk Manual](./Member-3-Customer-Kiosk/docs/System-Manual.md)
- [Customer Kiosk Deployment](./Member-3-Customer-Kiosk/docs/Deployment.md)
- [Cashier Setup](./Member-4-Cashier-POS/SETUP.md)
- [Kitchen Display Documentation](./Member-5-Kitchen-Display/README.md)
- [Order Status Documentation](./Member-6-Order-Status-Display/README.md)

## Testing and Evidence

Individual member folders contain available testing
records, screenshots, and deployment evidence.

## Security

Actual passwords, API secrets, authentication tokens,
and private environment configurations must not be
included in this repository.

Use the provided environment templates when configuring
the services.

## Academic Purpose

This project was developed as a group requirement
for the Restaurant System Final Project and Final
Examination.

## Group Documentation

- [System Architecture](./docs/System-Architecture.md)
- [Network Topology](./docs/Network-Topology.md)
- [Group API Dictionary](./docs/API-Dictionary.md)
- [Database Setup Guide](./database/README.md)
- [Group Deployment Guide](./docs/Deployment-Guide.md)
- [System User Manual](./docs/User-Manual.md)
- [System Testing Report](./docs/System-Testing.md)
- [Bug Report](./docs/Bug-Report.md)
