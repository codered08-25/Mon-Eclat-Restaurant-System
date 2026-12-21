# Deployment and evidence

The group requirement is to present from a client machine different from the backend host. Do not use localhost as proof of separate-machine deployment.

On the Member 3 hosting computer:

```powershell
hostname
ipconfig
docker compose ps
docker compose logs --tail=50 kiosk
curl.exe http://localhost:3103/health
```

For non-Docker deployment, use `npm.cmd start` and port 3003. Open http://HOST-IP:3103 (Docker) or http://HOST-IP:3003 (Node.js) from the separate presentation computer. Replace HOST-IP with the actual reachable address of the kiosk host.

On the presentation computer:

```powershell
hostname
ipconfig
curl.exe http://HOST-IP:3103/health
```

Use a trusted private network or group VPN. Permit the required port on the appropriate firewall profile. Ensure Kong and Member 1's backend are running and verify a live menu and one coordinated test order.

Capture fresh evidence showing the host and client identities/IP addresses, running process/container, API responses, a confirmed order number, and matching cashier order. Redact secrets and private customer information before submission. The screenshots bundled in evidence are historical; existing test results were generated against a local mock. Separate-machine deployment and real gateway integration have not been verified in this recovery copy.
