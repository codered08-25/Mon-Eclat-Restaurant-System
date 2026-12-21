# Network Topology

## Ohm Sweet Ohm - Pizzeria & Soda

## Network Configuration

| Service | Address or Port |
|---|---|
| Kong Proxy | 8000 |
| Kong Admin API | 127.0.0.1:8001 |
| FastAPI Backend | 10.133.94.169:8081 |
| API Route | /api/v1 |

## Historical Docker Host Ports

| Component | Port |
|---|---|
| Customer Kiosk | 3103 |
| Cashier POS | 3104 |
| Kitchen Display | 3105 |
| Order Status Display | 3106 |

## Network Requirements

- All devices must have network connectivity.
- Required service ports must be accessible.
- Client services must use the correct Kong address.
- Kong Admin API must remain restricted to localhost.
- IP addresses must be verified before deployment.

## Communication Flow

Client Microservices > Kong Gateway > FastAPI > ERPNext

## Configuration Notes

The backend address is based on kong.yml.
Client ports are based on historical deployment records.
Active network settings require verification.
