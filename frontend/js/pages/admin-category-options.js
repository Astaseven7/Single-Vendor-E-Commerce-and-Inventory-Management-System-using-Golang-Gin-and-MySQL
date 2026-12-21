
(function () {

    const STORAGE_KEY = "monoCategories";
    const select = document.getElementById("product-category");

    function loadProductCategoryOptions(selectedCategory = "") {

        if (!select) return;

        let categories = [];

        try {
            categories = JSON.parse(
                localStorage.getItem(STORAGE_KEY) || "[]"
            );

            if (!Array.isArray(categories)) {
                categories = [];
            }

        } catch (error) {
            console.error("Category loading error:", error);
        }

        select.innerHTML = "";

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Select a category";
        select.appendChild(placeholder);

        categories.forEach(category => {

            if (!category || !category.name) return;

            const option = document.createElement("option");
            option.value = category.name;
            option.textContent = category.name;

            select.appendChild(option);
        });

        select.value = selectedCategory;
    }

    window.loadProductCategoryOptions = loadProductCategoryOptions;

    loadProductCategoryOptions();

})();
