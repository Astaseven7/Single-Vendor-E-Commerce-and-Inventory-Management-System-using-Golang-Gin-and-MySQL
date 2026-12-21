document.addEventListener("DOMContentLoaded", async function () {
    const API = "http://127.0.0.1:8080/api";

    function formatPrice(price) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(price);
    }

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
        const response = await fetch(`${API}/dashboard`, {
            credentials: "include",
            cache: "no-store"
        });

        if (response.status === 401 || response.status === 403) {
            window.location.href = "login.html";
            return;
        }

        if (!response.ok) {
            throw new Error("Failed to load dashboard");
        }

        const result = await response.json();
        const data = result.data;

        // STATISTICS
        document.getElementById("total-products").textContent =
            formatNumber(data.total_produk);

        document.getElementById("total-orders").textContent =
            formatNumber(data.total_orders);

        document.getElementById("pending-orders").textContent =
            formatNumber(data.diproses);

        document.getElementById("total-revenue").textContent =
            formatPrice(data.total_revenue);

        // RECENT ORDERS
        const recentOrders = data.recent_orders || [];
        const recentOrdersElement = document.getElementById("recent-orders");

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

        // SALES CHART
        const sales = data.sales || [];
        const maxRevenue = Math.max(
            ...sales.map(day => Number(day.revenue)), 1
        );

        document.getElementById("sales-chart").innerHTML =
            sales.map(day => {
                const height = Math.max(
                    0, Number(day.revenue) / maxRevenue * 100
                );

                const label = new Date(
                    day.tanggal + "T00:00:00"
                ).toLocaleDateString("en-US", {
                    weekday: "short"
                });

                return `
                    <div class="chart-column">
                        <div class="chart-bar"
                             style="height: ${height}%"
                             title="${formatPrice(day.revenue)}">
                        </div>
                        <span>${label}</span>
                    </div>
                `;
            }).join("");

        // BEST SELLING PRODUCTS
        const bestProducts = data.best_products || [];

        document.getElementById("best-selling-products").innerHTML =
            bestProducts.length
                ? bestProducts.map(item => `
                    <div class="best-product">
                        <div class="best-product-info">
                            <strong>${escapeHTML(item.nama_produk)}</strong>
                            <small>${formatNumber(item.quantity)} units ordered</small>
                        </div>

                        <span>${formatNumber(item.quantity)}</span>
                    </div>
                `).join("")
                : '<div class="dashboard-empty">No sales data available.</div>';

    } catch (error) {
        console.error(error);

        metrics.forEach(id => {
            document.getElementById(id).textContent = "-";
        });

        const emptyMessage = document.getElementById("dashboard-empty");
        emptyMessage.hidden = false;
        emptyMessage.textContent = "Unable to load dashboard data.";
    }
});
