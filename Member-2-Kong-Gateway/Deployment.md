# Deployment
1. Install Docker Desktop and ensure the Member 1 backend is running and reachable from the gateway host.
2. Update the upstream URL in kong.yml to the current Member 1 address (historical address: 10.133.94.169:8081).
3. In PowerShell, from this folder, run `docker compose config --quiet`, then `docker compose up -d` on a host without a conflicting Kong instance.
4. Run `docker compose ps` and `curl.exe http://localhost:8001/status`.
5. Test `curl.exe -i http://localhost:8000/api/v1/health` and `curl.exe -i http://localhost:8000/api/v1/menu`.
6. For remote clients use the gateway host LAN IP and port 8000. For Docker Desktop containers on the same host use http://host.docker.internal:8000.
7. Kiosk API_GATEWAY_URL, cashier API_BASE_URL and display API_URL include /api/v1. Kitchen BACKEND_URL uses the base address without /api/v1. Supply required authentication tokens privately.
8. Test a new order, payment once, kitchen status transitions, display, inventory and receipt. Do not retry uncertain payments automatically.

Do not replace an existing working deployment without review. Admin port is bound to loopback. Restrict proxy access to the trusted network and review wildcard CORS before production use.
