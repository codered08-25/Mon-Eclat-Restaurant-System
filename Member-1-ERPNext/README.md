# Member 1 - ERPNext and HRMS

## Project
Ohm Sweet Ohm - Restaurant Ordering and Fulfillment System

## Responsibilities
- ERPNext and HRMS installation
- Database management
- Menu items and pricing
- Inventory management
- Sales and payment records
- Backend API integration
- Order fulfillment management

## Technologies
- ERPNext
- Frappe Framework
- HRMS
- MariaDB
- Redis
- Python
- FastAPI
- Uvicorn
- Ubuntu WSL

## Source Files
- main.py - FastAPI backend
- requirements.txt - Python dependencies
- .env.example - Environment configuration template
- moneclat_integration/ - Custom ERPNext application

## Backend Installation

1. Install Python and configure ERPNext.
2. Create a Python virtual environment:
   python3 -m venv venv
3. Activate the environment:
   source venv/bin/activate
4. Install dependencies:
   pip install -r requirements.txt
5. Create the environment configuration:
   cp .env.example .env
6. Configure valid ERPNext API credentials in .env.
7. Install the custom moneclat_integration application
   in the Frappe Bench and configure the restaurant
   custom fields, company, items, prices and warehouses.

## Start Backend

    uvicorn main:app --host 0.0.0.0 --port 8081

## API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/v1/health | Backend health check |
| GET | /api/v1/menu | Retrieve menu items |
| GET | /api/v1/orders | Retrieve orders |
| POST | /api/v1/orders | Create order |
| GET | /api/v1/orders/{order_no} | Order details |
| POST | /api/v1/orders/{order_no}/payment | Process payment |
| GET | /api/v1/kitchen/orders | Kitchen orders |
| POST | /api/v1/orders/{order_no}/preparing | Start preparation |
| POST | /api/v1/orders/{order_no}/ready | Mark order ready |
| POST | /api/v1/orders/{order_no}/complete | Complete order |
| GET | /api/v1/receipts/{order_no} | Retrieve receipt |
| GET | /api/v1/reports/sales | Sales report |

## API Documentation

http://localhost:8081/docs

## Security
API credentials and authentication tokens are stored
in the local .env file and excluded from GitHub.

## Integration
The FastAPI backend communicates with ERPNext and
provides REST API endpoints through the Kong API Gateway
for the kiosk, cashier, kitchen and order status services.
