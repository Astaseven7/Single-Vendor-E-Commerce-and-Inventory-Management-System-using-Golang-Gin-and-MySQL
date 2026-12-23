// Live Server uses a separate loopback port. Production proxies /api on the same origin.
window.monoAPI = location.origin === "http://127.0.0.1:5500"
    ? "http://127.0.0.1:8080/api"
    : "/api";

window.monoSignOut = async () => {
    const response = await fetch(window.monoAPI + "/logout", {
        method: "POST", credentials: "include", signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error("Logout failed");
};

// The marker records navigation in this tab only. The server determines the role.
(() => {
    const base = new URL("../", document.currentScript.src);
    const staffPage = /\/(admin|superadmin)\/(?!login\.html)/.test(location.pathname);
    if (staffPage) return;

    function checkReturn() {
        try {
            if (sessionStorage.getItem("monoLeftStaff") !== "1") return false;
        } catch { return false; }
        document.documentElement.hidden = true;
        window.monoLeavingStaff = true;
        (async () => {
            const response = await fetch(window.monoAPI + "/me", {
                credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000)
            });
            if (!response.ok && response.status !== 401) throw new Error();
            const role = response.ok ? (await response.json()).role : "guest";
            const isStaff = role === "admin" || role === "super_admin";
            if (isStaff) await window.monoSignOut();
            sessionStorage.removeItem("monoLeftStaff");
            if (isStaff) location.replace(new URL("index.html", base));
            else location.reload();
        })().catch(() => {
            document.body.textContent = "Unable to sign out safely. Reload to retry.";
            document.documentElement.hidden = false;
        });
        return true;
    }
    checkReturn();
    window.addEventListener("pageshow", event => {
        if (event.persisted && !checkReturn()) location.reload();
    });
})();

// Only share the navigation hint for this document, never the response body.
window.fetchCatalog = (url, signal) => {
    const request = fetch(url, { credentials: "include", signal });
    window.monoCatalogRole ??= request.then(
        response => response.status === 401 ? "guest" : response.headers.get("X-Mono-Role"),
        () => null
    );
    return request;
};

// Shared by storefront and staff pages. Never interpolate a database value into HTML.
window.monoImage = (() => {
    const base = new URL("../assets/images/products/", document.currentScript.src);
    const types = new Set([
        "buku-algoritma", "buku-basis-data", "komik", "novel", "headphone",
        "keyboard", "mouse", "speaker", "bola", "dumbbell", "matras", "tas-olahraga",
        "celana", "jaket", "kaos", "kemeja", "gelas", "lampu", "piring", "rak"
    ]);
    const fallback = new URL("fallback.svg", base).href;
    document.addEventListener("error", event => {
        const img = event.target;
        if (img instanceof HTMLImageElement && img.hasAttribute("data-mono-product") && img.src !== fallback) {
            img.src = fallback;
        }
    }, true);
    return (name, size = 0) => {
        const type = String(name ?? "").trim().toLowerCase()
            .replace(/\s+(?:seri\s*)?\d+$/, "").replace(/\s+/g, "-");
        const small = [32,36,48,56].includes(size);
        const width = small ? size : 720;
        const src = types.has(type)
            ? new URL((small ? "thumb/" : "") + type + ".webp?v=1", base).href
            : fallback;
        // Each image accompanies a visible product name.
        return `<img data-mono-product src="${src}" width="${width}" height="${width}" alt="" loading="lazy" decoding="async" style="display:inline-block;vertical-align:middle;object-fit:contain;border-radius:inherit">`;
    };
})();
