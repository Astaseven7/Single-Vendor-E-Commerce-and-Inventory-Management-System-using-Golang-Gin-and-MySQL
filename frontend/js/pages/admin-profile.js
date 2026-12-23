
(function () {
    "use strict";

    const STORAGE_KEY = "monoAdminProfile";

    const profileForm = document.getElementById("profile-form");
    const passwordForm = document.getElementById("password-form");

    const nameInput = document.getElementById("admin-name");
    const usernameInput = document.getElementById("admin-username");
    const emailInput = document.getElementById("admin-email");

    const displayName = document.getElementById("profile-display-name");
    const displayRole = document.getElementById("profile-display-role");
    const avatar = document.querySelector(".profile-avatar");

    const defaultProfile = {
        name: "Administrator",
        username: "admin",
        email: "admin@mono.com",
        role: "Administrator"
    };

    function loadProfile() {
        try {
            const savedProfile = JSON.parse(
                localStorage.getItem(STORAGE_KEY)
            );

            return {
                ...defaultProfile,
                ...(savedProfile && typeof savedProfile === "object"
                    ? savedProfile
                    : {})
            };
        } catch (error) {
            console.error("Failed to load admin profile:", error);
            return { ...defaultProfile };
        }
    }

    function saveProfile(profile) {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(profile)
            );
            return true;
        } catch (error) {
            console.error("Failed to save admin profile:", error);
            alert("Failed to save profile. Please try again.");
            return false;
        }
    }

    function renderProfile(profile) {
        nameInput.value = profile.name;
        usernameInput.value = profile.username;
        emailInput.value = profile.email;

        displayName.textContent = profile.name;
        displayRole.textContent = profile.role;

        avatar.textContent = profile.name
            ? profile.name.charAt(0).toUpperCase()
            : "A";
    }

    function logActivity(description) {
        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description,
                actor: "Administrator",
                module: "Profile",
                type: "Update"
            });
        }
    }

    let currentProfile = loadProfile();

    renderProfile(currentProfile);

    // SAVE PROFILE
    profileForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const updatedProfile = {
            ...currentProfile,
            name: nameInput.value.trim(),
            username: usernameInput.value.trim(),
            email: emailInput.value.trim()
        };

        if (
            !updatedProfile.name ||
            !updatedProfile.username ||
            !updatedProfile.email
        ) {
            alert("Please complete all profile fields.");
            return;
        }

        if (!saveProfile(updatedProfile)) {
            return;
        }

        currentProfile = updatedProfile;

        renderProfile(currentProfile);

        logActivity("Administrator profile information updated.");

        alert("Profile updated successfully.");
    });

    // PASSWORD FORM
    passwordForm.addEventListener("submit", function (event) {
        event.preventDefault();

        alert(
            "Password changes are not available yet. " +
            "A secure backend authentication system is required."
        );

        passwordForm.reset();
    });

})();
