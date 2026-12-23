
document.addEventListener("DOMContentLoaded", function () {

    const STORAGE_KEY = "monoAdmins";

    let admins = [];

    try {
        admins = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");

        if (!Array.isArray(admins)) {
            admins = [];
        }
    } catch (error) {
        console.error("Failed to load admin data:", error);
        admins = [];
    }

    // ELEMENTS

    const adminForm = document.getElementById("admin-form");
    const adminModal = document.getElementById("admin-modal");

    const adminTableBody =
        document.getElementById("admin-table-body");

    const searchInput =
        document.getElementById("search-admin");

    const statusFilter =
        document.getElementById("status-filter");

    const openModalButton =
        document.getElementById("open-add-modal");

    const closeModalButton =
        document.getElementById("close-modal");

    const cancelModalButton =
        document.getElementById("cancel-modal");

    // STORAGE

    function saveAdmins() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(admins));
    }

    // STATISTICS

    function updateStatistics() {

        const active = admins.filter(admin =>
            admin.status === "Active"
        ).length;

        const inactive = admins.length - active;

        document.getElementById("total-admins").textContent =
            admins.length;

        document.getElementById("active-admins").textContent =
            active;

        document.getElementById("inactive-admins").textContent =
            inactive;
    }

    // RENDER TABLE

    function renderAdmins() {

        const keyword = searchInput.value.toLowerCase().trim();
        const selectedStatus = statusFilter.value;

        const filteredAdmins = admins.filter(admin => {

            const matchesSearch =
                String(admin.name || "").toLowerCase().includes(keyword) ||
                String(admin.email || "").toLowerCase().includes(keyword);

            const matchesStatus =
                selectedStatus === "all" ||
                admin.status === selectedStatus;

            return matchesSearch && matchesStatus;
        });

        if (filteredAdmins.length === 0) {
            adminTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        No administrators found.
                    </td>
                </tr>
            `;

            updateStatistics();
            return;
        }

        adminTableBody.innerHTML = filteredAdmins.map(admin => {

            const statusClass =
                admin.status === "Active" ? "" : "inactive";

            return `
                <tr>
                    <td><strong>${escapeHTML(admin.name)}</strong></td>
                    <td>${escapeHTML(admin.email)}</td>
                    <td>${escapeHTML(admin.phone || "-")}</td>
                    <td>Administrator</td>
                    <td>
                        <span class="status ${statusClass}">
                            ${escapeHTML(admin.status)}
                        </span>
                    </td>
                    <td>${formatDate(admin.createdAt)}</td>
                    <td>
                        <div class="action-group">
                            <button
                                class="action-button"
                                data-action="edit"
                                data-id="${escapeHTML(admin.id)}"
                            >
                                Edit
                            </button>

                            <button
                                class="action-button"
                                data-action="toggle"
                                data-id="${escapeHTML(admin.id)}"
                            >
                                ${admin.status === "Active" ? "Disable" : "Enable"}
                            </button>

                            <button
                                class="action-button delete"
                                data-action="delete"
                                data-id="${escapeHTML(admin.id)}"
                            >
                                Delete
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        updateStatistics();
    }

    // MODAL

    function openModal() {
        adminModal.classList.add("show");
    }

    function closeModal() {
        adminModal.classList.remove("show");
        adminForm.reset();
        document.getElementById("admin-id").value = "";
        document.getElementById("modal-title").textContent =
            "Add New Admin";
    }

    openModalButton.addEventListener("click", function () {
        adminForm.reset();
        document.getElementById("admin-id").value = "";
        document.getElementById("modal-title").textContent =
            "Add New Admin";
        openModal();
    });

    closeModalButton.addEventListener("click", closeModal);
    cancelModalButton.addEventListener("click", closeModal);

    adminModal.addEventListener("click", function (event) {
        if (event.target === adminModal) {
            closeModal();
        }
    });

    // ADD AND EDIT ADMIN

    adminForm.addEventListener("submit", function (event) {

        event.preventDefault();

        const id = document.getElementById("admin-id").value;

        const name = document.getElementById("admin-name").value.trim();
        const email = document.getElementById("admin-email").value.trim();
        const phone = document.getElementById("admin-phone").value.trim();
        const status = document.getElementById("admin-status").value;

        const duplicateEmail = admins.some(admin =>
            admin.email.toLowerCase() === email.toLowerCase() &&
            String(admin.id) !== String(id)
        );

        if (duplicateEmail) {
            alert("This email address is already registered.");
            return;
        }

        if (id) {

            const adminIndex = admins.findIndex(admin =>
                String(admin.id) === String(id)
            );

            if (adminIndex === -1) {
                alert("Administrator not found.");
                return;
            }

            admins[adminIndex] = {
                ...admins[adminIndex],
                name,
                email,
                phone,
                status
            };

        } else {

            const newAdmin = {
                id: "ADM-" + Date.now(),
                name,
                email,
                phone,
                role: "Admin",
                status,
                createdAt: new Date().toISOString()
            };

            admins.push(newAdmin);
        }

        saveAdmins();
        renderAdmins();
        closeModal();
    });

    // TABLE ACTIONS

    adminTableBody.addEventListener("click", function (event) {

        const button = event.target.closest("button[data-action]");

        if (!button) return;

        const id = button.dataset.id;
        const action = button.dataset.action;

        const admin = admins.find(item =>
            String(item.id) === String(id)
        );

        if (!admin) return;

        if (action === "edit") {

            document.getElementById("admin-id").value = admin.id;
            document.getElementById("admin-name").value = admin.name;
            document.getElementById("admin-email").value = admin.email;
            document.getElementById("admin-phone").value = admin.phone || "";
            document.getElementById("admin-status").value = admin.status;

            document.getElementById("modal-title").textContent =
                "Edit Administrator";

            openModal();
        }

        if (action === "toggle") {

            const newStatus =
                admin.status === "Active" ? "Inactive" : "Active";

            const confirmation = confirm(
                `Change ${admin.name}'s status to ${newStatus}?`
            );

            if (!confirmation) return;

            admin.status = newStatus;

            saveAdmins();
            renderAdmins();
        }

        if (action === "delete") {

            const confirmation = confirm(
                `Are you sure you want to delete ${admin.name}?`
            );

            if (!confirmation) return;

            admins = admins.filter(item =>
                String(item.id) !== String(id)
            );

            saveAdmins();
            renderAdmins();
        }
    });

    // SEARCH AND FILTER

    searchInput.addEventListener("input", renderAdmins);
    statusFilter.addEventListener("change", renderAdmins);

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

    // INITIAL RENDER

    renderAdmins();

});
