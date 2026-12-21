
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

    loginForm.addEventListener("submit", function (event) {
        event.preventDefault();

        hideMessage();

        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;

        if (!email || !password) {
            showMessage("Please complete all fields.");
            return;
        }

        let superAdmin;

        try {
            superAdmin = JSON.parse(
                localStorage.getItem("monoSuperAdmin")
            );
        } catch (error) {
            showMessage("Unable to read account data.");
            return;
        }

        if (!superAdmin) {
            showMessage("Super Admin account has not been configured.");
            return;
        }

        // Frontend prototype only.
        // Replace with server-side authentication later.

        if (
            email !== String(superAdmin.email || "").toLowerCase() ||
            password !== String(superAdmin.password || "")
        ) {
            showMessage("Invalid email or password.");
            return;
        }

        // CREATE SESSION

        const session = {
            email: superAdmin.email,
            role: "super-admin",
            loginAt: new Date().toISOString()
        };

        sessionStorage.setItem(
            "monoSuperAdminSession",
            JSON.stringify(session)
        );

        if (rememberMe.checked) {
            localStorage.setItem(
                "monoSuperAdminRemembered",
                email
            );
        } else {
            localStorage.removeItem("monoSuperAdminRemembered");
        }

        showMessage("Login successful. Redirecting...", "success");

        loginButton.disabled = true;
        loginButton.textContent = "Signing In...";

        setTimeout(function () {
            window.location.href = "dashboard.html";
        }, 700);
    });

    // REMEMBERED EMAIL

    const rememberedEmail = localStorage.getItem(
        "monoSuperAdminRemembered"
    );

    if (rememberedEmail) {
        emailInput.value = rememberedEmail;
        rememberMe.checked = true;
    }

    // FORGOT PASSWORD

    forgotPassword.addEventListener("click", function (event) {
        event.preventDefault();

        showMessage(
            "Please contact the system owner to reset your account."
        );
    });

});
