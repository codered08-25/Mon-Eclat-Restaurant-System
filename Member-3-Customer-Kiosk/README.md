# Member 3 | Customer Self-Service Kiosk

Ohm Sweet Ohm (formerly Mon Éclat), Restaurant Ordering and Fulfillment System.

## Recovery status

This package is a reconstruction from the Member 3 conversation, earlier menu records, and saved screenshots. It is not an exact backup retrieved from the original laptop. The latest group branding is used, with the recovered champagne-gold background, cream cards, red accents, three-column kiosk menu, and a separate welcome page.

The original product JPEGs, coffee-plant and wheat artwork, and anime portrait were not recovered. The kiosk shows a category illustration (emoji) when a photo is missing. Restore the photos you have permission to use to `public/images/` with the naming rules in its README.

## Responsibilities

- Separate Dine In / Take Out welcome page and touchscreen menu.
- Menu retrieval, category navigation, quantity controls, cart and totals.
- Order review, submission, and order reference for cashier payment.
- Node.js / Express microservice with Axios for communication through Kong.
- Local service health check, Docker image, environment configuration, and tests.

## Quick start (Windows PowerShell)

Install Node.js 20+ (Node 22 recommended). Open a terminal in this folder.

```powershell
Copy-Item .env.example .env
npm.cmd ci
npm.cmd start
```

Open http://localhost:3003. The environment template deliberately starts in demo mode so local testing never creates a live sale. Try two Espressos, one Cappuccino and one Baguette (₱400). Demo orders use temporary identifiers; they do not reach ERPNext.

For Linux / WSL, use `cp .env.example .env`, `npm ci`, and `npm start`.

## Connect to the group backend

Ask Member 2 for the current Kong gateway IP/address. On the hosting computer:

```powershell
curl.exe -i --max-time 15 http://GATEWAY-IP:8000/api/v1/menu
```

Replace GATEWAY-IP with the real hostname or IP. Once the API responds with the correct menu, set these values in your private .env file:

```ini
PORT=3003
DEMO_MODE=false
API_GATEWAY_URL=http://GATEWAY-IP:8000/api/v1
```

Restart the Node process. If Kong has key authentication enabled, set KONG_API_KEY privately. Do not expose credentials in browser code, screenshots, or Git.

Live menu items, item codes, names, prices, and categories come from ERPNext through Kong; the historical 25-item demo menu is not the live catalog. The kiosk submits `{items:[{item_code,qty}],request_id,source}` to Kong. Dining preference is displayed and stored locally until the shared backend explicitly supports persisting it. Prices and inventory are authoritative in the backend.

## Docker

```powershell
docker compose up -d --build
docker compose ps
docker compose logs --tail=50 kiosk
curl.exe http://localhost:3103/health
```

Docker maps host port 3103 to container port 3003. To reach Kong on the same Docker Desktop host, use `http://host.docker.internal:8000/api/v1` in the private .env. If Kong is a different machine, use its reachable LAN or VPN IP instead. Compose defaults to demo mode; never set live mode until connectivity is verified.

## Tests

```
npm ci
npm test
```

The tests exercise demo orders, health, static files, the historical 25 items, a mocked Kong menu response and item_code/qty order request, error handling, and duplicate-submission protection. The mock is isolated and does not connect to the group's real services.

A request ID deduplicates known submissions within the current kiosk server process. The browser disables repeated submissions and requires cashier confirmation on an uncertain result. This is not persistent, cross-device idempotency. Do not retry an order with an uncertain status until the cashier verifies the central order list.

## Documentation

- [API dictionary](docs/API-Dictionary.md)
- [Architecture](docs/Architecture.md)
- [System manual and demonstration](docs/System-Manual.md)
- [Deployment](docs/Deployment.md)
- [GitHub submission](docs/GitHub-Upload.md)
- [Evidence index](evidence/README.md)

Member 1 owns ERPNext/MariaDB and the database scripts. This microservice does not maintain a separate production database. Member 2 owns Kong. Members 4, 5 and 6 consume orders through the shared system.

## Repository safety

Commit only the Member-3-Customer-Kiosk folder. Do not include `node_modules`, real `.env`, passwords, API tokens, private keys, Docker runtime data, or unrelated backups. Do not overwrite another member's files.
