# Ohm Sweet Ohm | Kitchen Display System

Member 5, Restaurant System Final Project
Repository folder: Member-5-Kitchen-Display

## Purpose

The Kitchen Display System (KDS) shows the central kitchen queue, which is expected to contain paid orders. Kitchen staff review quantities and items and move orders through RECEIVED, PREPARING and READY. The central backend owns payment validation, fulfillment transitions, inventory and persistent order records.

## Source and recovery

- `public/index.html`, `public/styles.css`, and `public/app.js` were recovered from the saved `ohm-sweet-ohm-kitchen.zip` dated December 19, 2026. The JavaScript matches the saved pasted source before adaptations.
- The saved ZIP contained only frontend files. This package reconstructs a small Node.js HTTP service and Docker deployment configuration for the frontend, rather than claiming to recover the exact original production server.
- The interface keeps the recovered red, cream, gold and green design. Status counters, manual refresh, removal of the Omega decorations and a configurable default gateway were restored or adapted using previous project instructions and screenshots. This is not guaranteed to be pixel-identical to the last laptop version.
- The earlier Mon Éclat SQLite history/timer implementation was a separate version. It is not represented as part of the recovered final Ohm Sweet Ohm frontend; this version uses the central order system and includes no private database.
- The included automated test uses simulated orders and a mock gateway. It does not establish the current live Kong or ERPNext deployment status.

## Requirements

- Node.js 24 or later, npm (no third-party npm packages are needed for this deployment wrapper).
- A running, reachable Kong proxy configured by Member 2 and a running restaurant backend managed by Member 1.
- The correct authorized kitchen token if required by the backend.

## Local deployment

1. Open a terminal in this folder.
2. Run `npm ci`.
3. Copy `.env.example` to `.env`.
4. Set `BACKEND_URL` to the Kong proxy origin, for example `http://10.133.94.100:8000` (historical LAN address; confirm the current address). Do not append /api/v1.
5. If required, configure `KITCHEN_API_TOKEN` privately. Never commit .env.
6. Run `npm start`.
7. Open http://localhost:3005. For another computer, use the hosting computer's current IP address and an authorized network/firewall configuration.
8. The gateway settings initially use the UI's own origin for server-side proxying. Leave the URL at the site's origin to use the configured BACKEND_URL and server-held token. Direct browser-to-Kong mode is retained for compatible authorized gateways with CORS and no browser-side secret requirements. Only type a trusted gateway URL; never place credentials in that field. If previously stored gateway settings are stale, replace them with the current site URL and click Connect Kong.

## Architecture

```
KDS browser -> Member 5 Node.js service :3005
                     |
                     v
               Member 2 Kong :8000
                     |
                     v
           Member 1 restaurant API :8081 -> ERPNext / MariaDB
```

Kiosk and cashier communicate with the same central system through Kong. The KDS refreshes every five seconds and requests transitions via POST. It refreshes again after each attempted transition and uses the backend response to confirm status. Only the central backend authorizes transitions and validates payment.

## API dictionary

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /health | Service status, hostname and configured port (does not verify upstream) |
| GET | /api/v1/kitchen/orders | Proxy the central kitchen queue |
| POST | /api/v1/orders/:order_no/preparing | Mark a received order preparing |
| POST | /api/v1/orders/:order_no/ready | Mark a preparing order ready |
| POST | /api/v1/orders/:order_no/complete | Available proxy route for central fulfillment completion; not an action in this recovered screen |

Queue response examples use an array or a response object with an orders array. Each order contains order_no, payment_status, fulfillment_status, optional creation timestamp, and items with item_name and qty. The wrapper forwards backend status responses unchanged on success. The UI accepts a missing payment_status only because the kitchen endpoint is expected to filter paid orders; verify this assumption with Member 1. Explicit unpaid/cancelled entries are hidden. The recovered interface is designed for Received -> Preparing -> Ready.

## Docker

A new standalone Dockerfile and docker-compose.example.yml are provided for integration, not the original Member 2 compose configuration.

- On Docker Desktop set BACKEND_URL=http://host.docker.internal:8000 if Kong is listening on the host.
- On a shared Docker network with Kong service name kong, set BACKEND_URL=http://kong:8000 instead and attach the service to the appropriate network in Member 2's compose file.
- Verify the existing gateway and its routes before starting. Coordinate port assignments to avoid conflict.
- From this folder, create and configure a private .env file, then run:
  `docker compose -f docker-compose.example.yml up -d --build`
- View container status and logs with:
  `docker compose -f docker-compose.example.yml ps`
  `docker compose -f docker-compose.example.yml logs -f kitchen`
- The sample compose binds to 127.0.0.1:3005 on the host by default. Member 2 must configure a restricted LAN binding for a separate presentation computer as appropriate.
- The Dockerfile and Compose sample have not been tested against the team's live Docker stack.

## Testing and evidence

Run `npm test`. The test starts a simulated backend and a separate Node service, checks health, assets and configuration isolation, retrieves an example paid order, checks rejection of a premature transition, and tests Preparing -> Ready and restricted proxy routes.

See evidence/README.md for historical screenshot observations and evidence/local-smoke-test.txt for the actual local mock test output. For final deployment evidence, collect hostname, current IP, process/container status, gateway response headers, and a test-order status change on the real deployment. Do not capture tokens, private transaction data or passwords.

## Security and submission

This service assumes a trusted kitchen network. It does not provide a separate user-login system. Use a firewall, appropriate access controls and the team's authorization policy before exposing it. The token remains on the server in proxy mode. Never expose the gateway admin interface or put the token into JavaScript. The central backend must enforce access rights and transition rules for every request. Do not store real transaction records here or expose this service publicly.

Commit only the contents of Member-5-Kitchen-Display. Do not commit an actual .env file, database, node_modules or backup files. Coordinate with groupmates, pull with rebase before push and never force push.
