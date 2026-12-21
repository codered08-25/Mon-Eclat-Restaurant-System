# System Testing Report

## Ohm Sweet Ohm - Pizzeria & Soda

## Testing Objectives

- Verify communication between microservices.
- Verify customer order creation.
- Verify payment processing.
- Verify kitchen fulfillment.
- Verify order status updates.
- Verify ERPNext transaction records.

## End-to-End Test Cases

| ID | Test Case | Expected Result | Status |
|---|---|---|---|
| TC01 | User login | Authorized access | Pending verification |
| TC02 | Menu retrieval | Menu items displayed | Pending verification |
| TC03 | Order creation | Order number generated | Pending verification |
| TC04 | Payment processing | Payment recorded | Pending verification |
| TC05 | Kitchen queue | Paid order displayed | Pending verification |
| TC06 | Preparing status | Order status updated | Pending verification |
| TC07 | Ready status | Customer display updated | Pending verification |
| TC08 | Order completion | Order marked completed | Pending verification |
| TC09 | Inventory update | Stock records updated | Pending verification |
| TC10 | Receipt generation | Receipt available | Pending verification |
| TC11 | Sales report | Transaction displayed | Pending verification |
| TC12 | Network reconnection | Service recovers | Pending verification |
| TC13 | Duplicate payment | Duplicate prevented | Pending verification |

## Existing Testing Evidence

- Member-2-Kong-Gateway/evidence/
- Member-3-Customer-Kiosk/evidence/
- Member-4-Cashier-POS/evidence/
- Member-5-Kitchen-Display/evidence/
- Member-6-Order-Status-Display/evidence/

Historical evidence and reconstructed service tests
must be distinguished from current integration tests.

## Acceptance Criteria

The system must complete the restaurant workflow
without losing orders or duplicating payments.

All test results must be supported by actual
observations, screenshots, or terminal logs.
