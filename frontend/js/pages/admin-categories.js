
const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name");
const categoryIdInput = document.getElementById("category-id");
const categoryTableBody = document.getElementById("category-table-body");
const categoryCount = document.getElementById("category-count");
const categoryEmptyState = document.getElementById("category-empty-state");

const addCategoryBtn = document.getElementById("add-category-btn");
const cancelCategoryBtn = document.getElementById("cancel-category-btn");

let categories = [];

function loadCategories() {
    const savedCategories = localStorage.getItem("monoCategories");

    if (savedCategories) {
        try {
            categories = JSON.parse(savedCategories);

            if (!Array.isArray(categories)) {
                categories = [];
            }
        } catch (error) {
            console.error("Unable to load categories:", error);
            categories = [];
        }
    } else {
        const existingCategories = products.map(product => product.category);

        categories = [...new Set(existingCategories)]
            .filter(category => category && category.trim() !== "")
            .map((name, index) => ({
                id: Date.now() + index,
                name: name.trim()
            }));

        saveCategories();
    }
}

function saveCategories() {
    localStorage.setItem("monoCategories", JSON.stringify(categories));
}

function escapeCategoryHTML(value) {
    return String(value).replace(/[&<>"']/g, character => {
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

function renderCategories() {
    categoryTableBody.innerHTML = "";

    categoryCount.textContent = categories.length;

    categoryEmptyState.classList.toggle(
        "hidden",
        categories.length !== 0
    );

    categories.forEach((category, index) => {
        const productCount = products.filter(
            product => product.category === category.name
        ).length;

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${index + 1}</td>
            <td>${escapeCategoryHTML(category.name)}</td>
            <td>${productCount}</td>
            <td>
                <div class="category-actions">
                    <button
                        class="category-edit"
                        data-action="edit"
                        data-id="${category.id}"
                    >
                        Edit
                    </button>

                    <button
                        class="category-delete"
                        data-action="delete"
                        data-id="${category.id}"
                    >
                        Delete
                    </button>
                </div>
            </td>
        `;

        categoryTableBody.appendChild(row);
    });
}

function openCategoryForm(category = null) {
    categoryForm.classList.remove("hidden");

    if (category) {
        categoryIdInput.value = category.id;
        categoryNameInput.value = category.name;
    } else {
        categoryForm.reset();
        categoryIdInput.value = "";
    }

    categoryNameInput.focus();
}

function closeCategoryForm() {
    categoryForm.reset();
    categoryIdInput.value = "";
    categoryForm.classList.add("hidden");
}

function saveCategory(event) {
    event.preventDefault();

    const name = categoryNameInput.value.trim();
    const categoryId = categoryIdInput.value;

    if (!name) {
        alert("Please enter a category name.");
        return;
    }

    const duplicate = categories.some(category =>
        category.name.toLowerCase() === name.toLowerCase() &&
        String(category.id) !== categoryId
    );

    if (duplicate) {
        alert("This category already exists.");
        return;
    }

    if (categoryId) {
        const category = categories.find(
            item => String(item.id) === categoryId
        );

        if (!category) return;

        const oldName = category.name;

        category.name = name;

        products.forEach(product => {
            if (product.category === oldName) {
                product.category = name;
            }
        });

        saveProducts(products);
    } else {
        categories.push({
            id: Date.now(),
            name: name
        });
    }

    saveCategories();
    renderCategories();
    closeCategoryForm();
}

function handleCategoryActions(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const categoryId = button.dataset.id;

    const category = categories.find(
        item => String(item.id) === categoryId
    );

    if (!category) return;

    if (button.dataset.action === "edit") {
        openCategoryForm(category);
    }

    if (button.dataset.action === "delete") {
        const isUsed = products.some(
            product => product.category === category.name
        );

        if (isUsed) {
            alert(
                "This category is currently used by products. " +
                "Move those products to another category before deleting it."
            );
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete "${category.name}"?`
        );

        if (!confirmed) return;

        categories = categories.filter(
            item => String(item.id) !== categoryId
        );

        saveCategories();
        renderCategories();
    }
}

addCategoryBtn.addEventListener("click", () => {
    openCategoryForm();
});

cancelCategoryBtn.addEventListener("click", closeCategoryForm);

categoryForm.addEventListener("submit", saveCategory);

categoryTableBody.addEventListener("click", handleCategoryActions);

loadCategories();
renderCategories();
