
document.addEventListener("DOMContentLoaded", function () {
    const API = "http://127.0.0.1:8080/api";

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

    // PAGINATION
    const pagination = document.createElement("div");
    pagination.style.cssText =
        "display:flex;justify-content:center;align-items:center;gap:16px;margin:24px 0;";

    pagination.innerHTML = `
        <button class="btn btn-secondary" id="prev-page">Previous</button>
        <span id="page-info"></span>
        <button class="btn btn-primary" id="next-page">Next</button>
    `;

    catalogContainer.after(pagination);

    const prevButton = pagination.querySelector("#prev-page");
    const nextButton = pagination.querySelector("#next-page");
    const pageInfo = pagination.querySelector("#page-info");

    function formatPrice(price) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(Number(price) || 0);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function loadCategories(categories) {
        const selected = categoryFilter.value;

        categoryFilter.innerHTML =
            '<option value="all">All Categories</option>';

        categories.forEach(category => {
            const option = document.createElement("option");
            option.value = category;
            option.textContent = category;
            categoryFilter.appendChild(option);
        });

        categoryFilter.value = categories.includes(selected)
            ? selected
            : "all";
    }

    async function loadProducts(page = 1) {
        if (controller) controller.abort();

        const request = new AbortController();
        controller = request;

        const params = new URLSearchParams({
            page: String(page),
            search: searchInput.value.trim(),
            kategori: categoryFilter.value || "all",
            sort: sortFilter.value
        });

        catalogContainer.textContent = "Loading products...";
        emptyState.hidden = true;
        productCount.textContent = "";
        prevButton.disabled = true;
        nextButton.disabled = true;

        try {
            const response = await fetch(
                `${API}/produk?${params.toString()}`,
                {
                    credentials: "include",
                    signal: request.signal
                }
            );

            if (response.status === 401) {
                throw new Error("Please sign in to view products.");
            }

            if (!response.ok) {
                throw new Error("Failed to load products.");
            }

            const result = await response.json();

            if (controller !== request) return;

            currentPage = result.page;
            totalPages = result.total_pages;

            loadCategories(result.categories || []);

            catalogContainer.innerHTML = "";

            productCount.textContent =
                `Showing ${result.data.length} of ${result.total} products`;

            pageInfo.textContent = totalPages > 0
                ? `Page ${currentPage} of ${totalPages}`
                : "Page 0 of 0";

            emptyState.hidden = result.data.length !== 0;

            result.data.forEach(product => {
                const card = document.createElement("article");
                card.className = "catalog-product";

                card.innerHTML = `
                    <div class="catalog-product-image">
                        <img
                            src="https://placehold.co/600x600?text=No+Image"
                            alt="${escapeHTML(product.nama_produk)}"
                            loading="lazy"
                        >
                    </div>

                    <div class="catalog-product-info">
                        <span>${escapeHTML(product.kategori)}</span>

                        <h3>${escapeHTML(product.nama_produk)}</h3>

                        <p class="catalog-product-price">
                            ${formatPrice(product.harga)}
                        </p>

                        <a href="product-detail.html?id=${encodeURIComponent(product.id_produk)}">
                            View Details
                        </a>
                    </div>
                `;

                catalogContainer.appendChild(card);
            });

            prevButton.disabled = currentPage <= 1;
            nextButton.disabled = currentPage >= totalPages;

        } catch (error) {
            if (error.name === "AbortError" || controller !== request) return;

            catalogContainer.textContent = error.message;
            pageInfo.textContent = "";
            console.error(error);
        }
    }

    searchInput.addEventListener("input", function () {
        clearTimeout(searchTimer);

        if (controller) controller.abort();

        prevButton.disabled = true;
        nextButton.disabled = true;

        searchTimer = setTimeout(() => loadProducts(1), 350);
    });

    categoryFilter.addEventListener("change", function () {
        clearTimeout(searchTimer);
        loadProducts(1);
    });

    sortFilter.addEventListener("change", function () {
        clearTimeout(searchTimer);
        loadProducts(1);
    });

    prevButton.addEventListener("click", function () {
        if (currentPage > 1) loadProducts(currentPage - 1);
    });

    nextButton.addEventListener("click", function () {
        if (currentPage < totalPages) loadProducts(currentPage + 1);
    });

    loadProducts(1);
});
