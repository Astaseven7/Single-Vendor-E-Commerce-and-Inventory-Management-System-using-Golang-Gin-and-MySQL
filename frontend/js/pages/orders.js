
document.addEventListener("DOMContentLoaded", () => {
    const ordersList = document.getElementById("orders-list");
    const emptyMessage = document.getElementById("orders-empty");
    const orderFilter = document.getElementById("order-filter");

    if (!ordersList || !emptyMessage || !orderFilter) return;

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

    function getOrders() {
        try {
            const orders = JSON.parse(
                localStorage.getItem("monoOrders") || "[]"
            );

            return Array.isArray(orders) ? orders : [];
        } catch (error) {
            console.error("Unable to load orders:", error);
            return [];
        }
    }

    function saveOrders(orders) {
        try {
            localStorage.setItem("monoOrders", JSON.stringify(orders));
            return true;
        } catch (error) {
            console.error("Unable to save orders:", error);
            return false;
        }
    }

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

    function formatDate(date) {
        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Unknown date";
        }

        return parsedDate.toLocaleDateString("id-ID", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    function logActivity(description) {
        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description,
                actor: "Customer",
                module: "Orders",
                type: "Update"
            });
        }
    }

    function renderOrders() {
        const orders = getOrders();
        const filter = orderFilter.value;

        const filteredOrders = orders
            .filter(order =>
                filter === "all" || order.status === filter
            )
            .slice()
            .reverse();

        ordersList.innerHTML = "";

        emptyMessage.hidden = filteredOrders.length !== 0;

        filteredOrders.forEach(order => {
            const orderCard = document.createElement("article");
            orderCard.className = "order-card";

            const items = Array.isArray(order.items) ? order.items : [];

            const productsHTML = items.map(item => `
                <div class="order-product">
                    <span>
                        ${escapeHTML(item.name)} × ${Number(item.quantity) || 0}
                    </span>

                    <span>
                        ${formatPrice(
                            (Number(item.price) || 0) *
                            (Number(item.quantity) || 0)
                        )}
                    </span>
                </div>
            `).join("");

            const statusClass = String(order.status || "pending")
                .toLowerCase()
                .replace(/[^a-z0-9-]/g, "");

            orderCard.innerHTML = `
                <div class="order-card-header">
                    <div>
                        <div class="order-id">
                            ${escapeHTML(order.orderId)}
                        </div>

                        <div class="order-date">
                            Ordered on ${formatDate(order.date)}
                        </div>
                    </div>

                    <span class="order-status ${statusClass}">
                        ${escapeHTML(order.status)}
                    </span>
                </div>

                <div class="order-card-body">
                    ${productsHTML}

                    <div class="order-product">
                        <span>Payment Method</span>
                        <span>${escapeHTML(order.paymentMethod)}</span>
                    </div>
                </div>

                <div class="order-card-footer">
                    <div class="order-total">
                        Total:
                        <strong>${formatPrice(order.total)}</strong>
                    </div>

                    <div class="order-actions">
                        <button
                            class="view-order"
                            data-id="${escapeHTML(order.orderId)}"
                        >
                            View Details
                        </button>

                        ${order.status === "Pending" ? `
                            <button
                                class="cancel-order"
                                data-id="${escapeHTML(order.orderId)}"
                            >
                                Cancel Order
                            </button>
                        ` : ""}
                    </div>
                </div>
            `;

            ordersList.appendChild(orderCard);
        });
    }

    function viewOrderDetails(orderId) {
        const order = getOrders().find(
            item => String(item.orderId) === String(orderId)
        );

        if (!order) return;

        const items = Array.isArray(order.items) ? order.items : [];

        const productDetails = items.map(item =>
            `${item.name} × ${item.quantity} — ${formatPrice(
                item.price * item.quantity
            )}`
        ).join("\n");

        alert(
            `Order ID: ${order.orderId}\n` +
            `Date: ${formatDate(order.date)}\n` +
            `Status: ${order.status}\n\n` +
            `Products:\n${productDetails}\n\n` +
            `Payment: ${order.paymentMethod}\n` +
            `Subtotal: ${formatPrice(order.subtotal)}\n` +
            `Shipping: ${formatPrice(order.shippingFee)}\n` +
            `Total: ${formatPrice(order.total)}`
        );
    }

    function cancelOrder(orderId) {
        const orders = getOrders();

        const order = orders.find(
            item => String(item.orderId) === String(orderId)
        );

        if (!order || order.status !== "Pending") return;

        const confirmed = confirm(
            "Are you sure you want to cancel this order?"
        );

        if (!confirmed) return;

        // Restore stock for every product in the cancelled order.
        const products = getProductsData();
        const items = Array.isArray(order.items) ? order.items : [];

        const updatedProducts = products.map(product => {
            const orderedItem = items.find(
                item =>
                    String(item.productId) === String(product.id)
            );

            if (!orderedItem) return product;

            return {
                ...product,
                stock:
                    (Number(product.stock) || 0) +
                    (Number(orderedItem.quantity) || 0)
            };
        });

        if (!saveProductsData(updatedProducts)) {
            alert("Unable to restore product stock. Please try again.");
            return;
        }

        order.status = "Cancelled";

        if (!saveOrders(orders)) {
            alert("Unable to update the order. Please try again.");
            return;
        }

        logActivity(`Customer cancelled order: ${order.orderId}`);

        renderOrders();
    }

    orderFilter.addEventListener("change", renderOrders);

    ordersList.addEventListener("click", event => {
        const viewButton = event.target.closest(".view-order");
        const cancelButton = event.target.closest(".cancel-order");

        if (viewButton) {
            viewOrderDetails(viewButton.dataset.id);
        }

        if (cancelButton) {
            cancelOrder(cancelButton.dataset.id);
        }
    });

    renderOrders();
});
