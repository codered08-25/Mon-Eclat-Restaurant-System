# Database Setup Guide

## Ohm Sweet Ohm - Pizzeria & Soda

## Database Technologies

- MariaDB
- ERPNext
- Frappe Framework

## Database Responsibilities

ERPNext manages the following restaurant records:

- Menu items
- Item prices
- Customer records
- Sales orders
- Sales invoices
- Payment entries
- Warehouse records
- Inventory records

## Required ERPNext Configuration

1. Install Frappe Framework and ERPNext.
2. Create an ERPNext site.
3. Configure the restaurant company.
4. Configure warehouses.
5. Create restaurant menu items.
6. Configure the Standard Selling price list.
7. Configure the API integration user.
8. Install the custom restaurant integration app.
9. Configure the FastAPI environment variables.

## Custom Sales Order Fields

| Field | Purpose |
|---|---|
| custom_restaurant_order | Identifies restaurant orders |
| custom_payment_status | Tracks payment status |
| custom_fulfillment_status | Tracks order fulfillment |

## Custom Integration

The restaurant integration source code is located in:

Member-1-ERPNext/moneclat_integration/

## Environment Configuration

Use Member-1-ERPNext/.env.example as a template.

Actual credentials must remain in a local .env file.

## Database Security

- Do not upload production database backups.
- Do not upload passwords or API secrets.
- Restrict database access to authorized users.
- Use sanitized sample data for demonstrations.

## Verification Status

This document describes the database setup requirements.
Automated database initialization scripts and a complete
database restoration procedure require further verification.

## Verified Database Configuration

| Setting | Value |
|---|---|
| Company | Mon Éclat |
| Abbreviation | MÉ |
| Currency | PHP |
| Country | Philippines |
| Price List | Standard Selling |

## Required Warehouses

- Goods In Transit - MÉ
- Finished Goods - MÉ
- Work In Progress - MÉ
- Stores - MÉ

## Initialization Script

setup_custom_fields.py defines the three required
Sales Order custom fields using the Frappe framework.

The script requires an initialized ERPNext site
and an active Frappe context.

Company, warehouse, menu, and price records
require separate configuration.

Fresh installation testing remains pending.
