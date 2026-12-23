const monoBase = new URL("../../", document.currentScript.src);

async function customerRole() {
    // Storefront scripts start a catalog request before this handler runs.
    const role = await window.monoCatalogRole;
    if (role) return role;

    const response = await fetch(window.monoAPI + "/me", { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (response.status === 401) return "guest";
    if (!response.ok) throw new Error("Session check failed.");
    return (await response.json()).role;
}

document.addEventListener("DOMContentLoaded", async () => {
    const actions = document.getElementById("header-actions");
    if (!actions || window.monoLeavingStaff) return;

    try {
        const role = await customerRole();
        if (role === "admin" || role === "super_admin") {
            const area = role === "admin" ? "admin" : "superadmin";
            location.replace(new URL(area + "/dashboard.html", monoBase));
            return;
        }
        if (role === "guest") {
            actions.innerHTML = `
                <a href="${monoBase}customer/login.html" class="btn btn-secondary">Login</a>
                <a href="${monoBase}customer/register.html" class="btn btn-primary">Sign Up</a>`;
            return;
        }

        actions.innerHTML = `
            <a href="${monoBase}customer/profile.html" class="btn btn-secondary">My Account</a>
            <button class="btn btn-primary" id="customer-logout">Logout</button>`;

        if (role === "pelanggan") {
            const orders = document.createElement("a");
            orders.href = new URL("customer/orders.html", monoBase);
            orders.textContent = "My Orders";
            document.getElementById("store-nav").append(orders);
            const cart = document.createElement("a");
            cart.className = "btn btn-secondary";
            cart.href = new URL("customer/cart.html", monoBase);
            cart.textContent = "Cart";
            actions.prepend(cart);
        }
        const logout = document.getElementById("customer-logout");
        logout.addEventListener("click", async () => {
            logout.disabled = true;
            try {
                const response = await fetch(window.monoAPI + "/logout", {
                    method: "POST", credentials: "include"
                });
                if (!response.ok) throw new Error();
                location.href = new URL("index.html", monoBase);
            } catch {
                logout.disabled = false;
                alert("Logout failed. Please try again.");
            }
        });
    } catch (error) {
        console.error(error);
        actions.textContent = "Unable to verify session.";
    }
});
