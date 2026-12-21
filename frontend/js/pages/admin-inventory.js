
const inventoryTableBody = document.getElementById("inventory-table-body");
const inventorySearch = document.getElementById("inventory-search");
const stockFilter = document.getElementById("stock-filter");

const stockFormPanel = document.getElementById("stock-form-panel");
const stockForm = document.getElementById("stock-form");
const stockProductSelect = document.getElementById("stock-product");

const stockHistoryBody = document.getElementById("stock-history-body");
const inventoryEmptyState = document.getElementById("inventory-empty-state");
const historyEmptyState = document.getElementById("history-empty-state");

const stockHistoryKey = "monoStockHistory";

let stockHistory = [];

// LOAD STOCK HISTORY

function loadStockHistory() {
    try {
        const savedHistory = localStorage.getItem(stockHistoryKey);
        stockHistory = savedHistory ? JSON.parse(savedHistory) : [];

        if (!Array.isArray(stockHistory)) {
            stockHistory = [];
        }
    } catch (error) {
        console.error("Unable to load stock history:", error);
        stockHistory = [];
    }
}

function saveStockHistory() {
    localStorage.setItem(stockHistoryKey, JSON.stringify(stockHistory));
}

// PRODUCT SKU

function getProductSKU(product) {
    return product.sku || `MONO-${String(product.id).padStart(3, "0")}`;
}

// STOCK STATUS

function getStockStatus(stock) {
    if (stock <= 0) {
        return {
            label: "Out of Stock",
            className: "out-stock"
        };
    }

    if (stock <= 5) {
        return {
            label: "Low Stock",
            className: "low-stock"
        };
    }

    return {
        label: "In Stock",
        className: "in-stock"
    };
}

// HTML ESCAPE

function escapeInventoryHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];
    });
}

// INVENTORY STATISTICS

function renderInventoryStats() {
    const total = products.length;

    const inStock = products.filter(
        product => product.stock > 5
    ).length;

    const lowStock = products.filter(
        product => product.stock > 0 && product.stock <= 5
    ).length;

    const outOfStock = products.filter(
        product => product.stock <= 0
    ).length;

    document.getElementById("total-products").textContent = total;
    document.getElementById("in-stock-count").textContent = inStock;
    document.getElementById("low-stock-count").textContent = lowStock;
    document.getElementById("out-stock-count").textContent = outOfStock;
}

// INVENTORY TABLE

function renderInventory() {
    const keyword = inventorySearch.value.toLowerCase();
    const filter = stockFilter.value;

    const filteredProducts = products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(keyword) ||
            product.category.toLowerCase().includes(keyword) ||
            getProductSKU(product).toLowerCase().includes(keyword);

        let matchesFilter = true;

        if (filter === "in") {
            matchesFilter = product.stock > 5;
        } else if (filter === "low") {
            matchesFilter = product.stock > 0 && product.stock <= 5;
        } else if (filter === "out") {
            matchesFilter = product.stock <= 0;
        }

        return matchesSearch && matchesFilter;
    });

    inventoryTableBody.innerHTML = "";

    inventoryEmptyState.classList.toggle(
        "hidden",
        filteredProducts.length !== 0
    );

    filteredProducts.forEach(product => {
        const status = getStockStatus(product.stock);

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>
                <strong>${escapeInventoryHTML(product.name)}</strong>
                <small class="inventory-product-sku">
                    ${escapeInventoryHTML(getProductSKU(product))}
                </small>
            </td>
            <td>${escapeInventoryHTML(product.category)}</td>
            <td>${product.stock}</td>
            <td>
                <span class="stock-status ${status.className}">
                    ${status.label}
                </span>
            </td>
        `;

        inventoryTableBody.appendChild(row);
    });
}

// PRODUCT SELECT

function populateStockProducts() {
    const currentValue = stockProductSelect.value;

    stockProductSelect.innerHTML = `
        <option value="">Select product</option>
    `;

    products.forEach(product => {
        const option = document.createElement("option");

        option.value = product.id;

        option.textContent =
            `${getProductSKU(product)} | ${product.name} | ${product.category}`;

        stockProductSelect.appendChild(option);
    });

    stockProductSelect.value = currentValue;
}

// STOCK HISTORY

function renderStockHistory() {
    stockHistoryBody.innerHTML = "";

    historyEmptyState.classList.toggle(
        "hidden",
        stockHistory.length !== 0
    );

    const recentHistory = [...stockHistory].reverse();

    recentHistory.forEach(transaction => {
        const row = document.createElement("tr");

        const date = new Date(transaction.date).toLocaleString();
        const isStockIn = transaction.type === "in";

        row.innerHTML = `
            <td>${escapeInventoryHTML(date)}</td>
            <td>${escapeInventoryHTML(transaction.productName)}</td>
            <td>
                <span class="${isStockIn ? "stock-type-in" : "stock-type-out"}">
                    ${isStockIn ? "Stock In" : "Stock Out"}
                </span>
            </td>
            <td>${isStockIn ? "+" : "-"}${transaction.quantity}</td>
            <td>${escapeInventoryHTML(transaction.note || "-")}</td>
        `;

        stockHistoryBody.appendChild(row);
    });
}

// REFRESH INVENTORY

function refreshInventory() {
    renderInventoryStats();
    renderInventory();
    populateStockProducts();
    renderStockHistory();
}

// OPEN AND CLOSE FORM

function openStockForm() {
    stockFormPanel.classList.remove("hidden");
    stockForm.reset();
}

function closeStockForm() {
    stockForm.reset();
    stockFormPanel.classList.add("hidden");
}

// HANDLE STOCK ADJUSTMENT

function handleStockAdjustment(event) {
    event.preventDefault();

    const productId = stockProductSelect.value;
    const type = document.getElementById("stock-type").value;

    const quantity = Number(
        document.getElementById("stock-quantity").value
    );

    const note = document.getElementById("stock-note").value.trim();

    const product = products.find(
        item => String(item.id) === productId
    );

    if (!product || !["in", "out"].includes(type)) {
        alert("Please select a valid product and transaction type.");
        return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
        alert("Quantity must be a positive whole number.");
        return;
    }

    if (type === "out" && quantity > product.stock) {
        alert("Not enough stock available.");
        return;
    }

    const confirmed = confirm(
        `${type === "in" ? "Add" : "Remove"} ${quantity} unit(s) ` +
        `${type === "in" ? "to" : "from"} ${product.name}?`
    );

    if (!confirmed) return;

    if (type === "in") {
        product.stock += quantity;
    } else {
        product.stock -= quantity;
    }

    saveProducts(products);

    stockHistory.push({
        id: Date.now(),
        productId: product.id,
        productName: product.name,
        type: type,
        quantity: quantity,
        note: note,
        date: new Date().toISOString()
    });

    saveStockHistory();

    refreshInventory();
    closeStockForm();

    alert("Stock adjustment saved successfully.");
}

// EVENT LISTENERS

document.getElementById("open-stock-form")
    .addEventListener("click", openStockForm);

document.getElementById("cancel-stock-form")
    .addEventListener("click", closeStockForm);

stockForm.addEventListener("submit", handleStockAdjustment);

inventorySearch.addEventListener("input", renderInventory);
stockFilter.addEventListener("change", renderInventory);

// INITIALIZE

loadProducts();
loadStockHistory();
refreshInventory();
