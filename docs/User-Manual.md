# System User Manual

## Ohm Sweet Ohm - Pizzeria & Soda

## 1. Customer Kiosk

1. Open the Customer Kiosk interface.
2. Select Dine-In or Take-Out.
3. Browse the available menu items.
4. Select products and quantities.
5. Review the order and total amount.
6. Confirm the order.
7. Proceed to the cashier for payment.

## 2. Cashier POS

1. Open the Cashier POS interface.
2. Log in using an authorized cashier account.
3. Locate the customer's pending order.
4. Review the items and total amount.
5. Select the payment method.
6. Confirm the payment.
7. Verify the successful payment status.
8. Provide the receipt or order confirmation.

## 3. Kitchen Display System

1. Open the Kitchen Display interface.
2. Check the incoming paid orders.
3. Select the order for preparation.
4. Update the order status to Preparing.
5. Prepare the customer's order.
6. Mark the order as Ready when finished.
7. Complete the order after release.

## 4. Order Status Display

1. Open the Order Status Display interface.
2. Monitor the payment, preparing, and ready sections.
3. Check the displayed order numbers.
4. Enable voice announcements when required.
5. Inform customers when their orders are ready.

## 5. ERPNext Administration

1. Log in to ERPNext using an authorized account.
2. Open the Sales Order records.
3. Review customer orders.
4. Check Sales Invoices and Payment Entries.
5. Review inventory and warehouse records.
6. Access available transaction and sales reports.

## 6. Kong API Gateway

The system administrator manages the gateway.

1. Start the Kong Docker container.
2. Verify the gateway service status.
3. Confirm the configured backend address.
4. Test the API endpoints.
5. Monitor gateway logs when errors occur.

## 7. Troubleshooting

| Problem | Recommended Action |
|---|---|
| Menu does not load | Check gateway and backend connectivity |
| Order submission fails | Verify API connection and order records |
| Payment fails | Check payment status before attempting again |
| Kitchen orders do not appear | Verify payment and API connectivity |
| Display is offline | Check the configured API address |
| Gateway is unavailable | Check the Kong Docker container |
| ERPNext is unavailable | Check the Frappe services |

## 8. Security Guidelines

- Use authorized accounts.
- Keep passwords and API credentials confidential.
- Verify uncertain payments before retrying.
- Avoid duplicate order submissions.

## 9. Verification Status

This manual describes the intended system workflow.
Interface controls and live operations must be verified
against the deployed versions of each service.
