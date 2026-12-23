(() => {
    let signingOut = false;
    async function exitStaff(event) {
        event.preventDefault();
        if (signingOut) return;
        signingOut = true;
        const link = event.currentTarget;
        link.setAttribute("aria-busy", "true");
        try {
            await window.monoSignOut();
            location.replace(link.href);
        } catch {
            signingOut = false;
            link.removeAttribute("aria-busy");
            alert("Unable to sign out. Please try again.");
        }
    }
    for (const link of document.querySelectorAll('[data-logout], a[href="../index.html"]')) {
        link.addEventListener("click", exitStaff);
        if (!link.hasAttribute("data-logout")) link.title = "Sign out and return to the store";
    }

    const superPage = location.pathname.includes("/superadmin/");
    async function verify() {
        document.body.hidden = true;
        try {
            const response = await fetch(window.monoAPI + "/me", {
                credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000)
            });
            if (response.status === 401 || response.status === 403) {
                location.replace("login.html");
                return;
            }
            if (!response.ok) throw new Error();
            const user = await response.json();
            if (user.role !== "super_admin" && (superPage || user.role !== "admin")) {
                location.replace("login.html");
                return;
            }
            for (const name of document.querySelectorAll("#sidebar-admin-name,.admin-profile strong"))
                name.textContent = user.username;
            const avatar = document.querySelector("#sidebar-admin-avatar");
            if (avatar) avatar.textContent = user.username[0].toUpperCase();
            document.body.hidden = false;
            return user;
        } catch {
            document.body.textContent = "Unable to verify access. Reload to try again.";
            document.body.hidden = false;
        }
    }
    window.staffReady = verify();
    window.addEventListener("pagehide", () => {
        document.body.hidden = true;
        if (!signingOut) {
            try { sessionStorage.setItem("monoLeftStaff", "1"); } catch {}
        }
    });
    try { sessionStorage.removeItem("monoLeftStaff"); } catch {}
    window.addEventListener("pageshow", event => {
        if (event.persisted) location.reload();
    });
})();

// A cold dashboard sends a stats line followed by the complete snapshot.
// A cache hit (or an older server) returns the normal JSON response.
window.loadStaffDashboard = async function (showStats) {
    const response = await fetch(window.monoAPI + "/dashboard?stream=1", {
        credentials: "include", cache: "no-store", signal: AbortSignal.timeout(35000)
    });
    if (response.status === 401 || response.status === 403) location.replace("login.html");
    if (!response.ok) throw new Error("Unable to load dashboard.");
    if (!response.headers.get("Content-Type")?.includes("application/x-ndjson")) {
        const result = await response.json();
        showStats(result.data);
        return result.data;
    }
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "", received = false;
    for (;;) {
        const {value, done} = await reader.read();
        if (done) throw new Error("Incomplete dashboard. Please reload.");
        buffer += value;
        let end;
        while ((end = buffer.indexOf("\n")) >= 0) {
            const row = JSON.parse(buffer.slice(0, end));
            buffer = buffer.slice(end + 1);
            if (received) return row.data;
            showStats(row);
            received = true;
        }
    }
};

// Avoid building below-the-fold tables until the panel approaches the viewport.
window.whenPanelVisible = function (target, render) {
    if (!window.IntersectionObserver || !target) return render();
    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            observer.disconnect();
            render();
        }
    }, {rootMargin: "160px"});
    observer.observe(target);
};
