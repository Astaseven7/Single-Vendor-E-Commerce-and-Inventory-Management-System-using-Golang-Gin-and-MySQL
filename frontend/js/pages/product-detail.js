
document.addEventListener("DOMContentLoaded", async () => {

    const detailContainer = document.getElementById("product-detail");
    const relatedContainer = document.getElementById("related-products");

    if (!detailContainer || !relatedContainer) return;

    // PRODUCT DATA

    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id");

    const products = [];
    function fromAPI(row) {
        return {
            id: row.id_produk,
            name: row.nama_produk,
            category: row.kategori,
            price: row.harga,
            stock: row.stok
        };
    }

    function getCurrentProduct() {
        return products[0];
    }

    // HELPERS

    const currency = new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    });
    const formatPrice = price => currency.format(Number(price) || 0);

    function escapeHTML(value) {

        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }



    // RENDER PRODUCT

    function renderProduct() {

        const product = getCurrentProduct();

        if (!product) {

            detailContainer.innerHTML = `
                <div class="empty-state">
                    <h2>Product Not Found</h2>
                    <p>The product you're looking for is unavailable.</p>
                    <a href="products.html" class="btn btn-primary">
                        Back to Products
                    </a>
                </div>
            `;

            relatedContainer.innerHTML = "";
            return;
        }

        const stock = Math.max(0, Number(product.stock) || 0);

        const stockStatus = stock > 0
            ? "In Stock"
            : "Out of Stock";

        const stockClass = stock > 0
            ? "in-stock"
            : "out-of-stock";

        detailContainer.innerHTML = `
            <div class="detail-image">

                ${monoImage(product.name)}
            </div>
            <div class="detail-info">
                <div class="detail-heading">
                    <span class="detail-category">${escapeHTML(product.category || "Uncategorized")}</span>
                    <h1>${escapeHTML(product.name)}</h1>
                    <p class="detail-price">${formatPrice(product.price)}</p>
                </div>
                <div class="detail-stock-wrapper">
                    <span class="stock-indicator ${stockClass}"></span>
                    <span class="detail-stock">${stockStatus}</span>
                    <span class="stock-divider">|</span>
                    <span class="stock-quantity">${stock} units available</span>
                </div>
                <div class="detail-description-wrapper">
                    <h3>Product Description</h3>
                    <p class="detail-description">
                        ${escapeHTML(
                            product.description || "No description available."
                        )}
                    </p>
                </div>
                <div class="detail-purchase">
                    <div class="quantity-group">
                        <label for="product-quantity">Quantity</label>
                        <input
                            type="number"
                            id="product-quantity"
                            class="form-control"
                            min="1"
                            max="${stock}"
                            value="1"
                            ${stock <= 0 ? "disabled" : ""}
                        >
                    </div>
                    <div class="detail-actions">
                        <button
                            type="button"
                            class="btn btn-primary"
                            id="add-to-cart"
                            ${stock <= 0 ? "disabled" : ""}
                        >
                            Add to Cart
                        </button>
                        <a
                            href="products.html"
                            class="btn btn-secondary"
                        >
                            Back to Products
                        </a>
                    </div>
                </div>
            </div>

        `;

        const addButton = document.getElementById("add-to-cart");

        if (addButton) {
            addButton.addEventListener("click", addToCart);
        }
    }

    function addToCart() {

        const product = getCurrentProduct();

        if (!product) {

            alert("This product is no longer available.");
            return;
        }

        const stock = Math.max(0, Number(product.stock) || 0);

        if (stock <= 0) {

            alert("This product is out of stock.");

            renderProduct();
            return;
        }

        const quantityInput = document.getElementById("product-quantity");

        const quantity = Number(quantityInput.value);

        if (
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > stock
        ) {

            alert("Please enter a valid quantity.");
            return;
        }

        let cart = [];

        try {

            cart = JSON.parse(
                localStorage.getItem("monoCart") || "[]"
            );

            if (!Array.isArray(cart)) {
                cart = [];
            }
        } catch (error) {

            console.error("Unable to load cart:", error);

            alert("Unable to access your cart.");
            return;
        }

        // Keep API product identifiers separate from legacy browser inventory.
        const cartId = "api:" + product.id;
        const existingItem = cart.find(
            item => item.productId === cartId
        );

        if (existingItem) {

            const currentQuantity = Number(existingItem.quantity) || 0;

            if (currentQuantity + quantity > stock) {

                alert("Quantity exceeds available stock.");
                return;
            }

            existingItem.quantity = currentQuantity + quantity;
        } else {

            cart.push({
                productId: cartId,
                quantity: quantity
            });
        }

        try {

            localStorage.setItem(
                "monoCart",
                JSON.stringify(cart)
            );

            alert("Product added to cart!");
        } catch (error) {

            console.error("Unable to save cart:", error);

            alert("Unable to save your cart.");
        }
    }

    // RELATED PRODUCTS

    function renderRelatedProducts() {

        const product = getCurrentProduct();

        if (!product) return;

        const related = products
            .filter(item =>
                String(item.id) !== String(product.id) &&
                item.category === product.category
            )
            .slice(0, 4);

        if (related.length === 0) {

            relatedContainer.innerHTML = `
                <p class="related-empty">No related products available.</p>
            `;
            return;
        }

        relatedContainer.innerHTML = related.map(item => `
            <a
                href="product-detail.html?id=${encodeURIComponent(item.id)}"
                class="related-card"
            >
                <div class="related-image">

                    ${monoImage(item.name)}
                </div>
                <div class="related-info">
                    <h3>${escapeHTML(item.name)}</h3>
                    <p>${formatPrice(item.price)}</p>
                </div>
            </a>

        `).join("");
    }

    if (!/^[1-9][0-9]{0,9}$/.test(productId)) {
        renderProduct();
        return;
    }

    detailContainer.textContent = "Loading product...";
    try {
        const response = await window.fetchCatalog(window.monoAPI + "/produk/" + productId);
        if (response.status === 401) {
            detailContainer.textContent = "Please sign in to view this product.";
            return;
        }
        if (response.status === 404) {
            renderProduct();
            return;
        }
        if (!response.ok) throw new Error();
        const result = await response.json();
        products.push(fromAPI(result.data));
        renderProduct();
    } catch {
        detailContainer.textContent = "Unable to load this product. Please try again.";
        return;
    }

    async function loadRelated() {
        const category = products[0].category;
        try {
            const params = new URLSearchParams({ kategori: category, view: "featured" });
            const response = await window.fetchCatalog(window.monoAPI + "/produk?" + params);
            if (!response.ok) throw new Error();
            products.push(...(await response.json()).data.map(fromAPI));
            renderRelatedProducts();
        } catch {
            relatedContainer.textContent = "Unable to load related products.";
        }
    }

    if (!products[0].category) {
        renderRelatedProducts();
    } else if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            observer.disconnect();
            loadRelated();
        }, { rootMargin: "240px" });
        observer.observe(relatedContainer);
    } else {
        loadRelated();
    }
});
