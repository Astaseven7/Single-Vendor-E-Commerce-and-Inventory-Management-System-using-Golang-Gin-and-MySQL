
document.addEventListener("DOMContentLoaded", function () {

    // LOAD DATA

    const products = JSON.parse(
        localStorage.getItem("monoProducts") || "[]"
    );

    const orders = JSON.parse(
        localStorage.getItem("monoOrders") || "[]"
    );

    const admins = JSON.parse(
        localStorage.getItem("monoAdmins") || "[]"
    );

    const categories = JSON.parse(
        localStorage.getItem("monoCategories") || "[]"
    );

    const suppliers = JSON.parse(
        localStorage.getItem("monoSuppliers") || "[]"
    );

    // CUSTOMER DATA

    const customers = new Map();

    orders.forEach(order => {
        const customer = order.customer || {};

        const name =
            customer.name ||
            order.customerName ||
            order.name ||
            "Unknown";

        const email =
            customer.email ||
            order.customerEmail ||
            order.email;

        const phone =
            customer.phone ||
            order.customerPhone ||
            order.phone;

        const identifier = email || phone || name;

        if (!customers.has(identifier)) {
            customers.set(identifier, {
                name,
                email,
                phone
            });
        }
    });

    // REVENUE

    const validOrders = orders.filter(order =>
        String(order.status || "").toLowerCase() !== "cancelled"
    );

    const totalRevenue = validOrders.reduce((total, order) => {
        return total + Number(order.total || 0);
    }, 0);

    // INVENTORY

    const totalStock = products.reduce((total, product) => {
        return total + Number(product.stock || 0);
    }, 0);

    const lowStock = products.filter(product => {
        const stock = Number(product.stock || 0);
        return stock > 0 && stock <= 5;
    }).length;

    const outOfStock = products.filter(product => {
        return Number(product.stock || 0) <= 0;
    }).length;

    // UPDATE STATISTICS

    document.getElementById("total-products").textContent =
        products.length;

    document.getElementById("total-orders").textContent =
        orders.length;

    document.getElementById("total-customers").textContent =
        customers.size;

    document.getElementById("total-admins").textContent =
        admins.length;

    document.getElementById("total-revenue").textContent =
        formatCurrency(totalRevenue);

    document.getElementById("total-stock").textContent =
        totalStock.toLocaleString("id-ID");

    document.getElementById("total-categories").textContent =
        categories.length;

    document.getElementById("total-suppliers").textContent =
        suppliers.length;

    document.getElementById("pending-orders").textContent =
        orders.filter(order =>
            String(order.status || "").toLowerCase() === "pending"
        ).length;

    document.getElementById("low-stock").textContent =
        lowStock;

    document.getElementById("out-of-stock").textContent =
        outOfStock;

    // RECENT ORDERS

    const recentOrders = [...orders]
        .sort((a, b) => {
            return new Date(b.date || 0) - new Date(a.date || 0);
        })
        .slice(0, 5);

    const recentOrdersContainer =
        document.getElementById("recent-orders");

    if (recentOrders.length > 0) {
        recentOrdersContainer.innerHTML = recentOrders.map(order => {

            const customer = order.customer || {};

            const customerName =
                customer.name ||
                order.customerName ||
                order.name ||
                "Unknown";

            const orderId = order.orderId || "-";

            const status = order.status || "Pending";

            return `
                <tr>
                    <td>${escapeHTML(orderId)}</td>
                    <td>${escapeHTML(customerName)}</td>
                    <td>${formatCurrency(Number(order.total || 0))}</td>
                    <td>
                        <span class="status">
                            ${escapeHTML(status)}
                        </span>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // CURRENT DATE

    document.getElementById("current-date").textContent =
        new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    // HELPER FUNCTIONS

    function formatCurrency(amount) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(amount);
    }

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[character];
        });
    }

});
