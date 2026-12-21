"use strict";
const msg = document.getElementById("welcome-message");
if (sessionStorage.getItem("pendingOrder")) {
  msg.textContent = "A previous order is not confirmed. Ask the cashier to verify it before placing another order.";
}
document.querySelectorAll("[data-type]").forEach(button => {
  button.addEventListener("click", () => {
    sessionStorage.setItem("orderType", button.dataset.type);
    window.location.href = "/menu.html";
  });
});
