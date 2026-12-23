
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

    function saveCart(cart) {
        localStorage.setItem("monoCart", JSON.stringify(cart));
    }

    const products = [];
    const notice = document.getElementById("cart-notice");
    const cleanup = document.getElementById("cart-cleanup");
    let renderedCart;
    let purchasable = [];
    const productFor = item => products.find(p => p.id === String(item.productId));
    cleanup.addEventListener("click", () => {
        if (JSON.stringify(getCart()) !== renderedCart) return location.reload();
        try {
            saveCart(purchasable);
            location.assign("checkout.html");
        } catch {
            notice.textContent = "Unable to update the cart. Please try again.";
        }
    });
    async function loadCart() {
        checkoutButton.removeAttribute("href");
        const cart = getCart();
        if (cart.length > 100) throw new Error("Cart limit is 100 products.");
        for (const entry of cart) {
            const id = String(entry.productId);
            const missing = {id, name: "No longer listed", missing: true, stock: 0, price: 0};
            if (!/^api:[1-9][0-9]*$/.test(id)) {
                products.push({...missing, name: "Item from an older cart"});
                continue;
            }
            const response = await fetch(window.monoAPI + "/produk/" + id.slice(4), {
                credentials: "include", signal: AbortSignal.timeout(12000)
            });
            if (response.status === 404) {
                products.push(missing);
                continue;
            }
            if (response.status === 401) return location.replace("login.html");
            if (!response.ok) throw new Error("Unable to load the cart. Reload to retry.");
            const {data} = await response.json();
            products.push({id, name:data.nama_produk, price:data.harga, stock:data.stok, category:data.kategori});
        }
        if (JSON.stringify(getCart()) !== JSON.stringify(cart)) return location.reload();
        renderCart();
    }

    function renderCart() {
        const cart = getCart();

        cartContainer.innerHTML = "";

        let subtotal = 0;

        renderedCart = JSON.stringify(cart);
        emptyMessage.hidden = cart.length !== 0;
        purchasable = cart.filter(item => !productFor(item)?.missing);
        const missing = cart.length - purchasable.length;
        const valid = purchasable.length > 0 && purchasable.every(item => {
            const product = productFor(item);
            return product && Number.isSafeInteger(item.quantity) &&
                item.quantity > 0 && item.quantity <= product.stock;
        });
        cleanup.hidden = !(missing && valid);
        checkoutButton.hidden = !cleanup.hidden;
        if (valid && !missing) checkoutButton.href = "checkout.html";
        else checkoutButton.removeAttribute("href");
        checkoutButton.setAttribute("aria-disabled", String(!valid || !!missing));
        notice.textContent = !cart.length ? "" :
            !purchasable.length ? "No products in this cart are available. Remove them and choose a product from the catalog." :
            !valid ? "Remove out-of-stock items or adjust the quantities before checkout." :
            missing ? "Unavailable items are excluded from the total. Remove them to continue with the remaining products." : "";

        cart.forEach(item => {
            const product = productFor(item);
            if (!product) return;
            const stock = Number(product.stock) || 0;
            const quantity = Number(item.quantity) || 1;
            const itemSubtotal = product.price * quantity;

            subtotal += itemSubtotal;

            const cartItem = document.createElement("article");

            cartItem.className = "cart-item";

            cartItem.innerHTML = `
                <div class="cart-product">
                    <span class="cart-thumbnail" aria-hidden="true">
                        ${monoImage(product.name,56)}
                    </span>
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
                    ${product.missing ? "&mdash;" : formatPrice(product.price)}
                </div>

                <div>
                    <input ${product.missing ? "hidden" : ""}
                        type="number"
                        class="cart-quantity"
                        aria-label="Quantity for ${escapeHTML(product.name)}"
                        data-id="${escapeHTML(product.id)}"
                        value="${quantity}"
                        min="1"
                        max="${stock}"
                        ${stock <= 0 ? "disabled" : ""}
                    >
                    ${
                        product.missing ? "<small>Unavailable</small>" : stock <= 0
                            ? '<small>Out of stock</small>'
                            : quantity > stock
                                ? '<small>Stock limit exceeded</small>'
                                : ""
                    }
                </div>

                <div class="cart-subtotal">
                    ${product.missing ? "&mdash;" : formatPrice(itemSubtotal)}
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

        const product = products.find(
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

    loadCart().catch(error => {
        cartContainer.textContent = error.message;
    });
});
