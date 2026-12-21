
document.addEventListener("DOMContentLoaded", async function () {
    const API = "http://127.0.0.1:8080/api";
    const productContainer = document.getElementById("featured-products");

    if (!productContainer) return;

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

    productContainer.textContent = "Loading products...";

    try {
        const response = await fetch(`${API}/produk?page=1`, {
            credentials: "include"
        });

        if (response.status === 401) {
            productContainer.textContent = "Please sign in to view products.";
            return;
        }

        if (!response.ok) {
            throw new Error("Failed to load products");
        }

        const result = await response.json();
        const products = result.data.slice(0, 4);

        productContainer.innerHTML = "";

        if (products.length === 0) {
            productContainer.textContent = "No products available.";
            return;
        }

        products.forEach(product => {
            const productCard = document.createElement("article");
            productCard.className = "product-card";

            productCard.innerHTML = `
                <div class="product-image">
                    <img
                        src="https://placehold.co/600x600?text=No+Image"
                        alt="${escapeHTML(product.nama_produk)}"
                        loading="lazy"
                    >
                </div>

                <div class="product-info">
                    <span class="product-category">
                        ${escapeHTML(product.kategori)}
                    </span>

                    <h3>${escapeHTML(product.nama_produk)}</h3>

                    <p class="product-price">
                        ${formatPrice(product.harga)}
                    </p>

                    <a href="customer/product-detail.html?id=${encodeURIComponent(product.id_produk)}"
                       class="product-link">
                        View Details
                    </a>
                </div>
            `;

            productContainer.appendChild(productCard);
        });

    } catch (error) {
        console.error(error);
        productContainer.textContent = "Unable to load products from server.";
    }
});
