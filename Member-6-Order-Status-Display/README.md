
# Mon Éclat Restaurant System

## Member 6 - Order Status Display Microservice

### Project Description

The Order Status Display Microservice provides
customers with live updates about their orders.

It retrieves order information from the FastAPI
backend and displays orders according to their
fulfillment status.

### Features

- Live order status display
- Preparing orders
- Ready for pickup orders
- Shortened order numbers
- Automatic API polling every 3 seconds
- Live connection indicator
- Automatic reconnection
- Network failure detection
- Real-time clock
- Responsive user interface

### Technologies Used

- Node.js
- Express.js
- Axios
- dotenv
- HTML
- CSS
- JavaScript
- REST API
- FastAPI
- ERPNext

### Service Information

Service: Mon Eclat Order Status
Assigned Member: Member 6
Hostname: LAPTOP-HF34AT3C
Port: 3006
Current Wi-Fi IP: 10.133.94.169

The IP address is assigned dynamically and
must be checked before deployment.

### API Endpoints

GET /health
Returns service health and hostname information.

GET /api/status
Retrieves order information from the backend.

### Backend Configuration

Create a .env file in the main project folder.

API_URL=http://localhost:8081/api/v1

This configuration applies when FastAPI is
accessible through localhost.

For a separate backend machine, replace localhost
with the backend host's reachable IP address.

### Installation

1. Install Node.js.
2. Open the project folder in VS Code.
3. Open a terminal.
4. Run npm install.
5. Configure the .env file.
6. Ensure the FastAPI backend is running.
7. Run node server.js.

### Access Links

Local Order Status Display:
http://localhost:3006/

Health Check:
http://localhost:3006/health

Order Status API:
http://localhost:3006/api/status

Network Order Status Display:
http://10.133.94.169:3006/

Network access requires a reachable host,
an active service, and permitted firewall access.

### System Architecture

Customer Display
    |
Member 6 Express Microservice
    |
FastAPI Backend
    |
ERPNext

### Order Status Logic

RECEIVED - Displayed under Preparing
PREPARING - Displayed under Preparing
READY - Displayed under Ready for Pickup
COMPLETED - Removed from the display

### Testing Results

- Service health check: Passed
- Backend API connection: Passed
- Order retrieval: Passed
- User interface: Passed
- Automatic API polling: Passed
- Network disconnection detection: Passed
- Automatic reconnection: Passed

### Pending Integration Tests

- Member 4 payment integration
- Member 5 kitchen status transitions
- Completed order removal during live testing
- Separate client device verification
- Review earlier browser console errors

### Automatic Voice Announcement

The Order Status Display includes an automatic voice
announcement feature using the browser's Web Speech API.

Features:

- Announces newly ready order numbers.
- Prevents duplicate announcements within the page session.
- Supports multiple order announcements.
- Provides an Enable Sound button.
- Avoids announcing existing ready orders at startup.
- Checks the backend connection before announcing orders.
- Requires no additional software installation.

### Voice Announcement Instructions

1. Open http://localhost:3006.
2. Click Enable Sound.
3. Wait for the activation announcement.
4. When the kitchen marks a new order as READY,
   the system announces its order number.

Example:

"Attention please. Order number twelve,
your order is ready for pickup. Thank you."

### Voice Announcement Testing Results

- Enable Sound button: Passed
- Voice activation announcement: Passed
- Actual READY order announcement: Pending
- Duplicate announcement prevention: Pending
- Multiple order announcements: Pending


### Authentication

This microservice does not provide a separate
authentication service or cashier login.

### Developer

Jarred R. Calagos
Member 6 - Order Status Display
Restaurant System Final Project
