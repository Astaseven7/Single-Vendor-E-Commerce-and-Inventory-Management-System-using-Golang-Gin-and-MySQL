document.addEventListener("DOMContentLoaded", async function () {


    const currency = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    });
    const formatPrice = price => currency.format(Number(price) || 0);

    function formatNumber(value) {
        return Number(value).toLocaleString("id-ID");
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function renderSales(sales, chart) {
        const maxRevenue = Math.max(
            ...sales.map(day => Number(day.revenue)), 1
        );

        chart.style.gridTemplateColumns = `repeat(${sales.length}, minmax(0, 1fr))`;
        const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
        chart.innerHTML =
            sales.map(day => {
                const height = Math.max(
                    Number(day.revenue) > 0 ? 2 : 0, Number(day.revenue) / maxRevenue * 65
                );

                const label = new Date(
                    day.tanggal + "T00:00:00"
                ).toLocaleDateString("en-US", {
                    day: "numeric", month: "short"
                });

                return `
                    <div class="chart-column" role="img" title="${day.tanggal} · ${formatPrice(day.revenue)}" aria-label="${label}: ${formatPrice(day.revenue)}">
                        <strong>${compact.format(Number(day.revenue))}</strong>
                        <div class="chart-bar"
                             style="height: ${height}%"
                             title="${formatPrice(day.revenue)}">
                        </div>
                        <span>${label}</span>
                    </div>
                `;
            }).join("");
    }

    const statusClasses = {
        "Diproses": "processing",
        "Selesai": "completed",
        "Dibatalkan": "cancelled"
    };

    document.getElementById("dashboard-date").textContent =
        new Date().toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    const metrics = [
        "total-products",
        "total-orders",
        "pending-orders",
        "total-revenue"
    ];

    metrics.forEach(id => {
        document.getElementById(id).textContent = "Loading...";
    });

    try {
        const data = await window.loadStaffDashboard(data => {
            // STATISTICS
            document.getElementById("total-products").textContent =
                formatNumber(data.total_produk);

            document.getElementById("total-orders").textContent =
                formatNumber(data.total_orders);

            document.getElementById("pending-orders").textContent =
                formatNumber(data.diproses);

            document.getElementById("total-revenue").textContent =
                formatPrice(data.total_revenue);
        });

        // RECENT ORDERS
        const recentOrders = data.recent_orders || [];
        const recentOrdersElement = document.getElementById("recent-orders");

        window.whenPanelVisible(recentOrdersElement.closest(".dashboard-panel"), () => {
            recentOrdersElement.innerHTML = recentOrders.map(order => `
                <tr>
                    <td>${escapeHTML(order.id_penjualan)}</td>
                    <td>${escapeHTML(order.nama)}</td>
                    <td>${escapeHTML(order.tanggal)}</td>
                    <td>${formatPrice(order.total)}</td>
                    <td>
                        <span class="status-label ${statusClasses[order.status] || ""}">
                            ${escapeHTML(order.status)}
                        </span>
                    </td>
                </tr>
            `).join("");

            document.getElementById("dashboard-empty").hidden =
                recentOrders.length !== 0;

        });

        // SALES CHART
        const mode = document.getElementById("sales-mode");
        const chart = document.getElementById("sales-chart");
        const empty = document.getElementById("sales-empty");
        const period = document.getElementById("sales-period");
        const dates = new Intl.DateTimeFormat("en-GB", {
            day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
        });
        function updateSales() {
            const active = mode && mode.value === "active" && Array.isArray(data.active_sales);
            const sales = active ? [...data.active_sales].reverse() : data.sales;
            chart.hidden = false;
            empty.hidden = true;
            chart.textContent = "Sales data unavailable.";
            period.textContent = "";
            if (!Array.isArray(sales) || sales.length > 7 || (!active && sales.length !== 7) ||
                !sales.every(day => day && /^\d{4}-\d{2}-\d{2}$/.test(day.tanggal) &&
                    Number.isFinite(Date.parse(day.tanggal)) && day.revenue != null &&
                    String(day.revenue).trim() && Number.isFinite(Number(day.revenue)))) return;

            if (sales.length) {
                period.textContent = "Revenue (Rp) · " + dates.formatRange(
                    new Date(sales[0].tanggal), new Date(sales[sales.length - 1].tanggal));
            }
            chart.hidden = sales.every(day => Number(day.revenue) === 0);
            empty.hidden = !chart.hidden;
            empty.querySelector("strong").textContent = active ? "No sales recorded" : "No revenue in the last 7 days";
            if (!chart.hidden) renderSales(sales, chart);
        }
        if (mode) {
            mode.hidden = !Array.isArray(data.active_sales);
            mode.addEventListener("change", updateSales);
        }
        window.whenPanelVisible(chart.closest(".sales-panel"), updateSales);
        // BEST SELLING PRODUCTS
        const bestProducts = data.best_products || [];

        document.getElementById("best-selling-products").innerHTML =
            bestProducts.length
                ? bestProducts.map(item => `
                    <div class="best-product">
                        <div class="best-product-info">
                            <strong>${monoImage(item.nama_produk,32)} ${escapeHTML(item.nama_produk)}</strong>
                            <small>${formatNumber(item.quantity)} units ordered</small>
                        </div>

                        <span>${formatNumber(item.quantity)}</span>
                    </div>
                `).join("")
                : '<div class="dashboard-empty">No sales data available.</div>';

    } catch (error) {
        console.error(error);
        document.getElementById("sales-chart").textContent = "Unable to load sales data.";

        metrics.forEach(id => {
            document.getElementById(id).textContent = "-";
        });

        const emptyMessage = document.getElementById("dashboard-empty");
        emptyMessage.hidden = false;
        emptyMessage.textContent = "Unable to load dashboard data.";
    }
});
