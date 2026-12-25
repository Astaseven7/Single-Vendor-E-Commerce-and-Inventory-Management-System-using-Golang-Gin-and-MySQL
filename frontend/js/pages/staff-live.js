(() => {
  const root = document.querySelector("#staff-live");
  const page = location.pathname.split("/").pop().split(".")[0];
  const paths = {
    inventory: "produk",
    customers: "pelanggan",
    orders: "penjualan",
    "activity-logs": "audit",
    reports: "laporan",
    profile: "me",
    settings: "me",
  };
  const resource = paths[page] || page;
  const money = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2,
  });
  const label = (s) =>
    s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  const currency =
    /^(harga|harga_satuan|total|total_revenue|total_pendapatan|pendapatan|revenue|rata_rata_transaksi)$/;
  const display = (key, v) =>
    v == null || v === ""
      ? "—"
      : currency.test(key)
        ? money.format(v)
        : key === "is_active"
          ? Number(v)
            ? "Active"
            : "Disabled"
          : String(v);
  function node(parent, tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    parent.append(n);
    return n;
  }
  function button(parent, title, action) {
    const b = node(parent, "button", title);
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  }
  const status = node(root, "p", "Loading…", "live-status");
  status.setAttribute("role", "status");
  const tools = node(root, "form", null, "live-tools");
  const view = node(root, "div");
  let current = 1,
    sequence = 0;
  const cursors = [];
  let applied;
  const paged = !["profile", "settings", "dashboard", "reports"].includes(page);
  function field(form, key, type = "text", value = "", required = false) {
    const wrap = node(form, "label", label(key));
    const el = node(wrap, key === "alamat" ? "textarea" : "input");
    if (key !== "alamat") el.type = type;
    el.name = key;
    el.value = value ?? "";
    el.required = required;
    if (type === "number") el.min = key === "stok" ? "0" : "1";
    if (type === "password")
      el.autocomplete = key === "current" ? "current-password" : "new-password";
    return el;
  }
  function filter(key, options) {
    const select = node(node(tools, "label", label(key)), "select");
    select.name = key;
    for (const [value, title] of Object.entries(options))
      select.add(new Option(title, value));
  }
  async function request(path, method = "GET", body) {
    const response = await fetch(window.monoAPI + "/" + path, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(85000),
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: JSON.stringify(body),
    });
    if (response.status === 401) location.replace("login.html");
    const data = await response.json();
    if (!response.ok)
      throw new Error(
        data.message || "Request failed (" + response.status + ").",
      );
    return data;
  }
  function cards(obj) {
    const grid = node(view, "div", null, "live-cards");
    if (page === "dashboard") grid.classList.add("overview-cards");
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "object") continue;
      const card = node(grid, "article");
      if (k === "total_revenue") card.classList.add("revenue-card");
      node(card, "span", label(k));
      const count =
        page === "dashboard" && !currency.test(k) && Number.isFinite(Number(v));
      node(
        card,
        "strong",
        count ? Number(v).toLocaleString("id-ID") : display(k, v),
      );
    }
  }
  function table(rows, actions) {
    if (!rows?.length) {
      node(view, "p", "No records found.", "live-empty");
      return;
    }
    const box = node(view, "div", null, "live-scroll");
    box.tabIndex = 0;
    const grid = node(box, "table");
    const keys = Object.keys(rows[0]);
    const tr = node(node(grid, "thead"), "tr");
    keys.forEach((k) => node(tr, "th", label(k)));
    if (actions) node(tr, "th", "Actions");
    const tbody = node(grid, "tbody");
    for (const row of rows) {
      const line = node(tbody, "tr");
      for (const k of keys) {
        const cell = node(line, "td", display(k, row[k]));
        if (k === "nama_produk")
          cell.insertAdjacentHTML("afterbegin", monoImage(row[k], 32) + " ");
      }
      if (actions) actions(node(line, "td", null, "live-actions"), row);
    }
  }
  const schemas = {
    suppliers: ["id_supplier", "nama_supplier", "email", "telepon", "alamat"],
    customers: ["id_pelanggan", "nama", "email", "telepon", "alamat"],
    admins: ["username", "password"],
    categories: ["name"],
    settings: ["current", "next"],
    profile: ["current", "next"],
    inventory: ["stok"],
  };
  function edit(row) {
    const dialog = node(root, "dialog");
    const form = node(dialog, "form");
    node(form, "h3", row ? "Edit " + label(page) : "New " + label(page));
    const fields = schemas[page];
    for (const k of fields) {
      const type = /^(password|current|next)$/.test(k)
        ? "password"
        : k.startsWith("id_") || k === "stok"
          ? "number"
          : k === "email"
            ? "email"
            : "text";

      const required =
        !["alamat", "email", "telepon"].includes(k) ||
        (page === "suppliers" && k === "email");

      const el = field(
        form,
        k,
        type,
        k === "name" ? row?.kategori : row?.[k],
        required,
      );

      if (row && k.startsWith("id_")) el.readOnly = true;
      if (k === "password" || k === "next") el.minLength = 12;
    }
    const error = node(form, "p");
    error.setAttribute("role", "alert");
    const save = node(form, "button", "Save");
    button(form, "Cancel", () => dialog.close());
    dialog.onclose = () => dialog.remove();
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      for (const k of fields)
        if (k.startsWith("id_") || k === "stok") body[k] = Number(body[k]);
      let url = resource,
        method = row ? "PUT" : "POST";
      if (page === "categories") body.old = row.kategori;
      else if (resource === "me") url = "staff/password";
      else if (page === "inventory") {
        url += "/" + row.id_produk;
        Object.assign(body, row, {
          previous_stock: row.stok,
          stok: body.stok,
          kategori: row.kategori ?? "",
          harga: Number(row.harga),
        });
      } else if (row) url += "/" + row[fields[0]];
      try {
        await request(url, method, body);
        dialog.close();
        if (resource === "me") return location.replace("login.html");
        await load();
      } catch (e) {
        error.textContent = e.message;
        save.disabled = false;
      }
    };
    dialog.showModal();
  }
  async function change(url, method, body) {
    if (!confirm("Confirm this change?")) return;
    try {
      await request(url, method, body);
      await load();
    } catch (e) {
      status.textContent = e.message;
    }
  }
  function actions(cell, row) {
    if (["categories", "inventory", "customers", "suppliers"].includes(page))
      button(cell, page === "categories" ? "Rename" : "Edit", () => edit(row));
    if (["customers", "suppliers"].includes(page))
      button(cell, "Delete", () =>
        change(resource + "/" + row[schemas[page][0]], "DELETE"),
      );
    if (page === "orders" && row.status === "Diproses")
      for (const state of ["Selesai", "Dibatalkan"])
        button(cell, state, () =>
          change("penjualan/" + row.id_penjualan + "/status", "PUT", {
            status: state,
          }),
        );
    if (["users", "admins"].includes(page) && row.role !== "super_admin")
      button(cell, Number(row.is_active) ? "Disable" : "Enable", () =>
        change("users/" + row.id_user + "/access", "PUT", {
          active: !Number(row.is_active),
        }),
      );
  }
  let reportRequest;
  function renderReport(data) {
    const summary = data.ringkasan;
    node(view, "h3", data.tanggal_awal + " to " + data.tanggal_akhir);
    const cards = node(view, "div", null, "live-cards report-metrics");
    const add = (label, value) => {
      const card = node(cards, "article");
      node(card, "span", label);
      node(card, "strong", value);
    };
    if (data.total_orders != null)
      add("Total orders", data.total_orders.toLocaleString("id-ID"));
    add("Completed orders", summary.jumlah_transaksi.toLocaleString("id-ID"));
    add("Total revenue", money.format(summary.total_pendapatan));
    add("Average order value", money.format(summary.rata_rata_transaksi));
    add("Units sold", summary.barang_terjual.toLocaleString("id-ID"));
    node(
      view,
      "p",
      "Total orders includes all statuses. Revenue, average order value and units sold use completed orders.",
    );
    const months = data.laporan_bulanan;
    node(view, "h3", "Monthly sales");
    if (months.length) {
      const chart = node(view, "div", null, "report-sales");
      chart.setAttribute("aria-hidden", "true"); // Full values are in the table below.
      const peak = months.reduce(
        (max, m) => Math.max(max, Number(m.total_pendapatan)),
        1,
      );
      const compact = new Intl.NumberFormat("id-ID", {
        notation: "compact",
        maximumFractionDigits: 1,
      });
      for (const m of months) {
        const col = node(chart, "div");
        col.title = m.bulan + " - " + money.format(m.total_pendapatan);
        node(col, "strong", compact.format(m.total_pendapatan));
        const bar = node(col, "div", null, "report-bar");
        bar.style.height = (120 * Number(m.total_pendapatan)) / peak + "px";
        node(col, "span", m.bulan);
      }
    }
    table(months);
  }
  async function loadReport(query, seq) {
    reportRequest?.abort();
    reportRequest = new AbortController();
    query.set("stream", "1");
    const response = await fetch(window.monoAPI + "/laporan?" + query, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.any([
        reportRequest.signal,
        AbortSignal.timeout(55000),
      ]),
    });
    if (response.status === 401) location.replace("login.html");
    if (!response.ok)
      throw new Error(
        (await response.json().catch(() => null))?.message ||
          "Unable to load report.",
      );
    if (seq !== sequence) return;
    let data;
    if (
      response.headers.get("Content-Type")?.includes("application/x-ndjson")
    ) {
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "",
        shown = false;
      for (;;) {
        const chunk = await reader.read();
        if (seq !== sequence) return;
        if (chunk.done) break;
        buffer += chunk.value;
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          const part = JSON.parse(line);
          if (!shown) {
            renderReport(part);
            shown = true;
            status.textContent = "Loading top products...";
          } else data = part;
        }
      }
      if (!data?.produk_terlaris)
        throw new Error("Incomplete report. Please retry.");
    } else {
      data = await response.json();
      if (seq !== sequence) return;
      renderReport(data);
    }
    status.textContent = "";
    node(view, "h3", "Top products");
    table(data.produk_terlaris);
  }
  async function load() {
    const seq = ++sequence;
    status.textContent = "Loading…";
    view.replaceChildren();
    applied ??= new URLSearchParams(new FormData(tools));
    const query = new URLSearchParams(applied);
    for (const [k, v] of [...query]) if (!v) query.delete(k);
    if (page === "orders" && current > 1) query.set("before", cursors[current]);
    else if (paged) query.set("page", current);
    try {
      if (page === "reports") {
        await loadReport(query, seq);
        return;
      }
      if (page === "dashboard") {
        const data = await window.loadStaffDashboard((stats) => {
          if (seq !== sequence) return;
          cards(stats);
          status.textContent = "Loading order details...";
        });
        if (seq !== sequence) return;
        status.textContent = "";
        node(view, "h3", "Recent orders");
        table(data.recent_orders);
        const heading = node(view, "h3", "Top products");
        window.whenPanelVisible(heading, () => {
          if (seq === sequence) table(data.best_products);
        });
        return;
      }
      const res = await request(resource + "?" + query);
      if (seq !== sequence) return;
      status.textContent = "";
      if (resource === "me") {
        cards({ username: res.username, role: res.role, id_user: res.id_user });
        button(view, "Change password", () => edit(res));
        if (page === "settings") {
          const settings = await request("settings");
          if (seq !== sequence) return;
          node(view, "h3", "Database connection");
          cards(settings);
        }
      } else {
        if (page === "roles")
          node(
            view,
            "p",
            "Roles are enforced by the server. Customers manage their orders. Admins manage the store. Super admins also manage accounts and review activity.",
          );
        if (page === "categories")
          node(
            view,
            "p",
            "Categories come from products. Rename updates every product in that category.",
          );
        table(
          res.data,
          ["roles", "activity-logs"].includes(page) ? null : actions,
        );
        if (page === "orders" && res.has_next)
          cursors[current + 1] = res.data.at(-1).id_penjualan;
        const nav = node(view, "div", null, "live-nav");
        button(nav, "Previous", () => {
          current--;
          load();
        }).disabled = current === 1;
        node(nav, "span", "Page " + current);
        button(nav, "Next", () => {
          current++;
          load();
        }).disabled = !(res.has_next || current < res.total_pages);
      }
    } catch (e) {
      if (seq !== sequence) return;
      status.textContent = e.message;
      button(view, "Retry", load);
    }
  }
  if (paged) {
    const input = field(
      tools,
      "search",
      page === "orders" ? "number" : "search",
    );
    if (page === "activity-logs") {
      input.placeholder = "Log ID, record ID, user, activity, table or date";
      input.className = "audit-search";
      let timer;
      input.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => tools.requestSubmit(), 300);
      });
      tools.addEventListener("submit", () => clearTimeout(timer));
    }
    if (page === "orders") {
      input.placeholder = "Sale ID";
      filter("status", {
        "": "All",
        Diproses: "Diproses",
        Selesai: "Selesai",
        Dibatalkan: "Dibatalkan",
      });
    }
    if (page === "inventory") {
      input.placeholder = "Search by name or ID";

      filter("stock", {
        "": "All Stock",
        "in-stock": "In Stock",
        "low-stock": "Low Stock",
        "out-of-stock": "Out of Stock",
      });

      filter("sort", {
        "": "Product ID",
        name: "Name A-Z",
        "stock-low-high": "Stock ↑",
        "stock-high-low": "Stock ↓",
        "low-high": "Price ↑",
        "high-low": "Price ↓",
      });
    }
  }
  if (["reports", "orders"].includes(page)) {
    field(tools, "tanggal_awal", "date");
    field(tools, "tanggal_akhir", "date");
  }
  if (page === "reports") {
    const from = tools.elements.tanggal_awal,
      to = tools.elements.tanggal_akhir;
    const preset = node(node(tools, "label", "Period"), "select");
    for (const [value, title] of [
      ["year", "This year"],
      ["month", "This month"],
      ["7", "Last 7 days"],
      ["30", "Last 30 days"],
      ["custom", "Custom"],
    ]) {
      preset.add(new Option(title, value));
    }
    const iso = (d) => d.toISOString().slice(0, 10);
    function dates() {
      to.setCustomValidity("");
      if (preset.value === "custom") return;
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const { year, month, day } = Object.fromEntries(
        parts.map((p) => [p.type, p.value]),
      );
      const end = new Date(Date.UTC(+year, +month - 1, +day));
      if (preset.value === "year") {
        from.value = year + "-01-01";
        to.value = year + "-12-31";
      } else {
        to.value = iso(end);
        end.setUTCDate(
          preset.value === "month"
            ? 1
            : end.getUTCDate() - Number(preset.value) + 1,
        );
        from.value = iso(end);
      }
    }
    dates();
    preset.onchange = dates;
    from.required = to.required = true;
    from.oninput = to.oninput = () => {
      preset.value = "custom";
      to.setCustomValidity("");
    };
  }
  if (paged || page === "reports") node(tools, "button", "Apply");
  if (["customers", "suppliers", "admins"].includes(page))
    button(tools, "Add", () => edit(null));
  tools.onsubmit = (e) => {
    e.preventDefault();
    if (
      page === "reports" &&
      tools.elements.tanggal_awal.value > tools.elements.tanggal_akhir.value
    ) {
      tools.elements.tanggal_akhir.setCustomValidity(
        "End date must be on or after the start date.",
      );
      tools.reportValidity();
      return;
    }
    current = 1;
    applied = null;
    load();
  };
  // Both endpoints independently enforce staff RBAC. Keep the DOM
  // hidden until the page-specific role check succeeds.
  if (page === "dashboard" || page === "reports") load();
  else
    window.staffReady.then((user) => {
      if (user) load();
    });
})();
