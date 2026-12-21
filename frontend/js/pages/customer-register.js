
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

    registerForm.addEventListener("submit", function (event) {
        event.preventDefault();

        clearError();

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

        showError("Registration service is not connected yet.");

        registerButton.disabled = false;
        registerButton.textContent = "Create Account";
    });
})();
