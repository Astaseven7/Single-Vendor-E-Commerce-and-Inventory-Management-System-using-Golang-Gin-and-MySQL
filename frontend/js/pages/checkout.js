
document.addEventListener("DOMContentLoaded", () => {
    const checkoutForm = document.getElementById("checkout-form");
    const checkoutItems = document.getElementById("checkout-items");

    if (!checkoutForm || !checkoutItems) return;

    const shippingFee = 15000;

    function getProductsData() {
        if (typeof getProducts === "function") {
            return getProducts();
        }

        try {
            return JSON.parse(
                localStorage.getItem("monoProducts") || "[]"
            );
        } catch (error) {
            console.error("Unable to load products:", error);
            return [];
        }
    }

    function saveProductsData(products) {
        if (typeof saveProducts === "function") {
            return saveProducts(products);
        }

        try {
            localStorage.setItem("monoProducts", JSON.stringify(products));
            return true;
        } catch (error) {
            console.error("Unable to save products:", error);
            return false;
        }
    }

    function formatPrice(price) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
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

    function getCheckoutProducts() {
        const cart = getCart();
        const products = getProductsData();

        return cart.map(item => {
            const product = products.find(
                product =>
                    String(product.id) === String(item.productId)
            );

            if (!product) return null;

            return {
                ...product,
                quantity: Number(item.quantity)
            };
        }).filter(Boolean);
    }

    function renderCheckout() {
        const items = getCheckoutProducts();

        if (items.length === 0) {
            window.location.href = "cart.html";
            return;
        }

        let subtotal = 0;

        checkoutItems.innerHTML = items.map(item => {
            const itemTotal = item.price * item.quantity;
            subtotal += itemTotal;

            return `
                <div class="checkout-item">
                    <span>
                        ${escapeHTML(item.name)} × ${item.quantity}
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

    checkoutForm.addEventListener("submit", event => {
        event.preventDefault();

        const cart = getCart();
        const products = getProductsData();

        if (cart.length === 0) {
            alert("Your cart is empty.");
            window.location.href = "cart.html";
            return;
        }

        const items = cart.map(cartItem => {
            const product = products.find(
                product =>
                    String(product.id) === String(cartItem.productId)
            );

            if (!product) return null;

            return {
                ...product,
                quantity: Number(cartItem.quantity)
            };
        });

        if (items.some(item => item === null)) {
            alert("One or more products are no longer available.");
            window.location.href = "cart.html";
            return;
        }

        const invalidStock = items.some(item => {
            const stock = Number(item.stock) || 0;

            return (
                !Number.isInteger(item.quantity) ||
                item.quantity < 1 ||
                item.quantity > stock
            );
        });

        if (invalidStock) {
            alert("One or more product quantities exceed available stock.");
            window.location.href = "cart.html";
            return;
        }

        const paymentMethod = document.querySelector(
            'input[name="payment"]:checked'
        );

        if (!paymentMethod) {
            alert("Please select a payment method.");
            return;
        }

        const subtotal = items.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        const order = {
            orderId: "MONO-" + Date.now(),
            date: new Date().toISOString(),

            customer: {
                name: document.getElementById("customer-name").value.trim(),
                email: document.getElementById("customer-email").value.trim(),
                phone: document.getElementById("customer-phone").value.trim(),
                address: document.getElementById("customer-address").value.trim(),
                city: document.getElementById("customer-city").value.trim(),
                postalCode: document.getElementById("customer-postal").value.trim()
            },

            paymentMethod: paymentMethod.value,

            items: items.map(item => ({
                productId: item.id,
                name: item.name,
                price: item.price,
                quantity: item.quantity
            })),

            subtotal,
            shippingFee,
            total: subtotal + shippingFee,
            status: "Pending"
        };

        const updatedProducts = products.map(product => {
            const orderedItem = items.find(
                item => String(item.id) === String(product.id)
            );

            if (!orderedItem) return product;

            return {
                ...product,
                stock: Number(product.stock) - orderedItem.quantity
            };
        });

        if (!saveProductsData(updatedProducts)) {
            alert("Unable to complete your order. Please try again.");
            return;
        }

        let orders = [];

        try {
            orders = JSON.parse(
                localStorage.getItem("monoOrders") || "[]"
            );

            if (!Array.isArray(orders)) orders = [];
        } catch (error) {
            console.error("Unable to load orders:", error);
        }

        orders.push(order);

        try {
            localStorage.setItem("monoOrders", JSON.stringify(orders));
            localStorage.removeItem("monoCart");
        } catch (error) {
            console.error("Unable to save order:", error);
            alert("Unable to save your order. Please try again.");
            return;
        }

        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description: `New order created: ${order.orderId}`,
                actor: order.customer.name,
                module: "Orders",
                type: "Create"
            });
        }

        checkoutForm.hidden = true;

        document.getElementById("order-success").hidden = false;

        document.getElementById("success-order-id").textContent =
            order.orderId;
    });

    renderCheckout();
});
