# Customer kiosk system manual

1. Open the kiosk URL.
2. Choose Dine In or Take Out.
3. Select All Menu or a category on the left.
4. Add products; the footer updates item count and total.
5. Select Review Order. Use + and − to adjust quantities.
6. Press Place Order once. Wait for a confirmed order number.
7. Present the confirmed order number to the cashier.
8. Start New Order after a successful confirmation.

The mode indicator distinguishes DEMO MODE from LIVE MENU. If the menu is unavailable, select Refresh menu after restoring the gateway connection. For an uncertain order response, ask Member 4 to check the backend before proceeding. Do not automatically submit again.

## Presentation sequence (approximately three minutes)

- Explain Member 3's responsibility, HTML structure, CSS 3-column layout and JavaScript cart functions.
- Show the independently running Node.js process or container and health endpoint.
- Explain GET menu, POST order, JSON and Kong communication.
- Select dining preference, add products, review amount and submit exactly one approved live test order.
- Show the order reference and verify the same reference appears in the cashier's interface.
- Pass the demonstration to Member 4. Member 1 handles inventory and transaction records.

## Test checklist

- Welcome and Dine In / Take Out
- Menu retrieval, item codes and prices
- Category switching and item availability
- Add, increase, decrease and remove quantities
- Total calculation, order review and empty-cart validation
- A confirmed central order reaches Member 4
- No silent demo fallback during an outage
- Separate backend host evidence and order handoff
