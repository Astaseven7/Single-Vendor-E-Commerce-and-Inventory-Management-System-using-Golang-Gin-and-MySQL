
document.addEventListener("DOMContentLoaded", function () {

    const STORAGE_KEY = "monoActivityLogs";

    // ELEMENTS

    const tableBody =
        document.getElementById("activity-table-body");

    const searchInput =
        document.getElementById("search-log");

    const moduleFilter =
        document.getElementById("module-filter");

    const typeFilter =
        document.getElementById("type-filter");

    const clearButton =
        document.getElementById("clear-logs");

    // LOAD LOGS

    function loadLogs() {

        try {

            const logs = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            return Array.isArray(logs) ? logs : [];

        } catch (error) {

            console.error("Unable to load activity logs:", error);

            return [];
        }
    }

    let logs = loadLogs();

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

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "-";
        }

        return parsedDate.toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function isToday(date) {

        const parsedDate = new Date(date);
        const today = new Date();

        return (
            parsedDate.getDate() === today.getDate() &&
            parsedDate.getMonth() === today.getMonth() &&
            parsedDate.getFullYear() === today.getFullYear()
        );
    }

    // STATISTICS

    function updateStatistics() {

        document.getElementById("total-activities").textContent =
            logs.length;

        document.getElementById("today-activities").textContent =
            logs.filter(log => isToday(log.date)).length;

        document.getElementById("admin-activities").textContent =
            logs.filter(log =>
                String(log.actor || "").toLowerCase().includes("admin")
            ).length;

        document.getElementById("system-activities").textContent =
            logs.filter(log =>
                String(log.type || "").toLowerCase() === "system"
            ).length;
    }

    // RENDER TABLE

    function renderLogs() {

        const keyword = searchInput.value.toLowerCase().trim();
        const selectedModule = moduleFilter.value;
        const selectedType = typeFilter.value;

        const filteredLogs = logs.filter(log => {

            const matchesSearch =
                String(log.description || "").toLowerCase().includes(keyword) ||
                String(log.actor || "").toLowerCase().includes(keyword);

            const matchesModule =
                selectedModule === "all" ||
                log.module === selectedModule;

            const matchesType =
                selectedType === "all" ||
                log.type === selectedType;

            return matchesSearch && matchesModule && matchesType;
        });

        if (filteredLogs.length === 0) {

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        No activity logs found.
                    </td>
                </tr>
            `;

            updateStatistics();
            return;
        }

        tableBody.innerHTML = filteredLogs.map(log => {

            return `
                <tr>
                    <td>${escapeHTML(log.description)}</td>
                    <td>${escapeHTML(log.actor)}</td>
                    <td>${escapeHTML(log.module)}</td>
                    <td>
                        <span class="log-badge">
                            ${escapeHTML(log.type)}
                        </span>
                    </td>
                    <td>${formatDate(log.date)}</td>
                </tr>
            `;

        }).join("");

        updateStatistics();
    }

    // SEARCH AND FILTER

    searchInput.addEventListener("input", renderLogs);
    moduleFilter.addEventListener("change", renderLogs);
    typeFilter.addEventListener("change", renderLogs);

    // CLEAR LOGS

    clearButton.addEventListener("click", function () {

        if (logs.length === 0) {
            alert("There are no activity logs to clear.");
            return;
        }

        const confirmation = confirm(
            "Are you sure you want to clear all activity logs? This action cannot be undone."
        );

        if (!confirmation) return;

        logs = [];

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(logs)
        );

        renderLogs();

    });

    // INITIAL RENDER

    renderLogs();

});
