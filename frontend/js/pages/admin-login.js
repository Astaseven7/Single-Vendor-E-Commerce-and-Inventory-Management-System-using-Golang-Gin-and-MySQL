(function () {
    const API = window.monoAPI;

    const loginForm = document.getElementById("admin-login-form");
    if (!loginForm) return;

    const usernameInput = document.getElementById("login-username");
    const passwordInput = document.getElementById("login-password");
    const errorElement = document.getElementById("login-error");
    const loginButton = document.getElementById("login-button");

    function showError(message) {
        errorElement.textContent = message;
        errorElement.style.display = "block";
    }

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (loginButton.disabled) return;

        errorElement.textContent = "";
        errorElement.style.display = "none";

        const username = usernameInput.value.trim();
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
                body: JSON.stringify({
                    username,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                showError(result.message || "Login failed.");
                return;
            }

            if (result.user?.role !== "admin") {
                await fetch(`${API}/logout`, {
                    method: "POST",
                    credentials: "include"
                });

                showError("This account is not an admin account.");
                return;
            }

            window.location.replace("dashboard.html");

        } catch (error) {
            console.error(error);
            showError("Unable to connect to the server.");
        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    });
})();
