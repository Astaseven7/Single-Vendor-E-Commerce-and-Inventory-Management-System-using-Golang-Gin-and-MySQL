
(function () {

    const STORAGE_KEY = "monoActivityLogs";
    const MAX_LOGS = 1000;

    function loadLogs() {
        try {
            const logs = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            return Array.isArray(logs) ? logs : [];

        } catch (error) {
            console.error("Failed to load activity logs:", error);
            return [];
        }
    }

    window.logMonoActivity = function ({
        description,
        actor = "System",
        module = "System",
        type = "System"
    }) {

        if (!description) {
            console.warn("Activity description is required.");
            return false;
        }

        const logs = loadLogs();

        const newLog = {
            id: "LOG-" + Date.now() + "-" +
                Math.random().toString(36).slice(2, 7),

            description,
            actor,
            module,
            type,
            date: new Date().toISOString()
        };

        logs.unshift(newLog);

        const limitedLogs = logs.slice(0, MAX_LOGS);

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(limitedLogs));
            return true;
        } catch {
            console.warn("Activity history could not be saved.");
            return false;
        }
    };
})();
