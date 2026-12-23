document.addEventListener("DOMContentLoaded", () => {
    const byId = id => document.getElementById(id);
    const endpoint = window.monoAPI + "/produk";
    const table = byId("admin-product-list");
    const search = byId("product-search");
    const filter = byId("product-filter");
    const first = byId("product-first");
    const last = byId("product-last");
    const prev = byId("product-prev");
    const next = byId("product-next");
    const status = byId("product-status");
    const feedback = byId("product-feedback");
    const retry = byId("product-retry");
    const form = byId("product-form");
    const panel = byId("product-form-panel");
    const formError = byId("product-form-error");
    const id = byId("product-id");
    const name = byId("product-name");
    const category = byId("product-category");
    const price = byId("product-price");
    const stock = byId("product-stock");
    const currency = new Intl.NumberFormat("id-ID", {
        style: "currency", currency: "IDR", maximumFractionDigits: 2
    });

    let page = 1;
    let pages = 0;
    let editing = null;
    let previousStock;
    let writing = false;
    let controller;
    let timer;

    function message(element, text, error = false) {
        element.textContent = text;
        element.hidden = !text;
        element.classList.toggle("product-error", error);
    }

    async function request(path, options = {}) {
        const response = await fetch(endpoint + path, {
            credentials: "include", cache: "no-store", ...options
        });
        if (response.status === 401) {
            location.replace("login.html");
            throw new Error("Your session has expired. Please sign in.");
        }
        if (response.status === 403) throw new Error("Administrator access required.");
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.status !== "success") {
            throw new Error(result?.message || "Product request failed. Please try again.");
        }
        return result;
    }

    function renderRow(product) {
        const row = document.createElement("tr");
        // Keep all values from MySQL out of the HTML template.
        row.innerHTML = `
            <td><div class="admin-product-info">
                <span class="product-initial" aria-hidden="true"></span>
                <div><strong></strong><small></small></div>
            </div></td>
            <td></td><td></td><td></td>
            <td><div class="product-actions">
                <button type="button" class="edit-product">Edit</button>
                <button type="button" class="delete-product">Delete</button>
            </div></td>`;
        row.querySelector(".product-initial").innerHTML = monoImage(product.nama_produk,48);
        row.querySelector("strong").textContent = product.nama_produk;
        row.querySelector("small").textContent = "ID: " + product.id_produk;
        row.cells[1].textContent = product.kategori || "-";
        row.cells[2].textContent = currency.format(product.harga);
        row.cells[3].textContent = product.stok;
        row.querySelector(".edit-product").onclick = () => openForm(product);
        row.querySelector(".delete-product").onclick = () => {
            if (!writing && confirm('Delete "' + product.nama_produk + '" (ID ' + product.id_produk + ')?')) {
                mutate("DELETE", product.id_produk, null, product.nama_produk);
            }
        };
        return row;
    }

    function updateCategories(categories) {
        const selected = filter.value;
        const options = categories.map(value => new Option(value, value));
        if (selected && !categories.includes(selected)) options.push(new Option(selected, selected));
        filter.replaceChildren(new Option("All categories", ""), ...options);
        filter.value = selected;
        byId("product-categories").replaceChildren(...categories.map(value => new Option(value, value)));
    }

    function loadPage(target, delay = 0) {
        clearTimeout(timer);
        controller?.abort();
        controller = new AbortController();
        const { signal } = controller;
        page = target;
        first.disabled = prev.disabled = next.disabled = last.disabled = true;
        retry.hidden = byId("product-empty").hidden = true;
        table.replaceChildren();
        byId("product-count").textContent = "-";
        byId("product-page").textContent = "";
        message(status, "Loading products...");

        timer = setTimeout(async () => {
            const params = new URLSearchParams({ page: String(target) });
            if (search.value.trim()) params.set("search", search.value.trim());
            if (filter.value) params.set("kategori", filter.value);
            try {
                const result = await request("?" + params, { signal });
                if (signal.aborted) return;
                const lastPage = Math.max(1, result.total_pages);
                if (target > lastPage) {
                    loadPage(lastPage);
                    return;
                }
                pages = result.total_pages;
                updateCategories(result.categories);
                table.replaceChildren(...result.data.map(renderRow));
                byId("product-count").textContent = result.total;
                byId("product-empty").hidden = result.data.length !== 0;
                byId("product-page").textContent = pages ? "Page " + page + " of " + pages : "";
                first.disabled = prev.disabled = page <= 1;
                last.disabled = next.disabled = page >= pages;
                message(status, "");
            } catch (error) {
                if (signal.aborted) return;
                message(status, "Unable to load products. " + error.message, true);
                retry.hidden = false;
            }
        }, delay);
    }

    function openForm(product = null) {
        if (writing) return;
        editing = product?.id_produk ?? null;
        form.reset();
        id.readOnly = editing !== null;
        id.value = editing ?? "";
        name.value = product?.nama_produk ?? "";
        category.value = product?.kategori ?? "";
        price.value = product?.harga ?? "";
        previousStock = product?.stok;
        stock.value = product?.stok ?? "";
        byId("form-title").textContent = product ? "Edit Product" : "Add New Product";
        message(formError, "");
        message(feedback, "");
        panel.hidden = false;
        panel.scrollIntoView({ block: "nearest" });
        (product ? name : id).focus();
    }

    function closeForm() {
        panel.hidden = true;
        editing = null;
        form.reset();
    }

    function lockForm(locked) {
        writing = locked;
        for (const control of panel.querySelectorAll("button, input")) control.disabled = locked;
        byId("add-product-btn").disabled = locked;
        table.inert = locked;
        form.setAttribute("aria-busy", String(locked));
    }

    async function mutate(method, productId, body, productName) {
        if (writing) return;
        lockForm(true);
        const deleting = method === "DELETE";
        const notice = deleting ? feedback : formError;
        message(feedback, "");
        message(notice, deleting ? "Deleting product..." : "Saving product...");
        const options = { method };
        if (body) {
            options.headers = { "Content-Type": "application/json" };
            options.body = JSON.stringify(body);
        }

        try {
            await request(method === "POST" ? "" : "/" + productId, options);
        } catch (error) {
            message(notice, error instanceof TypeError
                ? "Unable to confirm the change. Check the product list before retrying."
                : error.message, true);
            return;
        } finally {
            lockForm(false);
        }

        if (!deleting || editing === productId) closeForm();
        const type = { POST: "Create", PUT: "Update", DELETE: "Delete" }[method];
        message(feedback, "Product #" + productId + (deleting ? " deleted." : " saved."));
        loadPage(page);
        window.logMonoActivity?.({
            description: type + " product: " + productName,
            actor: "Admin", module: "Products", type
        });
    }

    form.addEventListener("submit", event => {
        event.preventDefault();
        if (writing) return;
        if (!name.value.trim()) {
            message(formError, "Enter a product name.", true);
            name.focus();
            return;
        }
        const body = {
            nama_produk: name.value.trim(),
            kategori: category.value.trim(),
            harga: price.valueAsNumber,
            previous_stock: previousStock, stok: stock.valueAsNumber
        };
        if (editing === null) body.id_produk = id.valueAsNumber;
        mutate(editing === null ? "POST" : "PUT", editing ?? id.valueAsNumber, body, body.nama_produk);
    });

    byId("add-product-btn").onclick = () => openForm();
    byId("close-form-btn").onclick = closeForm;
    byId("cancel-form-btn").onclick = closeForm;
    search.oninput = () => loadPage(1, 300);
    filter.onchange = () => loadPage(1);
    first.onclick = () => loadPage(1);
    last.onclick = () => loadPage(pages);
    prev.onclick = () => loadPage(page - 1);
    next.onclick = () => loadPage(page + 1);
    retry.onclick = () => loadPage(page);
    loadPage(1);
});
