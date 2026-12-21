import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

def execute():
    custom_fields = {
        "Sales Order": [
            {
                "fieldname": "custom_restaurant_order",
                "label": "Restaurant Order",
                "fieldtype": "Check",
                "default": "0",
                "insert_after": "customer"
            },
            {
                "fieldname": "custom_payment_status",
                "label": "Payment Status",
                "fieldtype": "Select",
                "options": "PENDING\nPAID",
                "default": "PENDING",
                "insert_after": "customer"
            },
            {
                "fieldname": "custom_fulfillment_status",
                "label": "Fulfillment Status",
                "fieldtype": "Select",
                "options": "RECEIVED\nPREPARING\nREADY\nCOMPLETED",
                "default": "RECEIVED",
                "insert_after": "custom_payment_status"
            }
        ]
    }

    create_custom_fields(custom_fields, update=False)
    frappe.db.commit()
    print("Restaurant custom fields initialized.")
