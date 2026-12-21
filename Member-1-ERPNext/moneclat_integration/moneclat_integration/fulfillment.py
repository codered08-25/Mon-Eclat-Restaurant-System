import frappe


@frappe.whitelist(methods=["POST"])
def update_status(order_no: str, target_status: str):

    if frappe.session.user != "api@moneclat.example":
        frappe.throw("Unauthorized", frappe.PermissionError)

    order = frappe.get_doc(
        "Sales Order", order_no, for_update=True
    )

    order.check_permission("write")

    if not order.custom_restaurant_order:
        frappe.throw("Not a restaurant order")

    if order.company != "Mon Éclat":
        frappe.throw("Invalid company")

    if order.docstatus != 1:
        frappe.throw("Order is not submitted")

    if order.custom_payment_status != "PAID":
        frappe.throw("Order must be paid first")

    transitions = {
        "RECEIVED": "PREPARING",
        "PREPARING": "READY",
        "READY": "COMPLETED"
    }

    current_status = order.custom_fulfillment_status

    if current_status == target_status:
        return {
            "order_no": order.name,
            "payment_status": "PAID",
            "fulfillment_status": current_status,
            "message": "Status already updated"
        }

    if transitions.get(current_status) != target_status:
        frappe.throw("Invalid status transition")

    frappe.db.set_value(
        "Sales Order",
        order.name,
        "custom_fulfillment_status",
        target_status
    )

    return {
        "order_no": order.name,
        "payment_status": "PAID",
        "fulfillment_status": target_status
    }
