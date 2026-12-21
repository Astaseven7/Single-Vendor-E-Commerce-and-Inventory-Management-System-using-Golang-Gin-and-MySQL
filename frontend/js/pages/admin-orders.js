
const ordersTableBody = document.getElementById("orders-table-body");
const orderSearch = document.getElementById("order-search");
const orderStatusFilter = document.getElementById("order-status-filter");

const ordersEmptyState = document.getElementById("orders-empty-state");

const detailPanel = document.getElementById("order-detail-panel");
const detailOrderId = document.getElementById("detail-order-id");
const detailContent = document.getElementById("order-detail-content");

let orders = [];

const orderStatuses = [
    "Pending",
    "Processing",
    "Shipped",
    "Completed",
    "Cancelled"
];


function loadOrders() {
    try {
        const savedOrders = localStorage.getItem("monoOrders");
        orders = savedOrders ? JSON.parse(savedOrders) : [];

        if (!Array.isArray(orders)) {
            orders = [];
        }

    } catch (error) {
        console.error("Unable to load orders:", error);
        orders = [];
    }
}

function saveOrders() {
    try {
        localStorage.setItem("monoOrders", JSON.stringify(orders));
        return true;

    } catch (error) {
        console.error("Unable to save orders:", error);
        alert("Unable to save order changes. Please try again.");
        return false;
    }
}


function logOrderActivity(description) {
    try {
        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description,
                actor: "Admin",
                module: "Orders",
                type: "Update"
            });
        }
    } catch (error) {
        console.error("Unable to record order activity:", error);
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
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}

function getOrderStatusClass(status) {
    const classes = {
        Pending: "status-pending",
        Processing: "status-processing",
        Shipped: "status-shipped",
        Completed: "status-completed",
        Cancelled: "status-cancelled"
    };

    return classes[status] || "status-pending";
}

function getCustomerName(order) {
    return String(
        order.customer?.name ||
        order.customerName ||
        "Unknown Customer"
    );
}

function getOrderDate(order) {
    const date = new Date(order.date);

    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    return date.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


function renderOrderStats() {
    const activeOrders = orders.filter(
        order => order.status !== "Cancelled"
    );

    const revenue = activeOrders.reduce(
        (total, order) => total + (Number(order.total) || 0),
        0
    );

    document.getElementById("total-orders").textContent =
        orders.length;

    document.getElementById("pending-orders").textContent =
        orders.filter(order => order.status === "Pending").length;

    document.getElementById("processing-orders").textContent =
        orders.filter(order => order.status === "Processing").length;

    document.getElementById("total-revenue").textContent =
        formatPrice(revenue);
}

function renderOrders() {
    const keyword = orderSearch.value.toLowerCase().trim();
    const selectedStatus = orderStatusFilter.value;

    const filteredOrders = orders.filter(order => {
        const orderId = String(order.orderId || "").toLowerCase();
        const customerName = getCustomerName(order).toLowerCase();

        const matchesSearch =
            orderId.includes(keyword) ||
            customerName.includes(keyword);

        const matchesStatus =
            selectedStatus === "all" ||
            order.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    ordersTableBody.innerHTML = "";

    ordersEmptyState.classList.toggle(
        "hidden",
        filteredOrders.length !== 0
    );

    filteredOrders.forEach(order => {
        const row = document.createElement("tr");

        const status = order.status || "Pending";

        const statusOptions = orderStatuses.map(item => `
            <option value="${item}" ${item === status ? "selected" : ""}>
                ${item}
            </option>
        `).join("");

        row.innerHTML = `
            <td>${escapeHTML(order.orderId || "-")}</td>

            <td>${escapeHTML(getCustomerName(order))}</td>

            <td>${escapeHTML(getOrderDate(order))}</td>

            <td>${formatPrice(order.total)}</td>

            <td>${escapeHTML(order.paymentMethod || "-")}</td>

            <td>
                <span class="order-status ${getOrderStatusClass(status)}">
                    ${escapeHTML(status)}
                </span>
            </td>

            <td>
                <div class="order-actions">
                    <button
                        type="button"
                        data-action="detail"
                        data-id="${escapeHTML(order.orderId)}"
                    >
                        Details
                    </button>

                    <select
                        class="order-status-select"
                        data-action="status"
                        data-id="${escapeHTML(order.orderId)}"
                        aria-label="Change order status"
                    >
                        ${statusOptions}
                    </select>
                </div>
            </td>
        `;

        ordersTableBody.appendChild(row);
    });
}


function renderOrderDetails(order) {
    const customer = order.customer || {};
    const items = Array.isArray(order.items) ? order.items : [];

    detailOrderId.textContent =
        `Order ID: ${order.orderId || "-"}`;

    const itemRows = items.map(item => {
        const name = item.name || item.productName || "Product";
        const quantity = Number(item.quantity) || 0;
        const price = Number(item.price) || 0;

        return `
            <tr>
                <td>${escapeHTML(name)}</td>
                <td>${quantity}</td>
                <td>${formatPrice(price)}</td>
                <td>${formatPrice(price * quantity)}</td>
            </tr>
        `;
    }).join("");

    detailContent.innerHTML = `
        <div class="order-detail-grid">

            <div class="order-detail-card">
                <h4>Customer Information</h4>
                <p>
                    Name: ${escapeHTML(customer.name || order.customerName || "-")}<br>
                    Email: ${escapeHTML(customer.email || "-")}<br>
                    Phone: ${escapeHTML(customer.phone || "-")}
                </p>
            </div>

            <div class="order-detail-card">
                <h4>Shipping Information</h4>
                <p>
                    Address: ${escapeHTML(customer.address || "-")}<br>
                    City: ${escapeHTML(customer.city || "-")}<br>
                    Postal Code: ${escapeHTML(customer.postalCode || "-")}
                </p>
            </div>

            <div class="order-detail-card">
                <h4>Payment Information</h4>
                <p>
                    Method: ${escapeHTML(order.paymentMethod || "-")}<br>
                    Status: ${escapeHTML(order.status || "Pending")}<br>
                    Date: ${escapeHTML(getOrderDate(order))}
                </p>
            </div>

        </div>

        <h4>Ordered Products</h4>

        <div class="order-table-wrapper">
            <table class="order-items-table">
                <thead>
                    <tr>
                        <th>Product</th>
                        <th>Quantity</th>
                        <th>Price</th>
                        <th>Subtotal</th>
                    </tr>
                </thead>

                <tbody>
                    ${itemRows || `
                        <tr>
                            <td colspan="4">No product details available.</td>
                        </tr>
                    `}
                </tbody>
            </table>
        </div>

        <div class="order-total-list">

            <div class="order-total-row">
                <span>Subtotal</span>
                <span>${formatPrice(order.subtotal)}</span>
            </div>

            <div class="order-total-row">
                <span>Shipping Fee</span>
                <span>${formatPrice(order.shippingFee)}</span>
            </div>

            <div class="order-total-row final">
                <span>Total</span>
                <span>${formatPrice(order.total)}</span>
            </div>

        </div>
    `;

    detailPanel.classList.remove("hidden");

    detailPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}


function handleOrderClick(event) {
    const button = event.target.closest(
        'button[data-action="detail"]'
    );

    if (!button) return;

    const orderId = button.dataset.id;

    const order = orders.find(
        item => String(item.orderId) === orderId
    );

    if (!order) return;

    renderOrderDetails(order);
}


function handleOrderStatusChange(event) {
    const target = event.target;

    if (!target.matches('select[data-action="status"]')) {
        return;
    }

    const orderId = target.dataset.id;

    const order = orders.find(
        item => String(item.orderId) === orderId
    );

    if (!order) return;

    const oldStatus = order.status || "Pending";
    const newStatus = target.value;

    if (!orderStatuses.includes(newStatus)) {
        target.value = oldStatus;
        return;
    }

    if (newStatus === oldStatus) {
        return;
    }

    const confirmed = confirm(
        `Change order ${orderId} status from ${oldStatus} to ${newStatus}?`
    );

    if (!confirmed) {
        target.value = oldStatus;
        return;
    }

    order.status = newStatus;

    const saved = saveOrders();

    if (!saved) {
        order.status = oldStatus;
        refreshOrders();
        return;
    }

    logOrderActivity(
        `Order ${orderId} status changed from ${oldStatus} to ${newStatus}.`
    );

    refreshOrders();

    if (!detailPanel.classList.contains("hidden")) {
        renderOrderDetails(order);
    }
}



function refreshOrders() {
    renderOrderStats();
    renderOrders();
}


orderSearch.addEventListener("input", renderOrders);

orderStatusFilter.addEventListener("change", renderOrders);

ordersTableBody.addEventListener("click", handleOrderClick);

ordersTableBody.addEventListener(
    "change",
    handleOrderStatusChange
);

document.getElementById("close-order-detail")
    .addEventListener("click", () => {
        detailPanel.classList.add("hidden");
    });



loadOrders();
refreshOrders();
