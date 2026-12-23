
(function () {
    const registerForm = document.getElementById("customer-register-form");

    if (!registerForm) return;

    const nameInput = document.getElementById("register-name");
    const emailInput = document.getElementById("register-email");
    const passwordInput = document.getElementById("register-password");
    const confirmPasswordInput = document.getElementById("register-confirm-password");

    const errorElement = document.getElementById("customer-register-error");
    const registerButton = document.getElementById("customer-register-button");

    function showError(message) {
        errorElement.textContent = message;
        errorElement.style.display = "block";
    }

    function clearError() {
        errorElement.textContent = "";
        errorElement.style.display = "none";
    }

    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (registerButton.disabled) return;
        clearError();
        const username = document.getElementById("register-username").value.trim();

        const name = nameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (!name || !email || !password || !confirmPassword) {
            showError("Please complete all fields.");
            return;
        }

        if (password.length < 8) {
            showError("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showError("Passwords do not match.");
            return;
        }

        registerButton.disabled = true;
        registerButton.textContent = "Creating Account...";

        try {
            const response = await fetch(window.monoAPI + "/register", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, username, email, password })
            });
            const result = await response.json();
            if (!response.ok) {
                showError(result.message || "Registration failed.");
                return;
            }
            window.location.assign("login.html?registered=1");
        } catch {
            showError("Unable to confirm registration. Check your connection before trying again.");
        } finally {
            registerButton.disabled = false;
            registerButton.textContent = "Create Account";
        }
    });
})();
