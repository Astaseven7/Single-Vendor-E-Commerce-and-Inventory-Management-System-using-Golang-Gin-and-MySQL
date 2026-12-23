(() => {
    try {
        const profile = JSON.parse(localStorage.getItem("monoAdminProfile"));
        const name = document.getElementById("sidebar-admin-name");
        const avatar = document.getElementById("sidebar-admin-avatar");
        if (name && avatar && typeof profile?.name === "string" && profile.name.trim()) {
            name.textContent = profile.name.trim();
            avatar.textContent = profile.name.trim()[0].toUpperCase();
        }
    } catch {
        // Keep the default profile when browser storage is inaccessible.
    }
})();
