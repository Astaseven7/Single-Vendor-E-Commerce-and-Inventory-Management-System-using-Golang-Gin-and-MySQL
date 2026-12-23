
document.addEventListener("DOMContentLoaded", function () {
    const API = window.monoAPI;

    const catalogContainer = document.getElementById("catalog-products");
    const searchInput = document.getElementById("product-search");
    const categoryFilter = document.getElementById("category-filter");
    const sortFilter = document.getElementById("sort-filter");
    const productCount = document.getElementById("product-count");
    const emptyState = document.getElementById("empty-state");

    if (!catalogContainer || !searchInput || !categoryFilter ||
        !sortFilter || !productCount || !emptyState) return;

    let currentPage = 1;
    let totalPages = 0;
    let controller;
    let searchTimer;
    let categoriesLoaded = false;
    const initial = new URLSearchParams(location.search).get("kategori");
    if (["Buku", "Elektronik", "Olahraga", "Pakaian", "Peralatan Rumah"].includes(initial)) {
        categoryFilter.add(new Option(initial, initial, true, true));
    }

    // PAGINATION
    const pagination = document.createElement("div");
    pagination.style.cssText =
        "display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:16px;margin:24px 0;";

    pagination.innerHTML = `
        <button class="btn btn-secondary" id="prev-page">Previous</button>
        <span id="page-info"></span>
        <button class="btn btn-primary" id="next-page">Next</button>
    `;

    catalogContainer.after(pagination);

    const prevButton = pagination.querySelector("#prev-page");
    const nextButton = pagination.querySelector("#next-page");
    const pageInfo = pagination.querySelector("#page-info");

    const currency = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    });
    const formatPrice = price => currency.format(Number(price) || 0);

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    async function loadProducts(page = 1) {
        controller?.abort();

        const request = new AbortController();
        controller = request;

        const params = new URLSearchParams({
            page: String(page),
            search: searchInput.value.trim(),
            kategori: categoryFilter.value || "all",
            sort: sortFilter.value
        });

        if (categoriesLoaded) params.set("categories", "omit");

        catalogContainer.textContent = "Loading products...";
        emptyState.hidden = true;
        productCount.textContent = "";
        prevButton.disabled = true;
        nextButton.disabled = true;

        try {
            const response = await window.fetchCatalog(`${API}/produk?${params}`, request.signal);

            if (request.signal.aborted) return;
            if (response.status === 401) {
                catalogContainer.textContent = "Please sign in to view products.";
                pageInfo.textContent = "";
                return;
            }

            if (!response.ok) {
                throw new Error("Failed to load products.");
            }

            const result = await response.json();

            if (controller !== request || request.signal.aborted) return;

            currentPage = result.page;
            totalPages = result.total_pages;

            if (!categoriesLoaded && Array.isArray(result.categories)) {
                categoryFilter.append(...result.categories.filter(name => name !== initial).map(name => new Option(name, name)));
                categoriesLoaded = true;
            }

            productCount.textContent =
                `Showing ${result.data.length} of ${result.total} products`;

            pageInfo.textContent = totalPages > 0
                ? `Page ${currentPage} of ${totalPages}`
                : "Page 0 of 0";

            emptyState.hidden = result.data.length !== 0;

            catalogContainer.innerHTML = result.data.map(product => `
                <article class="catalog-product">
                    <div class="catalog-product-image">
                        ${monoImage(product.nama_produk)}
                    </div>

                    <div class="catalog-product-info">
                        <span>${escapeHTML(product.kategori)}</span>

                        <h3>${escapeHTML(product.nama_produk)}</h3>

                        <p class="catalog-product-price">${formatPrice(product.harga)}</p>

                        <a href="product-detail.html?id=${encodeURIComponent(product.id_produk)}">
                            View Details
                        </a>
                    </div>
                </article>
            `).join("");

            prevButton.disabled = currentPage <= 1;
            nextButton.disabled = currentPage >= totalPages;

        } catch (error) {
            if (request.signal.aborted || controller !== request) return;

            catalogContainer.textContent = error.message;
            pageInfo.textContent = "";
            console.error(error);
        }
    }

    searchInput.addEventListener("input", function () {
        clearTimeout(searchTimer);

        controller?.abort();

        prevButton.disabled = true;
        nextButton.disabled = true;

        searchTimer = setTimeout(() => loadProducts(1), 350);
    });

    function reload() {
        clearTimeout(searchTimer);
        loadProducts();
    }

    categoryFilter.addEventListener("change", () => {
        const url = new URL(location.href);
        if (categoryFilter.value && categoryFilter.value !== "all") url.searchParams.set("kategori", categoryFilter.value);
        else url.searchParams.delete("kategori");
        history.replaceState(history.state, "", url);
        reload();
    });
    sortFilter.addEventListener("change", reload);

    prevButton.addEventListener("click", function () {
        if (currentPage > 1) loadProducts(currentPage - 1);
    });

    nextButton.addEventListener("click", function () {
        if (currentPage < totalPages) loadProducts(currentPage + 1);
    });

    loadProducts(1);
});
