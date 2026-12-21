
document.addEventListener("DOMContentLoaded", function () {

    const STORAGE_KEY = "monoRoles";

    const modules = [
        "Dashboard",
        "Admin Management",
        "User Management",
        "Roles & Permissions",
        "Activity Logs",
        "System Settings",
        "System Reports",
        "Products",
        "Categories",
        "Inventory",
        "Orders",
        "Customers",
        "Suppliers"
    ];

    const roles = ["Super Admin", "Admin", "Customer"];

    const permissions = ["view", "create", "edit", "delete"];

    // DEFAULT PERMISSIONS

    function createPermissions(allowedModules) {

        const result = {};

        modules.forEach(module => {

            const allowed = allowedModules.includes(module);

            result[module] = {
                view: allowed,
                create: allowed,
                edit: allowed,
                delete: allowed
            };
        });

        return result;
    }

    const defaultRoles = {

        "Super Admin": createPermissions(modules),

        "Admin": createPermissions([
            "Dashboard",
            "Products",
            "Categories",
            "Inventory",
            "Orders",
            "Customers",
            "Suppliers",
            "System Reports"
        ]),

        "Customer": createPermissions([
            "Products",
            "Orders",
            "Customers"
        ])
    };

    // LOAD SAVED PERMISSIONS

    function loadRoles() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

            if (!saved) {
                return structuredClone(defaultRoles);
            }

            const result = structuredClone(defaultRoles);

            roles.forEach(role => {

                if (!saved[role]) return;

                modules.forEach(module => {

                    if (!saved[role][module]) return;

                    permissions.forEach(permission => {

                        if (
                            typeof saved[role][module][permission] === "boolean"
                        ) {
                            result[role][module][permission] =
                                saved[role][module][permission];
                        }
                    });
                });
            });

            return result;

        } catch (error) {

            console.error("Unable to load role permissions:", error);

            return structuredClone(defaultRoles);
        }
    }

    let rolePermissions = loadRoles();

    // ELEMENTS

    const tableBody =
        document.getElementById("permission-table-body");

    const saveButton =
        document.getElementById("save-permissions");

    // RENDER TABLE

    function renderTable() {

        tableBody.innerHTML = "";

        modules.forEach(module => {

            roles.forEach(role => {

                const permission = rolePermissions[role][module];

                const row = document.createElement("tr");

                row.innerHTML = `
                    <td class="module-name">${escapeHTML(module)}</td>
                    <td class="role-name">${escapeHTML(role)}</td>

                    ${permissions.map(type => {

                        const locked = role === "Super Admin";

                        return `
                            <td>
                                <input
                                    type="checkbox"
                                    class="permission-checkbox"
                                    data-role="${escapeHTML(role)}"
                                    data-module="${escapeHTML(module)}"
                                    data-permission="${type}"
                                    ${permission[type] ? "checked" : ""}
                                    ${locked ? "disabled" : ""}
                                >
                            </td>
                        `;
                    }).join("")}
                `;

                tableBody.appendChild(row);
            });
        });

        updateRoleSummary();
    }

    // ROLE SUMMARY

    function updateRoleSummary() {

        roles.forEach(role => {

            let total = 0;

            modules.forEach(module => {

                permissions.forEach(type => {

                    if (rolePermissions[role][module][type]) {
                        total++;
                    }
                });
            });

            const elementId = {
                "Super Admin": "super-admin-permissions",
                "Admin": "admin-permissions",
                "Customer": "customer-permissions"
            }[role];

            document.getElementById(elementId).textContent =
                `${total} Permissions`;
        });
    }

    // HANDLE PERMISSION CHANGES

    tableBody.addEventListener("change", function (event) {

        const checkbox = event.target;

        if (!checkbox.classList.contains("permission-checkbox")) {
            return;
        }

        const role = checkbox.dataset.role;
        const module = checkbox.dataset.module;
        const type = checkbox.dataset.permission;

        if (role === "Super Admin") return;

        const permission = rolePermissions[role][module];

        if (type === "view" && !checkbox.checked) {

            permission.view = false;
            permission.create = false;
            permission.edit = false;
            permission.delete = false;

        } else {

            permission[type] = checkbox.checked;
        }

        renderTable();
    });

    // SAVE PERMISSIONS

    saveButton.addEventListener("click", function () {

        // Super Admin always keeps full permissions.

        rolePermissions["Super Admin"] =
            structuredClone(defaultRoles["Super Admin"]);

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(rolePermissions)
        );

        alert("Role permissions saved successfully.");

        renderTable();
    });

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

    // INITIAL RENDER

    renderTable();

});
