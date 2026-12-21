# Member 4 | Mon Éclat Cashier POS

The cashier receives restaurant orders through Kong and forwards payment
requests to the group's FastAPI and ERPNext backend. It offers cashier login,
order selection, cash/change calculation, manually confirmed GCash and MariBank
payments, receipt display/printing and sales history.

## Source provenance

Reconstructed from the actual server.js, public/index.html and public/app.js
saved in the December 19 cashier update. The member confirmed syntax checks on
that update. The original laptop and its exact stylesheet, API client,
dependency manifest, lockfile and Docker build files were unavailable.
The API client, CSS, package manifest and Docker configuration in this folder
are reconstructed from the project conversation. Personal QR images were
replaced with non-scannable demo cards. This is not a byte-for-byte export of
the deployed laptop. See evidence/ for actual mock tests and historical logs.

## Architecture

Browser -> cashier Express service (3004) -> Kong gateway (8000)
-> Member 1 FastAPI (8081) -> ERPNext.

Docker publishes cashier port 3004 to host port 3104. Authentication is local
to the cashier Express service; it uses bcrypt password verification and
2-hour JWTs. The cashier API token is read server-side and sent as the
X-Cashier-Token header to the group backend. No ERPNext credentials are
needed by the frontend. The upstream backend owns authoritative order,
invoice, payment and inventory state.

## Prerequisites and configuration

- Node.js 20 or newer, npm, or Docker Desktop.
- An accessible running Kong gateway connected to the group's backend.
- Member 1's authorized cashier API token, provided privately.
- Copy .env.example to .env locally. Never commit .env.
- PORT=3004.
- API_BASE_URL: use http://127.0.0.1:8000/api/v1 for a local Node process
  when Kong runs on the same host. Use http://host.docker.internal:8000/api/v1
  for Docker Desktop when Kong publishes port 8000 on the same host. For
  another host, use its authorized reachable gateway URL.
- CASHIER_USERNAME: choose a local cashier username.
- CASHIER_PASSWORD_HASH: generate a bcrypt hash with bcryptjs at cost 12.
- JWT_SECRET: generate a private, random value of at least 32 characters.
- CASHIER_API_TOKEN: privately configure the token agreed with Member 1.

Install dependencies with npm install. This reconstructs the package-lock.json
in your local copy. A lockfile could not be generated during reconstruction
because dependency metadata was unavailable in the offline environment.
Check and commit the generated lockfile after review.

Generate a secret locally using:
```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
Generate the password hash locally with bcryptjs, using your chosen password
from a private interactive prompt. In a bash shell:
```sh
read -rs -p "New cashier password: " CASHIER_INPUT; echo
export CASHIER_INPUT
node -e 'require("bcryptjs").hash(process.env.CASHIER_INPUT,12).then(console.log)'
unset CASHIER_INPUT
```
Copy these generated values privately into .env. Use a fresh password and
secret. Do not share your terminal output for these steps.

## Run using Node

```sh
npm install
npm test
npm start
```
Open http://localhost:3004. Check http://localhost:3004/health.

## Run using Docker (new isolated test deployment)

From this folder, with a valid local .env and dependencies available:
```sh
docker build -t mon-eclat-cashier:submission .
docker run -d --name mon-eclat-cashier-submission --env-file .env -p 3114:3004 mon-eclat-cashier:submission
docker logs --tail 20 mon-eclat-cashier-submission
```
Open http://localhost:3114. The original project used port 3104. This example
uses port 3114 and a different container name so it will not replace the
running system. Use an isolated test backend for payment tests. The image
does not contain .env or actual QR files.

## Cashier API dictionary

| Method | Cashier route | Purpose |
|---|---|---|
| GET | /health | Express process health |
| POST | /auth/login | Local cashier login, returns JWT |
| GET | /orders | List customer orders |
| GET | /orders/{order_no} | Order details |
| POST | /orders/{order_no}/payment | Submit payment |
| GET | /receipts/{order_no} | Retrieve verified receipt |
| GET | /reports/sales | Retrieve sales report |

Protected routes require Authorization: Bearer <cashier JWT>.
The server forwards order, payment, receipt, and report paths through Kong
under /api/v1. A payment sends amount, payment_method (Cash, GCash or MariBank),
reference_number (empty for cash), manually_verified, and Idempotency-Key.
Only a paid order and matching receipt confirm success. Backend validation
errors are preserved where recognized; uncertain requests retain the browser's
local lock. Do not retry an ambiguous payment without backend reconciliation.

## Demonstration

1. Log in using the locally configured cashier credentials.
2. Have the kiosk submit a test order. Refresh the cashier order list.
3. Select the pending order and choose cash. Enter sufficient cash and check
   the computed change. Confirm once.
4. Retrieve the receipt and sales report.
5. Repeat with a separate synthetic test order for GCash, then MariBank.
   Use unique simulated reference numbers and confirm the simulated receipt.
6. Verify the order, invoice, Payment Entry, and stock movement with Member 1.
7. Check the paid order reaches the kitchen service.

Online payments are manually confirmed and recorded in ERPNext. The system
does not contact GCash or MariBank to independently verify bank transactions.
The included demo images are not QR payment codes. Do not transfer real
money in this reconstructed demonstration. The application is intended for
the school project/test network, not public or production deployment.

## Security and submission

Do not submit .env, actual credentials, private QR images, private transaction
data, node_modules, logs with secrets, or backups. The backend enforces
duplicate payment protection. The browser also prevents repeated submissions
after an uncertain response. Never clear an unresolved payment lock merely
to retry; ask Member 1 to reconcile the transaction.

Only push the Member-4-Cashier-POS directory to the group repository.
Do not overwrite or delete other members' files or force push.
