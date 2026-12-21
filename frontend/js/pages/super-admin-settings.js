
document.addEventListener("DOMContentLoaded", function () {

    const STORAGE_KEY = "monoSettings";

    const form = document.getElementById("settings-form");
    const resetButton = document.getElementById("reset-settings");
    const message = document.getElementById("settings-message");

    const fields = {
        storeName: document.getElementById("store-name"),
        storeEmail: document.getElementById("store-email"),
        storePhone: document.getElementById("store-phone"),
        storeAddress: document.getElementById("store-address"),
        storeDescription: document.getElementById("store-description"),
        currency: document.getElementById("store-currency"),
        timezone: document.getElementById("store-timezone"),
        storeStatus: document.getElementById("store-status"),
        announcement: document.getElementById("store-announcement")
    };

    const defaultSettings = {
        storeName: "MONO",
        storeEmail: "support@mono.com",
        storePhone: "",
        storeAddress: "",
        storeDescription: "Minimalist online shopping experience.",
        currency: "IDR",
        timezone: "Asia/Jakarta",
        storeStatus: "open",
        announcement: ""
    };

    // LOAD SETTINGS

    function loadSettings() {

        try {

            const saved = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "null"
            );

            return {
                ...defaultSettings,
                ...(saved && typeof saved === "object" ? saved : {})
            };

        } catch (error) {

            console.error("Unable to load settings:", error);

            return { ...defaultSettings };
        }
    }

    // POPULATE FORM

    function populateForm(settings) {

        Object.keys(fields).forEach(key => {
            fields[key].value = settings[key] ?? "";
        });
    }

    // SAVE SETTINGS

    function saveSettings(settings) {

        try {

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(settings)
            );

            return true;

        } catch (error) {

            console.error("Unable to save settings:", error);

            return false;
        }
    }

    // FORM SUBMISSION

    form.addEventListener("submit", function (event) {

        event.preventDefault();

        const settings = {};

        Object.keys(fields).forEach(key => {
            settings[key] = fields[key].value.trim();
        });

        if (!settings.storeName || !settings.storeEmail) {
            message.textContent =
                "Store name and email are required.";
            return;
        }

        if (!saveSettings(settings)) {
            message.textContent =
                "Unable to save settings. Please try again.";
            return;
        }

        message.textContent = "Settings saved successfully.";

        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description: "System settings were updated.",
                actor: "Super Admin",
                module: "Settings",
                type: "Update"
            });
        }

    });

    // RESET SETTINGS

    resetButton.addEventListener("click", function () {

        const confirmation = confirm(
            "Are you sure you want to reset all settings to default?"
        );

        if (!confirmation) return;

        if (!saveSettings(defaultSettings)) {
            message.textContent =
                "Unable to reset settings.";
            return;
        }

        populateForm(defaultSettings);

        message.textContent =
            "Settings have been reset to default.";

        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description: "System settings were reset to default.",
                actor: "Super Admin",
                module: "Settings",
                type: "Update"
            });
        }

    });

    // INITIALIZATION

    populateForm(loadSettings());

});
