
document.addEventListener("DOMContentLoaded", () => {
    const ordersList = document.getElementById("orders-list");
    const emptyMessage = document.getElementById("orders-empty");
    const orderFilter = document.getElementById("order-filter");

    if (!ordersList || !emptyMessage || !orderFilter) return;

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

    let page = 1;
    const more = document.createElement("button");
    more.className = "btn btn-secondary";
    more.textContent = "Load more";
    more.hidden = true;
    ordersList.after(more);
    const orders = [];
    orderFilter.length = 1;
    async function load() {
        more.disabled = true;
        try {
            const response = await fetch(window.monoAPI + "/orders?page=" + page, {credentials: "include"});
            if (response.status === 401) return location.replace("login.html");
            if (!response.ok) throw new Error();
            const result = await response.json();
            for (const row of result.data) {
                const status = row.status || "Unknown";
                if (![...orderFilter.options].some(option => option.value === status)) {
                    orderFilter.add(new Option(status, status));
                }
                orders.push({orderId: row.id_penjualan, date: row.tanggal, status,
                    paymentMethod: row.metode_pembayaran, total: row.total,
                    items: [{name: row.nama_produk, price: row.harga_satuan, quantity: row.jumlah}]});
            }
            more.hidden = page >= result.total_pages;
            page++;
            renderOrders();
        } catch {
            emptyMessage.hidden = false;
            emptyMessage.textContent = "Could not load orders. Reload to retry.";
        } finally {
            more.disabled = false;
        }
    }
    function renderOrders() {
        const filter = orderFilter.value;

        const filteredOrders = orders
            .filter(order =>
                filter === "all" || order.status === filter
            )
            .slice();

        ordersList.innerHTML = "";

        emptyMessage.hidden = filteredOrders.length !== 0;

        filteredOrders.forEach(order => {
            const orderCard = document.createElement("article");
            orderCard.className = "order-card";

            const items = Array.isArray(order.items) ? order.items : [];

            const productsHTML = items.map(item => `
                <div class="order-product">
                    <span>
                        ${monoImage(item.name,36)} ${escapeHTML(item.name)} × ${Number(item.quantity) || 0}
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

                </div>
            `;
            ordersList.appendChild(orderCard);
        });
    }
    more.addEventListener("click", load);
    orderFilter.addEventListener("change", renderOrders);
    load();
});
