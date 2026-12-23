
document.addEventListener("DOMContentLoaded", () => {
    const profileForm = document.getElementById("profile-form");
    const profileMessage = document.getElementById("profile-message");

    const profileFields = {
        name: document.getElementById("profile-name"),
        email: document.getElementById("profile-email"),
        phone: document.getElementById("profile-phone"),
        address: document.getElementById("profile-address"),
        city: document.getElementById("profile-city"),
        postal: document.getElementById("profile-postal")
    };

    if (
        !profileForm ||
        !profileMessage ||
        Object.values(profileFields).some(field => !field)
    ) return;

    profileFields.email.readOnly = true;
    let customerId;
    const button = profileForm.querySelector('[type="submit"]');
    async function sync(save) {
        button.disabled = true;
        try {
            const body = {id_pelanggan: customerId};
            for (const [key, input] of Object.entries(profileFields)) {
                if (key !== "email") body[key] = input.value.trim();
            }
            const response = await fetch(window.monoAPI + "/profile", {
                credentials: "include", method: save ? "PUT" : "GET",
                headers: {"Content-Type": "application/json"},
                body: save ? JSON.stringify(body) : undefined
            });
            if (response.status === 401) return location.replace("login.html");
            if (!response.ok) throw new Error();
            const data = await response.json();
            customerId = data.id_pelanggan;
            for (const [key, input] of Object.entries(profileFields)) input.value = data[key] || "";
            profileMessage.textContent = save ? "Profile updated." : "";
            button.disabled = false;
        } catch {
            profileMessage.textContent = "Unable to sync profile. Check your details and reload.";
            button.disabled = !save;
        }
    }
    profileForm.addEventListener("submit", event => {
        event.preventDefault();
        if (!button.disabled) sync(true);
    });
    sync(false);
});
