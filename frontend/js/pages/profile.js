
document.addEventListener("DOMContentLoaded", () => {
    const profileForm = document.getElementById("profile-form");
    const profileMessage = document.getElementById("profile-message");

    const profileFields = {
        name: document.getElementById("profile-name"),
        email: document.getElementById("profile-email"),
        phone: document.getElementById("profile-phone"),
        address: document.getElementById("profile-address"),
        city: document.getElementById("profile-city"),
        postalCode: document.getElementById("profile-postal")
    };

    if (
        !profileForm ||
        !profileMessage ||
        Object.values(profileFields).some(field => !field)
    ) return;

    function getProfile() {
        try {
            return JSON.parse(
                localStorage.getItem("monoCustomerProfile") || "{}"
            );
        } catch (error) {
            console.error("Unable to load customer profile:", error);
            return {};
        }
    }

    function loadProfile() {
        const profile = getProfile();

        Object.keys(profileFields).forEach(key => {
            profileFields[key].value = profile[key] || "";
        });
    }

    function showMessage(message, isError = false) {
        profileMessage.textContent = message;
        profileMessage.style.color = isError ? "#111111" : "#555555";

        setTimeout(() => {
            profileMessage.textContent = "";
        }, 3000);
    }

    function logActivity() {
        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description: "Customer updated their profile",
                actor: "Customer",
                module: "Customers",
                type: "Update"
            });
        }
    }

    profileForm.addEventListener("submit", event => {
        event.preventDefault();

        const profile = {};

        Object.keys(profileFields).forEach(key => {
            profile[key] = profileFields[key].value.trim();
        });

        if (!profile.name || !profile.email) {
            showMessage("Name and email are required.", true);
            return;
        }

        try {
            localStorage.setItem(
                "monoCustomerProfile",
                JSON.stringify(profile)
            );

            logActivity();
            showMessage("Profile updated successfully.");
        } catch (error) {
            console.error("Unable to save customer profile:", error);
            showMessage("Unable to save your profile. Please try again.", true);
        }
    });

    loadProfile();
});
