// Category URLs live in the card links' markup, independently of monoImage.
function initCategoryImages() {
    const fallback = new URL("assets/images/categories/fallback.webp", document.baseURI);
    document.querySelectorAll("#categories .category-card img").forEach(img => {
        const showFallback = () => { img.src = fallback.href; };
        if (img.complete && !img.naturalWidth) showFallback();
        else img.addEventListener("error", showFallback, { once: true });
    });
}

initCategoryImages();


document.addEventListener("DOMContentLoaded", async function () {
    const API = window.monoAPI;
    const productContainer = document.getElementById("featured-products");

    if (!productContainer) return;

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

    productContainer.textContent = "Loading products...";

    try {
        const response = await window.fetchCatalog(`${API}/produk?page=1&view=featured`);

        if (response.status === 401) {
            productContainer.textContent = "Please sign in to view products.";
            return;
        }

        if (!response.ok) throw new Error("Failed to load products");
        const { data: products } = await response.json();

        if (products.length === 0) {
            productContainer.textContent = "No products available.";
            return;
        }

        productContainer.innerHTML = products.map(product => `
            <article class="product-card">
                <div class="product-image">
                    ${monoImage(product.nama_produk)}
                </div>

                <div class="product-info">
                    <span class="product-category">${escapeHTML(product.kategori)}</span>

                    <h3>${escapeHTML(product.nama_produk)}</h3>

                    <p class="product-price">${formatPrice(product.harga)}</p>

                    <a href="customer/product-detail.html?id=${encodeURIComponent(product.id_produk)}"
                       class="product-link">
                        View Details
                    </a>
                </div>
            </article>
        `).join("");

    } catch (error) {
        console.error(error);
        productContainer.textContent = "Unable to load products from server.";
    }
});
