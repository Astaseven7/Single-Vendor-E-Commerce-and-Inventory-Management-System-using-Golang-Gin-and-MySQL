
document.addEventListener("DOMContentLoaded", function () {

    // MONO - SUPER ADMIN LOGIN

    const loginForm = document.getElementById("super-admin-login-form");
    const emailInput = document.getElementById("email");
    const passwordInput = document.getElementById("password");
    const rememberMe = document.getElementById("remember-me");
    const loginMessage = document.getElementById("login-message");
    const loginButton = document.getElementById("login-button");
    const forgotPassword = document.getElementById("forgot-password");

    // SHOW MESSAGE

    function showMessage(message, type = "error") {
        loginMessage.textContent = message;
        loginMessage.style.display = "block";

        loginMessage.style.color =
            type === "success" ? "#27834a" : "#c0392b";
    }

    function hideMessage() {
        loginMessage.textContent = "";
        loginMessage.style.display = "none";
    }

    // LOGIN PROCESS

    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (loginButton.disabled) return;
        hideMessage();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showMessage("Please complete all fields.");
            return;
        }

        loginButton.disabled = true;
        try {
            const response = await fetch(window.monoAPI + "/login", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: email, password })
            });
            const result = await response.json();
            if (!response.ok) {
                showMessage(result.message || "Login failed.");
                return;
            }
            if (result.user?.role !== "super_admin") {
                await fetch(window.monoAPI + "/logout", { method: "POST", credentials: "include" });
                showMessage("A super administrator account is required.");
                return;
            }
            try {
                if (rememberMe.checked) localStorage.setItem("monoSuperAdminRemembered", email);
                else localStorage.removeItem("monoSuperAdminRemembered");
            } catch {
                // Remembering a username is optional.
            }
            location.replace("dashboard.html");
        } catch {
            showMessage("Unable to confirm login. Please try again.");
        } finally {
            loginButton.disabled = false;
        }
    });

    // REMEMBERED EMAIL

    try {
        const remembered = localStorage.getItem("monoSuperAdminRemembered");
        if (remembered) {
            emailInput.value = remembered;
            rememberMe.checked = true;
        }
    } catch {
        // The login form works with browser storage disabled.
    }

    // FORGOT PASSWORD

    forgotPassword.addEventListener("click", function (event) {
        event.preventDefault();

        showMessage(
            "Please contact the system owner to reset your account."
        );
    });

});
