
document.addEventListener("DOMContentLoaded", function () {

    // MONO - ADMIN PRODUCT MANAGEMENT

    const productForm = document.getElementById("product-form");
    const formPanel = document.getElementById("product-form-panel");
    const productList = document.getElementById("admin-product-list");
    const productSearch = document.getElementById("product-search");
    const productCount = document.getElementById("product-count");
    const productEmpty = document.getElementById("product-empty");

    const productImageFile = document.getElementById("product-image-file");
    const imagePreviewContainer = document.getElementById("image-preview-container");
    const productImagePreview = document.getElementById("product-image-preview");
    const removeProductImage = document.getElementById("remove-product-image");

    const productFields = {
        id: document.getElementById("product-id"),
        name: document.getElementById("product-name"),
        category: document.getElementById("product-category"),
        price: document.getElementById("product-price"),
        stock: document.getElementById("product-stock"),
        description: document.getElementById("product-description")
    };


    // DATA

    let productData = getProducts();
    let currentImage = "";
    let selectedImageFile = null;
    let previewObjectURL = null;

    function refreshProducts() {
        productData = getProducts();
    }


    // HELPERS

    function formatPrice(price) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0
        }).format(price);
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function logActivity(description, type) {
        if (typeof window.logMonoActivity === "function") {
            window.logMonoActivity({
                description,
                actor: "Admin",
                module: "Products",
                type
            });
        }
    }

    function clearPreviewURL() {
        if (previewObjectURL) {
            URL.revokeObjectURL(previewObjectURL);
            previewObjectURL = null;
        }
    }

    function showImagePreview(imageSource) {
        if (!imageSource) {
            productImagePreview.src = "";
            imagePreviewContainer.hidden = true;
            return;
        }

        productImagePreview.src = imageSource;
        imagePreviewContainer.hidden = false;
    }

    function resetImageSelection() {
        clearPreviewURL();

        selectedImageFile = null;
        productImageFile.value = "";

        currentImage = "";
        showImagePreview("");
    }


    // IMAGE COMPRESSION

    function compressImage(file) {
        return new Promise((resolve, reject) => {

            const image = new Image();
            const objectURL = URL.createObjectURL(file);

            image.onload = function () {

                const maxDimension = 1000;
                let width = image.width;
                let height = image.height;

                if (width > maxDimension || height > maxDimension) {
                    const scale = Math.min(
                        maxDimension / width,
                        maxDimension / height
                    );

                    width = Math.round(width * scale);
                    height = Math.round(height * scale);
                }

                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext("2d");

                context.fillStyle = "#ffffff";
                context.fillRect(0, 0, width, height);
                context.drawImage(image, 0, 0, width, height);

                URL.revokeObjectURL(objectURL);

                resolve(canvas.toDataURL("image/jpeg", 0.78));
            };

            image.onerror = function () {
                URL.revokeObjectURL(objectURL);
                reject(new Error("Unable to process this image."));
            };

            image.src = objectURL;
        });
    }


    // FORM

    function openProductForm() {

        productForm.reset();
        productFields.id.value = "";

        resetImageSelection();

        if (typeof window.loadProductCategoryOptions === "function") {
            window.loadProductCategoryOptions("");
        }

        document.getElementById("form-title").textContent =
            "Add New Product";

        formPanel.hidden = false;
        formPanel.scrollIntoView({ behavior: "smooth" });
    }

    function closeProductForm() {
        formPanel.hidden = true;
        productForm.reset();
        resetImageSelection();
    }


    // IMAGE FILE SELECTION

    productImageFile.addEventListener("change", function () {

        const file = productImageFile.files[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Please select a JPG, PNG, or WEBP image.");
            productImageFile.value = "";
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Image size must not exceed 5 MB.");
            productImageFile.value = "";
            return;
        }

        clearPreviewURL();

        selectedImageFile = file;
        previewObjectURL = URL.createObjectURL(file);

        showImagePreview(previewObjectURL);
    });


    // REMOVE IMAGE

    removeProductImage.addEventListener("click", function () {

        resetImageSelection();

    });


    // RENDER PRODUCTS

    function renderProducts() {

        refreshProducts();

        const keyword = productSearch.value.toLowerCase().trim();

        const filteredProducts = productData.filter(product =>
            String(product.name).toLowerCase().includes(keyword) ||
            String(product.category).toLowerCase().includes(keyword)
        );

        productCount.textContent = filteredProducts.length;
        productList.innerHTML = "";

        productEmpty.hidden = filteredProducts.length !== 0;

        filteredProducts.forEach(product => {

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>
                    <div class="admin-product-info">
                        <img
                            src="${escapeHTML(product.image || "")}"
                            alt="${escapeHTML(product.name)}"
                        >

                        <div>
                            <strong>${escapeHTML(product.name)}</strong>
                            <small>ID: ${escapeHTML(product.id)}</small>
                        </div>
                    </div>
                </td>

                <td>${escapeHTML(product.category)}</td>
                <td>${formatPrice(product.price)}</td>
                <td>${escapeHTML(product.stock)}</td>

                <td>
                    <div class="product-actions">
                        <button
                            class="edit-product"
                            data-id="${escapeHTML(product.id)}"
                        >
                            Edit
                        </button>

                        <button
                            class="delete-product"
                            data-id="${escapeHTML(product.id)}"
                        >
                            Delete
                        </button>
                    </div>
                </td>
            `;

            productList.appendChild(row);
        });
    }


    // EDIT PRODUCT

    function editProduct(productId) {

        refreshProducts();

        const product = productData.find(
            item => String(item.id) === String(productId)
        );

        if (!product) return;

        if (typeof window.loadProductCategoryOptions === "function") {
            window.loadProductCategoryOptions(product.category);
        }

        productForm.reset();
        resetImageSelection();

        productFields.id.value = product.id;
        productFields.name.value = product.name;
        productFields.category.value = product.category;
        productFields.price.value = product.price;
        productFields.stock.value = product.stock;
        productFields.description.value = product.description;

        // Preserve existing product image
        currentImage = product.image || "";
        showImagePreview(currentImage);

        document.getElementById("form-title").textContent =
            "Edit Product";

        formPanel.hidden = false;
        formPanel.scrollIntoView({ behavior: "smooth" });
    }


    // SAVE PRODUCT

    productForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        refreshProducts();

        const submitButton = productForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton.disabled) return;

        submitButton.disabled = true;

        try {

            const id = productFields.id.value;

            let imageData = currentImage;

            // Process new uploaded image
            if (selectedImageFile) {
                imageData = await compressImage(selectedImageFile);
            }

            const newProduct = {

                id: id
                    ? Number(id)
                    : Math.max(
                        0,
                        ...productData.map(item => Number(item.id) || 0)
                    ) + 1,

                name: productFields.name.value.trim(),
                category: productFields.category.value.trim(),
                price: Number(productFields.price.value),
                stock: Number(productFields.stock.value),
                image: imageData,
                description: productFields.description.value.trim()

            };

            if (
                !newProduct.name ||
                !newProduct.category ||
                !newProduct.image ||
                !newProduct.description ||
                !Number.isFinite(newProduct.price) ||
                newProduct.price <= 0 ||
                !Number.isInteger(newProduct.stock) ||
                newProduct.stock < 0
            ) {
                alert("Please check the product information.");
                return;
            }

            let updatedProducts;

            if (id) {

                updatedProducts = productData.map(product =>
                    String(product.id) === String(id)
                        ? newProduct
                        : product
                );

            } else {

                updatedProducts = [
                    ...productData,
                    newProduct
                ];

            }

            const saved = saveProducts(updatedProducts);

            if (!saved) {
                alert("Unable to save product data. Storage may be full.");
                return;
            }

            if (id) {

                logActivity(
                    `Updated product: ${newProduct.name}`,
                    "Update"
                );

            } else {

                logActivity(
                    `Added new product: ${newProduct.name}`,
                    "Create"
                );

            }

            closeProductForm();
            renderProducts();

            alert(
                id
                    ? "Product updated successfully."
                    : "Product added successfully."
            );

        } catch (error) {

            console.error("Product save error:", error);
            alert("Unable to process or save this image. Please try another image.");

        } finally {

            submitButton.disabled = false;

        }

    });


    // DELETE PRODUCT

    productList.addEventListener("click", function (event) {

        const editButton = event.target.closest(".edit-product");
        const deleteButton = event.target.closest(".delete-product");

        if (editButton) {
            editProduct(editButton.dataset.id);
        }

        if (deleteButton) {

            refreshProducts();

            const productId = deleteButton.dataset.id;

            const product = productData.find(
                item => String(item.id) === String(productId)
            );

            if (!product) return;

            const confirmed = confirm(
                `Are you sure you want to delete "${product.name}"?`
            );

            if (!confirmed) return;

            const updatedProducts = productData.filter(
                item => String(item.id) !== String(productId)
            );

            const saved = saveProducts(updatedProducts);

            if (!saved) {
                alert("Unable to delete product.");
                return;
            }

            logActivity(
                `Deleted product: ${product.name}`,
                "Delete"
            );

            renderProducts();

            alert("Product deleted successfully.");
        }

    });


    // BUTTON EVENTS

    document.getElementById("add-product-btn")
        .addEventListener("click", openProductForm);

    document.getElementById("close-form-btn")
        .addEventListener("click", closeProductForm);

    document.getElementById("cancel-form-btn")
        .addEventListener("click", closeProductForm);

    productSearch.addEventListener("input", renderProducts);


    // INITIALIZATION

    renderProducts();

});
