
const reportPeriod = document.getElementById("report-period");

let reportOrders = [];

const rupiah = amount =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(amount) || 0);

function loadReportOrders() {
    try {
        const savedOrders = JSON.parse(
            localStorage.getItem("monoOrders") || "[]"
        );

        reportOrders = Array.isArray(savedOrders) ? savedOrders : [];
    } catch (error) {
        console.error("Unable to load orders:", error);
        reportOrders = [];
    }
}

function getOrderDate(order) {
    const date = new Date(order.date);

    return Number.isNaN(date.getTime()) ? null : date;
}

function getOrderTotal(order) {
    return Number(order.total) || 0;
}

function getOrderItems(order) {
    return Array.isArray(order.items) ? order.items : [];
}

function getProductName(item) {
    return item.name || item.productName || "Unknown Product";
}

function getProductQuantity(item) {
    return Number(item.quantity) || 0;
}

function getOrderCountable(order) {
    return order.status !== "Cancelled";
}

function getFilteredOrders() {
    const period = reportPeriod.value;

    if (period === "all") {
        return reportOrders;
    }

    const days = Number(period);
    const startDate = new Date();

    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - days + 1);

    return reportOrders.filter(order => {
        const orderDate = getOrderDate(order);

        return orderDate &&
            orderDate >= startDate &&
            orderDate <= new Date();
    });
}

function renderReportStats(orders) {
    const validOrders = orders.filter(getOrderCountable);

    const revenue = validOrders.reduce(
        (total, order) => total + getOrderTotal(order),
        0
    );

    const completed = orders.filter(
        order => order.status === "Completed"
    ).length;

    const average = validOrders.length
        ? revenue / validOrders.length
        : 0;

    document.getElementById("report-revenue").textContent =
        rupiah(revenue);

    document.getElementById("report-orders").textContent =
        validOrders.length;

    document.getElementById("report-average").textContent =
        rupiah(average);

    document.getElementById("report-completed").textContent =
        completed;
}

function renderSalesChart(orders) {
    const chart = document.getElementById("sales-chart");

    const dailySales = {};

    orders.forEach(order => {
        if (!getOrderCountable(order)) return;

        const date = getOrderDate(order);
        if (!date) return;

        const key = date.toLocaleDateString("en-CA");

        dailySales[key] = (dailySales[key] || 0) +
            getOrderTotal(order);
    });

    const entries = Object.entries(dailySales)
        .sort((a, b) => a[0].localeCompare(b[0]));

    if (!entries.length) {
        chart.innerHTML = `<p class="report-empty">No sales data available.</p>`;
        return;
    }

    const maximum = Math.max(...entries.map(item => item[1]), 1);

    chart.innerHTML = entries.map(([date, revenue]) => {
        const height = (revenue / maximum) * 100;

        const label = new Date(date + "T00:00:00")
            .toLocaleDateString("en-US", {
                day: "numeric",
                month: "short"
            });

        return `
            <div class="chart-column">
                <span class="chart-value">${rupiah(revenue)}</span>
                <div
                    class="chart-bar"
                    style="height: ${height}%"
                    title="${rupiah(revenue)}"
                ></div>
                <span class="chart-label">${label}</span>
            </div>
        `;
    }).join("");
}

function renderTopProducts(orders) {
    const container = document.getElementById("top-products");

    const productSales = {};

    orders.filter(getOrderCountable).forEach(order => {
        getOrderItems(order).forEach(item => {
            const name = getProductName(item);
            const quantity = getProductQuantity(item);
            const price = Number(item.price) || 0;

            if (!productSales[name]) {
                productSales[name] = {
                    quantity: 0,
                    revenue: 0
                };
            }

            productSales[name].quantity += quantity;
            productSales[name].revenue += quantity * price;
        });
    });

    const sortedProducts = Object.entries(productSales)
        .sort((a, b) => b[1].quantity - a[1].quantity)
        .slice(0, 5);

    if (!sortedProducts.length) {
        container.innerHTML =
            `<p class="report-empty">No product sales available.</p>`;
        return;
    }

    container.innerHTML = sortedProducts.map(([name, data]) => `
        <div class="top-product-item">
            <div>
                <div class="top-product-name">${escapeHTML(name)}</div>
                <div class="top-product-quantity">
                    ${data.quantity} items sold
                </div>
            </div>

            <div class="top-product-revenue">
                ${rupiah(data.revenue)}
            </div>
        </div>
    `).join("");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function renderOrderStatus(orders) {
    const container = document.getElementById("order-status-report");

    const statuses = [
        "Pending",
        "Processing",
        "Shipped",
        "Completed",
        "Cancelled"
    ];

    const total = orders.length;

    if (!total) {
        container.innerHTML =
            `<p class="report-empty">No order data available.</p>`;
        return;
    }

    container.innerHTML = statuses.map(status => {
        const count = orders.filter(
            order => order.status === status
        ).length;

        const percentage = (count / total) * 100;

        return `
            <div class="status-report-item">
                <div class="status-report-heading">
                    <span>${status}</span>
                    <span>${count} (${percentage.toFixed(1)}%)</span>
                </div>

                <div class="status-report-track">
                    <div
                        class="status-report-fill"
                        style="width: ${percentage}%"
                    ></div>
                </div>
            </div>
        `;
    }).join("");
}

function renderSalesTable(orders) {
    const tbody = document.getElementById("sales-table-body");

    const dailySales = {};

    orders.forEach(order => {
        if (!getOrderCountable(order)) return;

        const date = getOrderDate(order);
        if (!date) return;

        const key = date.toLocaleDateString("en-CA");

        if (!dailySales[key]) {
            dailySales[key] = {
                orders: 0,
                items: 0,
                revenue: 0
            };
        }

        dailySales[key].orders++;
        dailySales[key].revenue += getOrderTotal(order);

        getOrderItems(order).forEach(item => {
            dailySales[key].items += getProductQuantity(item);
        });
    });

    const entries = Object.entries(dailySales)
        .sort((a, b) => b[0].localeCompare(a[0]));

    if (!entries.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="4" class="report-empty">
                    No sales records available.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = entries.map(([date, data]) => `
        <tr>
            <td>${new Date(date + "T00:00:00").toLocaleDateString("id-ID")}</td>
            <td>${data.orders}</td>
            <td>${data.items}</td>
            <td>${rupiah(data.revenue)}</td>
        </tr>
    `).join("");
}

function generateReport() {
    const orders = getFilteredOrders();

    renderReportStats(orders);
    renderSalesChart(orders);
    renderTopProducts(orders);
    renderOrderStatus(orders);
    renderSalesTable(orders);
}

reportPeriod.addEventListener("change", generateReport);

loadReportOrders();
generateReport();
