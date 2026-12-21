
document.addEventListener("DOMContentLoaded", () => {
    const cartContainer = document.getElementById("cart-items");
    const emptyMessage = document.getElementById("cart-empty");
    const subtotalElement = document.getElementById("cart-subtotal");
    const totalElement = document.getElementById("cart-total");
    const checkoutButton = document.getElementById("checkout-btn");

    if (
        !cartContainer ||
        !emptyMessage ||
        !subtotalElement ||
        !totalElement ||
        !checkoutButton
    ) return;

    function getProductsData() {
        if (typeof getProducts === "function") {
            return getProducts();
        }

        try {
            return JSON.parse(localStorage.getItem("monoProducts")) || [];
        } catch (error) {
            console.error("Unable to load products:", error);
            return [];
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

    function saveCart(cart) {
        localStorage.setItem("monoCart", JSON.stringify(cart));
    }

    function renderCart() {
        const cart = getCart();
        const products = getProductsData();

        cartContainer.innerHTML = "";

        let subtotal = 0;

        const validItems = cart.filter(item =>
            products.some(product =>
                String(product.id) === String(item.productId)
            )
        );

        if (validItems.length !== cart.length) {
            saveCart(validItems);
        }

        emptyMessage.hidden = validItems.length !== 0;

        checkoutButton.style.pointerEvents =
            validItems.length === 0 ? "none" : "auto";

        checkoutButton.style.opacity =
            validItems.length === 0 ? "0.5" : "1";

        validItems.forEach(item => {
            const product = products.find(
                product =>
                    String(product.id) === String(item.productId)
            );

            const stock = Number(product.stock) || 0;
            const quantity = Number(item.quantity) || 1;
            const itemSubtotal = product.price * quantity;

            subtotal += itemSubtotal;

            const cartItem = document.createElement("article");

            cartItem.className = "cart-item";

            cartItem.innerHTML = `
                <div class="cart-product">
                    <img
                        src="${escapeHTML(product.image)}"
                        alt="${escapeHTML(product.name)}"
                    >

                    <div class="cart-product-info">
                        <h3>${escapeHTML(product.name)}</h3>
                        <p>${escapeHTML(product.category)}</p>

                        <button
                            class="cart-remove"
                            data-id="${escapeHTML(product.id)}"
                        >
                            Remove
                        </button>
                    </div>
                </div>

                <div class="cart-price">
                    ${formatPrice(product.price)}
                </div>

                <div>
                    <input
                        type="number"
                        class="cart-quantity"
                        data-id="${escapeHTML(product.id)}"
                        value="${quantity}"
                        min="1"
                        max="${stock}"
                        ${stock <= 0 ? "disabled" : ""}
                    >
                    ${
                        stock <= 0
                            ? '<small>Out of stock</small>'
                            : quantity > stock
                                ? '<small>Stock limit exceeded</small>'
                                : ""
                    }
                </div>

                <div class="cart-subtotal">
                    ${formatPrice(itemSubtotal)}
                </div>
            `;

            cartContainer.appendChild(cartItem);
        });

        subtotalElement.textContent = formatPrice(subtotal);
        totalElement.textContent = formatPrice(subtotal);
    }

    cartContainer.addEventListener("click", event => {
        const button = event.target.closest(".cart-remove");

        if (!button) return;

        const productId = button.dataset.id;

        const updatedCart = getCart().filter(
            item => String(item.productId) !== String(productId)
        );

        saveCart(updatedCart);
        renderCart();
    });

    cartContainer.addEventListener("change", event => {
        if (!event.target.classList.contains("cart-quantity")) return;

        const productId = event.target.dataset.id;
        const quantity = Number(event.target.value);

        const product = getProductsData().find(
            item => String(item.id) === String(productId)
        );

        if (!product) {
            alert("This product is no longer available.");
            renderCart();
            return;
        }

        const stock = Number(product.stock) || 0;

        if (
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > stock
        ) {
            alert("Please enter a valid quantity.");
            renderCart();
            return;
        }

        const cart = getCart();

        const item = cart.find(
            item => String(item.productId) === String(productId)
        );

        if (item) {
            item.quantity = quantity;
        }

        saveCart(cart);
        renderCart();
    });

    renderCart();
});
