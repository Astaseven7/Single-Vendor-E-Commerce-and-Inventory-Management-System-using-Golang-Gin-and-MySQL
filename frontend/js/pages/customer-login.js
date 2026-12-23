
(function () {
    const API = window.monoAPI;

    const loginForm = document.getElementById("customer-login-form");
    if (!loginForm) return;

    const emailInput = document.getElementById("customer-email");
    const passwordInput = document.getElementById("customer-password");
    const errorElement = document.getElementById("customer-login-error");
    const loginButton = document.getElementById("customer-login-button");

    if (new URLSearchParams(location.search).get("registered") === "1") {
        const notice = document.createElement("p");
        notice.setAttribute("role", "status");
        notice.textContent = "Account created. Sign in to continue.";
        loginForm.prepend(notice);
    }

    function showError(message) {
        errorElement.textContent = message;
        errorElement.style.display = "block";
    }

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (loginButton.disabled) return;

        errorElement.textContent = "";
        errorElement.style.display = "none";

        const username = emailInput.value.trim();
        const password = passwordInput.value;

        if (!username || !password) {
            showError("Please complete all fields.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Signing In...";

        try {
            const response = await fetch(`${API}/login`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ username, password })
            });

            const result = await response.json();

            if (!response.ok) {
                showError(result.message || "Login failed.");
                return;
            }

            if (result.user?.role !== "pelanggan") {
                await fetch(`${API}/logout`, {
                    method: "POST",
                    credentials: "include"
                });

                showError("This account is not a customer account.");
                return;
            }

            localStorage.removeItem("monoCustomerLoggedIn");
            localStorage.removeItem("monoCustomerUsername");

            window.location.href = "../index.html";

        } catch (error) {
            showError("Unable to connect to the server.");
            console.error(error);
        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    });
})();
