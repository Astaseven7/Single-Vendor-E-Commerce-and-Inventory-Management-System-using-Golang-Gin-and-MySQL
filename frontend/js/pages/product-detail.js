
document.addEventListener("DOMContentLoaded", () => {

    const detailContainer = document.getElementById("product-detail");
    const relatedContainer = document.getElementById("related-products");

    if (!detailContainer || !relatedContainer) return;

    // PRODUCT DATA

    const params = new URLSearchParams(window.location.search);
    const productId = params.get("id");


    function getProductsData() {

        if (typeof getProducts === "function") {
            const data = getProducts();

            return Array.isArray(data) ? data : [];
        }

        try {

            const savedProducts = JSON.parse(
                localStorage.getItem("monoProducts") || "[]"
            );

            return Array.isArray(savedProducts)
                ? savedProducts
                : [];

        } catch (error) {

            console.error("Unable to load products:", error);

            return [];
        }

    }


    function getCurrentProduct() {

        return getProductsData().find(
            item => String(item.id) === String(productId)
        );

    }


    // HELPERS


    function formatPrice(price) {

        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(Number(price) || 0);

    }


    function escapeHTML(value) {

        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);

    }


    function createProductImage(image, name, className = "") {

        const safeName = escapeHTML(name);

        if (!image) {

            return `
                <div class="${className} product-image-placeholder">
                    <span>No Image Available</span>
                </div>
            `;

        }

        return `
            <img
                class="${className}"
                src="${escapeHTML(image)}"
                alt="${safeName}"
                loading="lazy"
            >
        `;

    }


    // RENDER PRODUCT

    function renderProduct() {

        const product = getCurrentProduct();

        if (!product) {

            detailContainer.innerHTML = `
                <div class="empty-state">

                    <h2>Product Not Found</h2>

                    <p>
                        The product you're looking for is unavailable.
                    </p>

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

            <!-- PRODUCT IMAGE -->

            <div class="detail-image">

                ${createProductImage(product.image, product.name)}

            </div>


            <!-- PRODUCT INFORMATION -->

            <div class="detail-info">

                <!-- HEADING -->

                <div class="detail-heading">

                    <span class="detail-category">
                        ${escapeHTML(product.category || "Uncategorized")}
                    </span>

                    <h1>
                        ${escapeHTML(product.name)}
                    </h1>

                    <p class="detail-price">
                        ${formatPrice(product.price)}
                    </p>

                </div>


                <!-- STOCK -->

                <div class="detail-stock-wrapper">

                    <span class="stock-indicator ${stockClass}"></span>

                    <span class="detail-stock">
                        ${stockStatus}
                    </span>

                    <span class="stock-divider">|</span>

                    <span class="stock-quantity">
                        ${stock} units available
                    </span>

                </div>


                <!-- DESCRIPTION -->

                <div class="detail-description-wrapper">

                    <h3>Product Description</h3>

                    <p class="detail-description">
                        ${escapeHTML(
                            product.description || "No description available."
                        )}
                    </p>

                </div>


                <!-- PURCHASE -->

                <div class="detail-purchase">

                    <div class="quantity-group">

                        <label for="product-quantity">
                            Quantity
                        </label>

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


        const existingItem = cart.find(
            item => String(item.productId) === String(product.id)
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
                productId: product.id,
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


        const related = getProductsData()
            .filter(item =>
                String(item.id) !== String(product.id) &&
                item.category === product.category
            )
            .slice(0, 4);


        if (related.length === 0) {

            relatedContainer.innerHTML = `
                <p class="related-empty">
                    No related products available.
                </p>
            `;

            return;
        }


        relatedContainer.innerHTML = related.map(item => `

            <a
                href="product-detail.html?id=${encodeURIComponent(item.id)}"
                class="related-card"
            >

                <div class="related-image">

                    ${createProductImage(item.image, item.name)}

                </div>


                <div class="related-info">

                    <h3>
                        ${escapeHTML(item.name)}
                    </h3>

                    <p>
                        ${formatPrice(item.price)}
                    </p>

                </div>

            </a>

        `).join("");

    }


    // INITIALIZE

    renderProduct();

    renderRelatedProducts();

});
