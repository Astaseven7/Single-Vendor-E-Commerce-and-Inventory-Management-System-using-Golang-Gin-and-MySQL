
const customerTableBody = document.getElementById("customer-table-body");
const customerSearch = document.getElementById("customer-search");
const customerEmptyState = document.getElementById("customer-empty-state");

const detailPanel = document.getElementById("customer-detail-panel");
const detailCustomerName = document.getElementById("detail-customer-name");
const detailContent = document.getElementById("customer-detail-content");

let orders = [];
let customers = [];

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

function getCustomerInfo(order) {
    const customer = order.customer || {};

    return {
        name: customer.name ||
            order.customerName ||
            order.name ||
            "Unknown Customer",

        email: customer.email ||
            order.customerEmail ||
            order.email ||
            "",

        phone: customer.phone ||
            order.customerPhone ||
            order.phone ||
            "",

        address: customer.address ||
            order.address ||
            "",

        city: customer.city ||
            order.city ||
            "",

        postalCode: customer.postalCode ||
            order.postalCode ||
            ""
    };
}

function getCustomerKey(info) {
    if (info.email) {
        return `email:${info.email.toLowerCase().trim()}`;
    }

    if (info.phone) {
        return `phone:${info.phone.replace(/\s/g, "")}`;
    }

    return `name:${info.name.toLowerCase().trim()}`;
}

function buildCustomers() {
    const customerMap = new Map();

    orders.forEach(order => {
        const info = getCustomerInfo(order);
        const key = getCustomerKey(info);

        if (!customerMap.has(key)) {
            customerMap.set(key, {
                id: key,
                ...info,
                orders: [],
                totalSpent: 0
            });
        }

        const customer = customerMap.get(key);

        customer.orders.push(order);

        if (order.status !== "Cancelled") {
            customer.totalSpent += Number(order.total) || 0;
        }

        if (!customer.email && info.email) {
            customer.email = info.email;
        }

        if (!customer.phone && info.phone) {
            customer.phone = info.phone;
        }

        if (!customer.address && info.address) {
            customer.address = info.address;
        }

        if (!customer.city && info.city) {
            customer.city = info.city;
        }

        if (!customer.postalCode && info.postalCode) {
            customer.postalCode = info.postalCode;
        }
    });

    customers = Array.from(customerMap.values());
}

function renderCustomerStats() {
    const activeCustomers = customers.filter(customer =>
        customer.orders.some(order =>
            order.status !== "Cancelled"
        )
    ).length;

    const totalOrders = orders.length;

    const revenue = orders.reduce((total, order) => {
        if (order.status === "Cancelled") {
            return total;
        }

        return total + (Number(order.total) || 0);
    }, 0);

    document.getElementById("total-customers").textContent =
        customers.length;

    document.getElementById("customer-total-orders").textContent =
        totalOrders;

    document.getElementById("active-customers").textContent =
        activeCustomers;

    document.getElementById("customer-revenue").textContent =
        formatPrice(revenue);
}

function renderCustomers() {
    const keyword = customerSearch.value.toLowerCase().trim();

    const filteredCustomers = customers.filter(customer => {
        return (
            customer.name.toLowerCase().includes(keyword) ||
            customer.email.toLowerCase().includes(keyword) ||
            customer.phone.toLowerCase().includes(keyword)
        );
    });

    customerTableBody.innerHTML = "";

    customerEmptyState.classList.toggle(
        "hidden",
        filteredCustomers.length !== 0
    );

    filteredCustomers.forEach(customer => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td class="customer-name-cell">
                ${escapeHTML(customer.name)}
            </td>

            <td>${escapeHTML(customer.email || "-")}</td>

            <td>${escapeHTML(customer.phone || "-")}</td>

            <td>${customer.orders.length}</td>

            <td>${formatPrice(customer.totalSpent)}</td>

            <td>
                <div class="customer-actions">
                    <button
                        type="button"
                        data-customer-id="${escapeHTML(customer.id)}"
                    >
                        View Details
                    </button>
                </div>
            </td>
        `;

        customerTableBody.appendChild(row);
    });
}

function renderCustomerDetails(customer) {
    detailCustomerName.textContent = customer.name;

    const historyRows = customer.orders.map(order => {
        const date = new Date(order.date);

        const formattedDate = Number.isNaN(date.getTime())
            ? "-"
            : date.toLocaleDateString("id-ID");

        const status = order.status || "Pending";

        return `
            <tr>
                <td>${escapeHTML(order.orderId || "-")}</td>
                <td>${escapeHTML(formattedDate)}</td>
                <td>${formatPrice(order.total)}</td>
                <td class="customer-order-status">
                    ${escapeHTML(status)}
                </td>
            </tr>
        `;
    }).join("");

    detailContent.innerHTML = `
        <div class="customer-detail-grid">

            <div class="customer-detail-card">
                <h4>Personal Information</h4>
                <p>
                    Name: ${escapeHTML(customer.name)}<br>
                    Email: ${escapeHTML(customer.email || "-")}<br>
                    Phone: ${escapeHTML(customer.phone || "-")}
                </p>
            </div>

            <div class="customer-detail-card">
                <h4>Delivery Address</h4>
                <p>
                    ${escapeHTML(customer.address || "-")}<br>
                    ${escapeHTML(customer.city || "-")}<br>
                    ${escapeHTML(customer.postalCode || "-")}
                </p>
            </div>

            <div class="customer-detail-card">
                <h4>Purchase Summary</h4>
                <p>
                    Total Orders: ${customer.orders.length}<br>
                    Total Spent: ${formatPrice(customer.totalSpent)}
                </p>
            </div>

        </div>

        <h4>Order History</h4>

        <div class="customer-table-wrapper">
            <table class="customer-history-table">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Status</th>
                    </tr>
                </thead>

                <tbody>
                    ${historyRows}
                </tbody>
            </table>
        </div>
    `;

    detailPanel.classList.remove("hidden");

    detailPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function handleCustomerDetails(event) {
    const button = event.target.closest("[data-customer-id]");

    if (!button) return;

    const customer = customers.find(
        item => item.id === button.dataset.customerId
    );

    if (customer) {
        renderCustomerDetails(customer);
    }
}

function refreshCustomers() {
    buildCustomers();
    renderCustomerStats();
    renderCustomers();
}

customerSearch.addEventListener("input", renderCustomers);

customerTableBody.addEventListener(
    "click",
    handleCustomerDetails
);

document.getElementById("close-customer-detail")
    .addEventListener("click", () => {
        detailPanel.classList.add("hidden");
    });

loadOrders();
refreshCustomers();
