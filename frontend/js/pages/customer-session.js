
const monoBase = new URL("../../", document.currentScript.src);

document.addEventListener("DOMContentLoaded", async function () {
    const API = "http://127.0.0.1:8080/api";
    const headerActions = document.getElementById("header-actions");

    if (!headerActions) return;

    function showGuest() {
        headerActions.innerHTML = `
            <a href="${new URL("customer/login.html", monoBase)}"
               class="btn btn-secondary">Login</a>

            <a href="${new URL("customer/register.html", monoBase)}"
               class="btn btn-primary">Sign Up</a>
        `;
    }

    try {
        const response = await fetch(`${API}/me`, {
            credentials: "include",
            cache: "no-store"
        });

        if (response.status === 401) {
            showGuest();
            return;
        }

        if (!response.ok) {
            throw new Error("Session check failed.");
        }

        const user = await response.json();

        if (user.role !== "pelanggan") {
            showGuest();
            return;
        }

        headerActions.innerHTML = `
            <a href="${new URL("customer/profile.html", monoBase)}"
               class="btn btn-secondary">My Account</a>

            <button class="btn btn-primary" id="customer-logout">
                Logout
            </button>
        `;

        document.getElementById("customer-logout")
            .addEventListener("click", async function () {
                try {
                    const response = await fetch(`${API}/logout`, {
                        method: "POST",
                        credentials: "include"
                    });

                    if (!response.ok) {
                        throw new Error("Logout failed.");
                    }

                    window.location.href = new URL("index.html", monoBase);

                } catch (error) {
                    alert("Logout failed. Please try again.");
                }
            });

    } catch (error) {
        console.error(error);
        headerActions.textContent = "Unable to verify session.";
    }
});
