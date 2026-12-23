
document.addEventListener("DOMContentLoaded", function () {

    // LOAD DATA

    function loadStorage(key) {
        try {
            const data = JSON.parse(localStorage.getItem(key) || "[]");
            return Array.isArray(data) ? data : [];
        } catch (error) {
            console.error(`Failed to load ${key}:`, error);
            return [];
        }
    }

    const orders = loadStorage("monoOrders");

    const savedProfile = localStorage.getItem("monoCustomerProfile");

    let profile = {};

    try {
        profile = savedProfile ? JSON.parse(savedProfile) : {};
    } catch (error) {
        console.error("Failed to load customer profile:", error);
    }

    // CUSTOMER COLLECTION

    const customers = new Map();

    function getCustomerInfo(order) {
        const customer = order.customer || {};

        return {
            name:
                customer.name ||
                order.customerName ||
                order.name ||
                "Unknown Customer",

            email:
                customer.email ||
                order.customerEmail ||
                order.email ||
                "",

            phone:
                customer.phone ||
                order.customerPhone ||
                order.phone ||
                "",

            address:
                customer.address ||
                order.customerAddress ||
                order.address ||
                "",

            city:
                customer.city ||
                order.customerCity ||
                order.city ||
                "",

            postalCode:
                customer.postalCode ||
                order.customerPostalCode ||
                order.postalCode ||
                ""
        };
    }

    function getCustomerKey(customer) {
        if (customer.email) {
            return "email:" + customer.email.toLowerCase();
        }

        if (customer.phone) {
            return "phone:" + customer.phone;
        }

        return "name:" + customer.name.toLowerCase();
    }

    orders.forEach(order => {

        const customerInfo = getCustomerInfo(order);
        const key = getCustomerKey(customerInfo);

        if (!customers.has(key)) {
            customers.set(key, {
                ...customerInfo,
                orders: []
            });
        }

        const existingCustomer = customers.get(key);

        // Fill in missing profile information.

        Object.keys(customerInfo).forEach(field => {
            if (!existingCustomer[field] && customerInfo[field]) {
                existingCustomer[field] = customerInfo[field];
            }
        });

        existingCustomer.orders.push(order);
    });

    // INCLUDE SAVED CUSTOMER PROFILE

    if (profile && (profile.email || profile.phone || profile.name)) {

        const profileCustomer = {
            name: profile.name || "Customer",
            email: profile.email || "",
            phone: profile.phone || "",
            address: profile.address || "",
            city: profile.city || "",
            postalCode: profile.postalCode || "",
            orders: []
        };

        const key = getCustomerKey(profileCustomer);

        if (!customers.has(key)) {
            customers.set(key, profileCustomer);
        } else {
            const existingCustomer = customers.get(key);

            Object.keys(profileCustomer).forEach(field => {
                if (field !== "orders" && profileCustomer[field]) {
                    existingCustomer[field] = profileCustomer[field];
                }
            });
        }
    }

    const customerList = Array.from(customers.values());

    // ELEMENTS

    const tableBody = document.getElementById("user-table-body");
    const searchInput = document.getElementById("search-user");
    const activityFilter = document.getElementById("activity-filter");

    const modal = document.getElementById("user-modal");
    const closeModalButton = document.getElementById("close-modal");

    // HELPERS

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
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

    function formatCurrency(amount) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(Number(amount) || 0);
    }

    function formatDate(date) {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "-";
        }

        return parsedDate.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function getValidOrders(customer) {
        return customer.orders || [];
    }

    function getCustomerSpent(customer) {
        return getValidOrders(customer)
            .filter(order =>
                String(order.status || "").toLowerCase() !== "cancelled"
            )
            .reduce((total, order) => {
                return total + Number(order.total || 0);
            }, 0);
    }

    function getLastOrder(customer) {
        const sorted = [...getValidOrders(customer)].sort((a, b) => {
            return new Date(b.date || 0) - new Date(a.date || 0);
        });

        return sorted.length ? sorted[0].date : null;
    }

    // STATISTICS

    function updateStatistics() {

        const customersWithOrders = customerList.filter(customer =>
            customer.orders.length > 0
        ).length;

        const totalCustomerOrders = orders.length;

        const totalRevenue = orders
            .filter(order =>
                String(order.status || "").toLowerCase() !== "cancelled"
            )
            .reduce((total, order) => {
                return total + Number(order.total || 0);
            }, 0);

        document.getElementById("total-customers").textContent =
            customerList.length;

        document.getElementById("customers-with-orders").textContent =
            customersWithOrders;

        document.getElementById("total-customer-orders").textContent =
            totalCustomerOrders;

        document.getElementById("total-revenue").textContent =
            formatCurrency(totalRevenue);
    }

    // RENDER TABLE

    function renderCustomers() {

        const keyword = searchInput.value.toLowerCase().trim();
        const filter = activityFilter.value;

        const filteredCustomers = customerList.filter(customer => {

            const matchesSearch =
                customer.name.toLowerCase().includes(keyword) ||
                customer.email.toLowerCase().includes(keyword) ||
                customer.phone.toLowerCase().includes(keyword);

            const hasOrders = customer.orders.length > 0;

            const matchesFilter =
                filter === "all" ||
                (filter === "with-orders" && hasOrders) ||
                (filter === "without-orders" && !hasOrders);

            return matchesSearch && matchesFilter;
        });

        if (filteredCustomers.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        No customer records found.
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = filteredCustomers.map(customer => {

            const orderCount = customer.orders.length;
            const spent = getCustomerSpent(customer);
            const lastOrder = getLastOrder(customer);

            return `
                <tr>
                    <td><strong>${escapeHTML(customer.name)}</strong></td>
                    <td>${escapeHTML(customer.email || "-")}</td>
                    <td>${escapeHTML(customer.phone || "-")}</td>
                    <td>${orderCount}</td>
                    <td>${formatCurrency(spent)}</td>
                    <td>${formatDate(lastOrder)}</td>
                    <td>
                        <button
                            class="action-button"
                            data-customer="${escapeHTML(getCustomerKey(customer))}"
                        >
                            View Details
                        </button>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // CUSTOMER DETAILS

    function showCustomerDetails(customer) {

        document.getElementById("detail-avatar").textContent =
            (customer.name || "U").charAt(0).toUpperCase();

        document.getElementById("detail-name").textContent =
            customer.name || "-";

        document.getElementById("detail-email").textContent =
            customer.email || "-";

        document.getElementById("detail-phone").textContent =
            customer.phone || "-";

        document.getElementById("detail-address").textContent =
            customer.address || "-";

        document.getElementById("detail-city").textContent =
            customer.city || "-";

        document.getElementById("detail-postal").textContent =
            customer.postalCode || "-";

        document.getElementById("detail-orders").textContent =
            customer.orders.length;

        document.getElementById("detail-spent").textContent =
            formatCurrency(getCustomerSpent(customer));

        renderOrderHistory(customer);

        modal.classList.add("show");
    }

    // ORDER HISTORY

    function renderOrderHistory(customer) {

        const historyBody =
            document.getElementById("customer-order-history");

        if (!customer.orders.length) {
            historyBody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-state">
                        This customer has no orders yet.
                    </td>
                </tr>
            `;
            return;
        }

        const sortedOrders = [...customer.orders].sort((a, b) => {
            return new Date(b.date || 0) - new Date(a.date || 0);
        });

        historyBody.innerHTML = sortedOrders.map(order => {

            const status = order.status || "Pending";

            return `
                <tr>
                    <td>${escapeHTML(order.orderId || "-")}</td>
                    <td>${formatDate(order.date)}</td>
                    <td>${formatCurrency(order.total)}</td>
                    <td>
                        <span class="status">${escapeHTML(status)}</span>
                    </td>
                </tr>
            `;
        }).join("");
    }

    // TABLE ACTIONS

    tableBody.addEventListener("click", function (event) {

        const button = event.target.closest("[data-customer]");

        if (!button) return;

        const customer = customerList.find(item =>
            getCustomerKey(item) === button.dataset.customer
        );

        if (customer) {
            showCustomerDetails(customer);
        }
    });

    // FILTERS

    searchInput.addEventListener("input", renderCustomers);
    activityFilter.addEventListener("change", renderCustomers);

    // MODAL

    closeModalButton.addEventListener("click", function () {
        modal.classList.remove("show");
    });

    modal.addEventListener("click", function (event) {
        if (event.target === modal) {
            modal.classList.remove("show");
        }
    });

    // INITIAL RENDER

    updateStatistics();
    renderCustomers();

});
