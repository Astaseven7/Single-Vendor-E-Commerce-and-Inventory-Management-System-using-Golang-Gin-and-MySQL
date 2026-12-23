
document.addEventListener("DOMContentLoaded", function () {

    // ========================================
    // LOAD DATA
    // ========================================

    function loadData(key) {
        try {
            const data = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(data) ? data : [];
        } catch (error) {
            console.error(`Unable to load ${key}:`, error);
            return [];
        }
    }

    const products = loadData("monoProducts");
    const orders = loadData("monoOrders");
    const admins = loadData("monoAdmins");

    // ========================================
    // ELEMENTS
    // ========================================

    const periodFilter = document.getElementById("report-period");
    const exportButton = document.getElementById("export-report");

    // ========================================
    // HELPERS
    // ========================================

    function formatCurrency(amount) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    function formatNumber(number) {
        return Number(number || 0).toLocaleString("id-ID");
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

    function getCustomerIdentifier(order) {
        const customer = order.customer || {};

        return (
            customer.email ||
            order.customerEmail ||
            customer.phone ||
            order.customerPhone ||
            customer.name ||
            order.customerName ||
            order.name ||
            "Unknown"
        );
    }

    function getOrderDate(order) {
        const date = new Date(order.date);

        return Number.isNaN(date.getTime()) ? null : date;
    }

    function getSelectedOrders() {
        const period = periodFilter.value;

        if (period === "all") {
            return [...orders];
        }

        const days = Number(period);
        const now = new Date();
        const startDate = new Date(now);

        startDate.setDate(now.getDate() - days);
        startDate.setHours(0, 0, 0, 0);

        return orders.filter(order => {
            const date = getOrderDate(order);
            return date && date >= startDate && date <= now;
        });
    }

    function setText(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }

    // ========================================
    // OVERVIEW
    // ========================================

    function renderOverview(selectedOrders) {
        const validOrders = selectedOrders.filter(order =>
            String(order.status || "").toLowerCase() !== "cancelled"
        );

        const revenue = validOrders.reduce((total, order) => {
            return total + Number(order.total || 0);
        }, 0);

        const customers = new Set(
            selectedOrders.map(getCustomerIdentifier)
        );

        setText("report-revenue", formatCurrency(revenue));
        setText("report-orders", selectedOrders.length);
        setText("report-customers", customers.size);
        setText("report-products", products.length);

        setText("analytics-customers", customers.size);
        setText("analytics-admins", admins.length);

        const activeAdmins = admins.filter(admin => {
            return admin.status
                ? String(admin.status).toLowerCase() === "active"
                : admin.isActive === true;
        });

        setText("analytics-active-admins", activeAdmins.length);
    }

    // ========================================
    // ORDER ANALYTICS
    // ========================================

    function renderOrderAnalytics(selectedOrders) {
        const statuses = {
            pending: 0,
            processing: 0,
            shipped: 0,
            completed: 0,
            cancelled: 0
        };

        selectedOrders.forEach(order => {
            const status = String(order.status || "Pending").toLowerCase();

            if (Object.prototype.hasOwnProperty.call(statuses, status)) {
                statuses[status]++;
            }
        });

        Object.entries(statuses).forEach(([status, count]) => {
            setText(`status-${status}`, count);
        });
    }

    // ========================================
    // INVENTORY ANALYTICS
    // ========================================

    function renderInventoryAnalytics() {
        const lowStock = products.filter(product => {
            const stock = Number(product.stock || 0);
            return stock > 0 && stock <= 5;
        }).length;

        const outOfStock = products.filter(product => {
            return Number(product.stock || 0) <= 0;
        }).length;

        setText("analytics-low-stock", lowStock);
        setText("analytics-out-stock", outOfStock);
    }

    // ========================================
    // TOP SELLING PRODUCTS
    // ========================================

    function renderTopProducts(selectedOrders) {
        const productSales = new Map();

        selectedOrders
            .filter(order =>
                String(order.status || "").toLowerCase() !== "cancelled"
            )
            .forEach(order => {
                const items = Array.isArray(order.items) ? order.items : [];

                items.forEach(item => {
                    const name = item.name || item.productName || "Unknown Product";
                    const quantity = Number(item.quantity || 0);
                    const price = Number(item.price || 0);

                    if (!productSales.has(name)) {
                        productSales.set(name, {
                            name,
                            category: item.category || "-",
                            quantity: 0,
                            revenue: 0
                        });
                    }

                    const product = productSales.get(name);

                    product.quantity += quantity;
                    product.revenue += quantity * price;
                });
            });

        const topProducts = [...productSales.values()]
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 10);

        const container = document.getElementById("top-products");

        if (!container) return;

        if (topProducts.length === 0) {
            container.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        No product sales available.
                    </td>
                </tr>
            `;
            return;
        }

        container.innerHTML = topProducts.map(product => `
            <tr>
                <td>${escapeHTML(product.name)}</td>
                <td>${escapeHTML(product.category)}</td>
                <td>${formatNumber(product.quantity)}</td>
                <td>${formatCurrency(product.revenue)}</td>
            </tr>
        `).join("");
    }

    // ========================================
    // CHART DATA
    // ========================================

    function getChartData(selectedOrders) {
        const dailyData = new Map();

        selectedOrders.forEach(order => {
            const date = getOrderDate(order);

            if (!date) return;

            const key = date.toLocaleDateString("en-CA");

            if (!dailyData.has(key)) {
                dailyData.set(key, {
                    date,
                    revenue: 0,
                    orders: 0
                });
            }

            const entry = dailyData.get(key);

            entry.orders++;

            if (String(order.status || "").toLowerCase() !== "cancelled") {
                entry.revenue += Number(order.total || 0);
            }
        });

        return [...dailyData.values()]
            .sort((a, b) => a.date - b.date);
    }

    // ========================================
    // REVENUE CHART
    // ========================================

    function renderRevenueChart(data) {
        const container = document.getElementById("revenue-chart");

        if (!container) return;

        if (data.length === 0) {
            container.innerHTML = `
                <p class="chart-placeholder">No revenue data available.</p>
            `;
            return;
        }

        const maxRevenue = Math.max(
            ...data.map(item => item.revenue),
            1
        );

        const bars = data.map(item => {
            const height = (item.revenue / maxRevenue) * 100;

            return `
                <div class="chart-bar-item">
                    <div class="chart-bar-value">
                        ${formatCurrency(item.revenue)}
                    </div>

                    <div class="chart-bar-track">
                        <div
                            class="chart-bar-fill"
                            style="height: ${height}%"
                            title="${formatCurrency(item.revenue)}"
                        ></div>
                    </div>

                    <span>
                        ${item.date.toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short"
                        })}
                    </span>
                </div>
            `;
        }).join("");

        container.innerHTML = `
            <div class="simple-chart">
                ${bars}
            </div>
        `;
    }

    // ========================================
    // ORDER CHART
    // ========================================

    function renderOrdersChart(data) {
        const container = document.getElementById("orders-chart");

        if (!container) return;

        if (data.length === 0) {
            container.innerHTML = `
                <p class="chart-placeholder">No order data available.</p>
            `;
            return;
        }

        const maxOrders = Math.max(
            ...data.map(item => item.orders),
            1
        );

        const bars = data.map(item => {
            const height = (item.orders / maxOrders) * 100;

            return `
                <div class="chart-bar-item">
                    <div class="chart-bar-value">
                        ${item.orders}
                    </div>

                    <div class="chart-bar-track">
                        <div
                            class="chart-bar-fill"
                            style="height: ${height}%"
                            title="${item.orders} orders"
                        ></div>
                    </div>

                    <span>
                        ${item.date.toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short"
                        })}
                    </span>
                </div>
            `;
        }).join("");

        container.innerHTML = `
            <div class="simple-chart">
                ${bars}
            </div>
        `;
    }

    // ========================================
    // EXPORT CSV
    // ========================================

    function exportReport() {
        const selectedOrders = getSelectedOrders();

        const rows = [
            ["MONO SYSTEM REPORT"],
            ["Generated At", new Date().toLocaleString("id-ID")],
            ["Reporting Period", periodFilter.value],
            [],
            ["Order ID", "Date", "Customer", "Status", "Payment Method", "Total"]
        ];

        selectedOrders.forEach(order => {
            const date = getOrderDate(order);

            rows.push([
                order.orderId || "-",
                date ? date.toLocaleDateString("id-ID") : "-",
                getCustomerIdentifier(order),
                order.status || "Pending",
                order.paymentMethod || "-",
                Number(order.total || 0)
            ]);
        });

        const csv = rows.map(row =>
            row.map(value => {
                const text = String(value ?? "").replace(/"/g, '""');
                return `"${text}"`;
            }).join(",")
        ).join("\r\n");

        const blob = new Blob(
            ["\uFEFF" + csv],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "mono-system-report.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    // ========================================
    // RENDER REPORT
    // ========================================

    function renderReports() {
        const selectedOrders = getSelectedOrders();
        const chartData = getChartData(selectedOrders);

        renderOverview(selectedOrders);
        renderOrderAnalytics(selectedOrders);
        renderInventoryAnalytics();
        renderTopProducts(selectedOrders);

        renderRevenueChart(chartData);
        renderOrdersChart(chartData);
    }

    // ========================================
    // CURRENT DATE
    // ========================================

    setText(
        "current-date",
        new Date().toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric"
        })
    );

    // ========================================
    // EVENTS
    // ========================================

    periodFilter.addEventListener("change", renderReports);
    exportButton.addEventListener("click", exportReport);

    // INITIALIZE

    renderReports();

});
