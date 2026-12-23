(() => {
    const header = document.querySelector(".site-header");
    const sidebar = document.querySelector(".admin-sidebar, .super-sidebar");
    const root = new URL("../", document.currentScript.src);
    const toggle = document.createElement("button");
    toggle.className = "menu-toggle";
    toggle.type = "button";
    toggle.innerHTML = '<span aria-hidden="true"></span>';
    if (header) {
        const current = location.pathname.split("/").pop() || "index.html";
        const links = [
            ["Home", "index.html"], ["Categories", "index.html#categories"],
            ["Products", "customer/products.html"], ["About", "index.html#about"]
        ];
        header.innerHTML = `<div class="header-inner">
            <a href="${root}index.html" class="brand">MONO.</a>
            <nav class="header-nav" id="store-nav" aria-label="Main"></nav>
            <div class="header-actions" id="header-actions"></div>
        </div>`;
        const nav = header.querySelector("nav");
        for (const [text, path] of links) {
            const link = document.createElement("a");
            link.href = new URL(path, root);
            link.textContent = text;
            if (path.endsWith("/" + current) || path === current) link.setAttribute("aria-current","page");
            nav.append(link);
        }
        nav.before(toggle);
        toggle.setAttribute("aria-controls", "store-nav header-actions");
    } else if (sidebar) {
        sidebar.id ||= "staff-sidebar";
        const bar = document.createElement("div");
        bar.className = "staff-menu-bar";
        bar.innerHTML = '<a href="dashboard.html">MONO.</a>';
        bar.append(toggle);
        sidebar.before(bar);
        toggle.setAttribute("aria-controls", sidebar.id);
    } else return;

    const host = header || sidebar;
    const small = matchMedia("(max-width: 900px)");
    function setOpen(open) {
        host.classList.toggle("menu-open", open);
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    }
    setOpen(false);
    toggle.addEventListener("click", () => setOpen(!host.classList.contains("menu-open")));
    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && host.classList.contains("menu-open")) {
            setOpen(false);
            toggle.focus();
        }
    });
    document.addEventListener("click", e => {
        if (!toggle.contains(e.target) && (!host.contains(e.target) || e.target.closest("a"))) setOpen(false);
    });
    document.addEventListener("focusin", e => {
        if (!host.contains(e.target) && e.target !== toggle) setOpen(false);
    });
    small.addEventListener("change", () => setOpen(false));
    window.addEventListener("pageshow", () => setOpen(false));
})();
