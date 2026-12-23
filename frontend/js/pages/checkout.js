
document.addEventListener("DOMContentLoaded", () => {
    const checkoutForm = document.getElementById("checkout-form");
    const checkoutItems = document.getElementById("checkout-items");

    if (!checkoutForm || !checkoutItems) return;

    const shippingFee = 0;

    function formatPrice(price) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 2
        }).format(Number(price) || 0);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function getCart() {
        try {
            const cart = JSON.parse(
                localStorage.getItem("monoCart") || "[]"
            );

            return Array.isArray(cart) ? cart : [];
        } catch (error) {
            console.error("Unable to load cart:", error);
            return [];
        }
    }

    const submit = checkoutForm.querySelector('[type="submit"]');
    submit.disabled = true;
    let items = [];
    const original = getCart();
    const snapshot = JSON.stringify(original);
    let customer;
    async function read(path) {
        const response = await fetch(window.monoAPI + path, {credentials: "include", cache: "no-store", signal: AbortSignal.timeout(12000)});
        if (response.status === 401) location.replace("login.html");
        if (!response.ok) throw new Error();
        return response.json();
    }

    async function init() {
        if (original.length > 100) throw new Error();
        if (!original.length) return location.replace("cart.html");
        const profile = await read("/profile");
        customer = profile.id_pelanggan;
        for (const field of ["name", "email", "phone", "address", "city", "postal"]) {
            const input = document.getElementById("customer-" + field);
            input.value = profile[field] || "";
            input.readOnly = true;
        }
        if (!profile.phone || !profile.address || !profile.city || !profile.postal) {
            checkoutItems.textContent = "Complete your profile before placing an order.";
            return;
        }
        for (const entry of original) {
            if (!/^api:[1-9][0-9]*$/.test(entry.productId)) throw new Error();
            const {data} = await read("/produk/" + entry.productId.slice(4));
            const quantity = Number(entry.quantity);
            if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error();
            items.push({id: data.id_produk, name: data.nama_produk, price: Number(data.harga), quantity});
        }
        renderCheckout();
        submit.disabled = false;
    }

    function renderCheckout() {
        let subtotal = 0;

        checkoutItems.innerHTML = items.map(item => {
            const itemTotal = item.price * item.quantity;
            subtotal += itemTotal;

            return `
                <div class="checkout-item">
                    <span>
                        ${monoImage(item.name,36)} ${escapeHTML(item.name)} × ${item.quantity}
                    </span>

                    <span>${formatPrice(itemTotal)}</span>
                </div>
            `;
        }).join("");

        document.getElementById("checkout-subtotal").textContent =
            formatPrice(subtotal);

        document.getElementById("checkout-shipping").textContent =
            formatPrice(shippingFee);

        document.getElementById("checkout-total").textContent =
            formatPrice(subtotal + shippingFee);
    }

    checkoutForm.addEventListener("submit", async event => {
        event.preventDefault();
        if (submit.disabled || checkoutForm.hidden) return;
        const payment = checkoutForm.querySelector('input[name="payment"]:checked');
        if (!payment) return;
        submit.disabled = true;
        async function place() {
            if (JSON.stringify(getCart()) !== snapshot) throw new Error("Cart changed. Reload before ordering.");
            const lines = items.map(item => ({id_produk: item.id, jumlah: item.quantity}));
            const slot = "monoPendingCheckout:" + customer;
            const basket = JSON.stringify(lines);
            let pending = JSON.parse(localStorage.getItem(slot) || "null");
            if (pending && (pending.basket !== basket || pending.payment !== payment.value)) {
                if (!confirm("A previous checkout may have succeeded. Check My Orders first. Start a different order?")) return;
                pending = null;
            }
            pending ??= {key: crypto.randomUUID(), basket, payment: payment.value};
            localStorage.setItem(slot, JSON.stringify(pending));
            const response = await fetch(window.monoAPI + "/checkout", {
                method: "POST", credentials: "include", signal: AbortSignal.timeout(60000),
                headers: {"Content-Type": "application/json", "Idempotency-Key": pending.key},
                body: JSON.stringify({id_pelanggan: customer, items: lines, metode_pembayaran: pending.payment})
            });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || "Checkout failed.");
            if (!Array.isArray(result.sale_ids) || result.sale_ids.length !== lines.length) throw new Error();
            if (JSON.stringify(getCart()) === snapshot) localStorage.removeItem("monoCart");
            localStorage.removeItem(slot);
            checkoutForm.hidden = true;
            document.getElementById("success-order-id").textContent = result.sale_ids.join(", ");
            document.getElementById("order-success").hidden = false;
        }
        try {
            if (navigator.locks) await navigator.locks.request("mono-checkout", place);
            else await place();
        } catch (error) {
            alert((error.message || "Unable to confirm the order.") + " Check My Orders or retry with the same cart and payment.");
        } finally {
            submit.disabled = checkoutForm.hidden;
        }
    });

    init().catch(() => {
        checkoutItems.textContent = "Unable to verify your profile or cart. Check available stock and sign in again.";
    });
});
