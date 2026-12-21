
const supplierForm = document.getElementById("supplier-form");
const supplierFormPanel = document.getElementById("supplier-form-panel");

const supplierTableBody = document.getElementById("supplier-table-body");
const supplierSearch = document.getElementById("supplier-search");
const supplierStatusFilter = document.getElementById("supplier-status-filter");

const supplierEmptyState = document.getElementById("supplier-empty-state");

let suppliers = [];

function loadSuppliers() {
    try {
        const savedSuppliers = localStorage.getItem("monoSuppliers");

        suppliers = savedSuppliers
            ? JSON.parse(savedSuppliers)
            : [];

        if (!Array.isArray(suppliers)) {
            suppliers = [];
        }
    } catch (error) {
        console.error("Unable to load suppliers:", error);
        suppliers = [];
    }
}

function saveSuppliers() {
    localStorage.setItem("monoSuppliers", JSON.stringify(suppliers));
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

function renderSupplierStats() {
    document.getElementById("total-suppliers").textContent =
        suppliers.length;

    document.getElementById("active-suppliers").textContent =
        suppliers.filter(item => item.status === "Active").length;

    document.getElementById("inactive-suppliers").textContent =
        suppliers.filter(item => item.status === "Inactive").length;
}

function renderSuppliers() {
    const keyword = supplierSearch.value.toLowerCase().trim();
    const selectedStatus = supplierStatusFilter.value;

    const filteredSuppliers = suppliers.filter(supplier => {
        const matchesSearch = [
            supplier.company,
            supplier.contact,
            supplier.email,
            supplier.phone
        ].some(value =>
            String(value || "").toLowerCase().includes(keyword)
        );

        const matchesStatus =
            selectedStatus === "all" ||
            supplier.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    supplierTableBody.innerHTML = "";

    supplierEmptyState.classList.toggle(
        "hidden",
        filteredSuppliers.length !== 0
    );

    filteredSuppliers.forEach(supplier => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(supplier.company)}</td>
            <td>${escapeHTML(supplier.contact)}</td>
            <td>${escapeHTML(supplier.email)}</td>
            <td>${escapeHTML(supplier.phone)}</td>

            <td>
                <span class="supplier-status ${supplier.status.toLowerCase()}">
                    ${escapeHTML(supplier.status)}
                </span>
            </td>

            <td>
                <div class="supplier-actions">
                    <button
                        type="button"
                        class="supplier-edit"
                        data-action="edit"
                        data-id="${supplier.id}"
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="supplier-delete"
                        data-action="delete"
                        data-id="${supplier.id}"
                    >
                        Delete
                    </button>
                </div>
            </td>
        `;

        supplierTableBody.appendChild(row);
    });
}

function refreshSuppliers() {
    renderSupplierStats();
    renderSuppliers();
}

function openSupplierForm(supplier = null) {
    supplierFormPanel.classList.remove("hidden");

    if (supplier) {
        document.getElementById("supplier-form-title").textContent =
            "Edit Supplier";

        document.getElementById("supplier-id").value = supplier.id;
        document.getElementById("supplier-company").value = supplier.company;
        document.getElementById("supplier-contact").value = supplier.contact;
        document.getElementById("supplier-email").value = supplier.email;
        document.getElementById("supplier-phone").value = supplier.phone;
        document.getElementById("supplier-address").value = supplier.address;
        document.getElementById("supplier-status").value = supplier.status;
    } else {
        supplierForm.reset();

        document.getElementById("supplier-id").value = "";

        document.getElementById("supplier-form-title").textContent =
            "Add New Supplier";
    }

    supplierFormPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function closeSupplierForm() {
    supplierForm.reset();
    supplierFormPanel.classList.add("hidden");
}

function handleSupplierSubmit(event) {
    event.preventDefault();

    const id = document.getElementById("supplier-id").value;

    const supplierData = {
        company: document.getElementById("supplier-company").value.trim(),
        contact: document.getElementById("supplier-contact").value.trim(),
        email: document.getElementById("supplier-email").value.trim(),
        phone: document.getElementById("supplier-phone").value.trim(),
        address: document.getElementById("supplier-address").value.trim(),
        status: document.getElementById("supplier-status").value
    };

    const duplicateEmail = suppliers.some(supplier =>
        supplier.email.toLowerCase() === supplierData.email.toLowerCase() &&
        String(supplier.id) !== id
    );

    if (duplicateEmail) {
        alert("This supplier email is already registered.");
        return;
    }

    if (id) {
        const supplier = suppliers.find(
            item => String(item.id) === id
        );

        if (!supplier) return;

        Object.assign(supplier, supplierData);
    } else {
        suppliers.push({
            id: Date.now(),
            ...supplierData
        });
    }

    saveSuppliers();
    refreshSuppliers();
    closeSupplierForm();
}

function handleSupplierActions(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    const supplier = suppliers.find(
        item => String(item.id) === id
    );

    if (!supplier) return;

    if (button.dataset.action === "edit") {
        openSupplierForm(supplier);
    }

    if (button.dataset.action === "delete") {
        const confirmed = confirm(
            `Are you sure you want to delete ${supplier.company}?`
        );

        if (!confirmed) return;

        suppliers = suppliers.filter(
            item => String(item.id) !== id
        );

        saveSuppliers();
        refreshSuppliers();
    }
}

document.getElementById("add-supplier-btn")
    .addEventListener("click", () => openSupplierForm());

document.getElementById("cancel-supplier-btn")
    .addEventListener("click", closeSupplierForm);

supplierForm.addEventListener("submit", handleSupplierSubmit);

supplierTableBody.addEventListener("click", handleSupplierActions);

supplierSearch.addEventListener("input", renderSuppliers);

supplierStatusFilter.addEventListener("change", renderSuppliers);

loadSuppliers();
refreshSuppliers();
