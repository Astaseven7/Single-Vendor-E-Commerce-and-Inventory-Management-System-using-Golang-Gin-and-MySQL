const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const config = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const { origin, id, name, total } = config;
const endpoint = origin + "/api/produk";
const detail = endpoint + "/" + id;

async function run() {
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    const admin = await browser.newContext();
    const customer = await browser.newContext();
    const page = await admin.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());
    const rows = page.locator("#admin-product-list tr");
    const search = page.locator("#product-search");
    const submit = page.locator('#product-form button[type="submit"]');
    const testRow = rows.filter({ hasText: name });
    const list = response => response.url().startsWith(endpoint + "?");
    let created = false;
    let posts = 0;
    page.on("response", response => {
        if (response.url() === endpoint && response.request().method() === "POST") {
            posts++;
            if (response.status() === 201) created = true;
        }
    });

    async function login(context, role) {
        const result = await context.request.post(origin + "/api/login", { data: config[role] });
        assert.equal(result.status(), 200, "login failed for local " + role + " test user");
        assert.equal((await result.json()).user.role, role);
    }
    async function find(value) {
        const done = page.waitForResponse(r => list(r) && new URL(r.url()).searchParams.get("search") === value);
        await search.fill(value);
        await done;
        await page.waitForSelector("#product-status", {state: "hidden"});
    }
    async function editField(field, value) {
        await page.fill("#product-" + field, String(value));
    }

    try {
        await login(admin, "admin");
        await login(customer, "pelanggan");
        const body = { id_produk: id, nama_produk: name + " <A>", kategori: name, harga: 1234.56, stok: 7 };
        for (const method of ["POST", "PUT", "DELETE"]) {
            const response = await customer.request.fetch(method === "POST" ? endpoint : detail, {
                method, data: method === "DELETE" ? undefined : body
            });
            assert.equal(response.status(), 403);
        }
        console.log("customer writes rejected: 403 x 3");
        await page.addInitScript(() => {
            if (!localStorage.monoProducts) localStorage.monoProducts = '[{"id":1,"name":"STALE_TEST"}]';
        });
        await page.goto(origin + "/admin/products.html");
        await rows.first().waitFor();
        assert.equal(await rows.count(), Math.min(total, 20));
        assert.equal(await page.textContent("#product-count"), String(total));
        assert.ok(!(await page.textContent("#admin-product-list")).includes("STALE_TEST"));
        const first = await rows.first().locator("small").textContent();
        if (total > 20) {
            await page.click("#product-next");
            await page.waitForSelector("#product-prev:enabled");
            assert.notEqual(first, await rows.first().locator("small").textContent());
            assert.equal(await rows.count(), Math.min(total - 20, 20));
        }
        await find(name);
        await page.waitForSelector("#product-empty");
        await page.route("**/api/produk?*", route => route.fulfill({status:503,json:{message:"Test outage"}}), {times:1});
        await search.fill(name + "retry");
        await page.waitForSelector("#product-retry");
        await page.click("#product-retry");
        await page.waitForSelector("#product-empty");
        await find(name);
        console.log("table, old storage, pagination, empty result, error and retry OK");

        await page.click("#add-product-btn");
        await editField("id", id);
        await editField("name", body.nama_produk);
        await editField("category", name);
        await editField("price", body.harga);
        await editField("stock", body.stok);
        await page.evaluate(() => {
            const form = document.getElementById("product-form");
            form.requestSubmit();
            form.requestSubmit();
        });
        await testRow.waitFor();
        assert.equal(posts, 1);
        assert.equal(await testRow.locator("strong").textContent(), body.nama_produk);
        await page.reload();
        await find(name);
        await testRow.waitFor();
        await page.selectOption("#product-filter", name);
        await search.fill("");
        await testRow.waitFor();
        assert.equal(await rows.count(), 1);
        assert.equal(await page.textContent("#product-page"), "Page 1 of 1");

        await page.click("#add-product-btn");
        await editField("id", id);
        await editField("name", "Duplicate");
        await editField("price", 1);
        await editField("stock", 0);
        const duplicate = page.waitForResponse(r => r.url() === endpoint && r.status() === 409);
        await submit.click();
        await duplicate;
        await page.waitForSelector("#product-form-error:not([hidden])");
        assert.equal(await page.inputValue("#product-name"), "Duplicate");
        await page.click("#cancel-form-btn");
        console.log("insert, reload, category, escaping, duplicate submit and 409 OK");

        await testRow.locator(".edit-product").click();
        assert.equal(await page.inputValue("#product-id"), String(id));
        assert.equal(await page.locator("#product-id").isEditable(), false);
        await editField("name", name + " edited");
        await editField("price", 5678.9);
        await editField("stock", 0);
        await submit.click();
        await page.waitForSelector("#product-form-panel", {state:"hidden"});
        await page.reload();
        await find(name);
        assert.equal(await testRow.locator("strong").textContent(), name + " edited");
        assert.equal(await testRow.locator("td").nth(3).textContent(), "0");
        const store = await customer.newPage();
        await store.goto(origin + "/customer/products.html");
        await store.fill("#product-search", name);
        await store.getByText(name + " edited", {exact:true}).waitFor({timeout:10000});
        const item = await customer.request.get(detail);
        assert.equal((await item.json()).data.harga, 5678.9);
        console.log("update, reload and customer catalog OK");

        // When the existing catalog fills all pages, the high test ID adds one page.
        if (total > 0 && total % 20 === 0) {
            await page.reload();
            await rows.first().waitFor();
            await page.click("#product-last");
            await testRow.waitFor();
            assert.equal(await rows.count(), 1);
            await testRow.locator(".delete-product").click();
            await rows.first().waitFor();
            await page.waitForFunction(n => document.querySelector("#product-page").textContent ===
                "Page " + n + " of " + n, total / 20);
            assert.equal(await rows.count(), 20);
            console.log("last-page deletion returned to page", total / 20);
        } else {
            await testRow.locator(".delete-product").click();
            await page.waitForSelector("#product-empty");
        }
        await page.reload();
        await find(name);
        await page.waitForSelector("#product-empty");
        assert.equal((await admin.request.get(detail)).status(), 404);
        created = false;
        assert.equal(await page.evaluate(() => localStorage.monoProducts), '[{"id":1,"name":"STALE_TEST"}]');
        assert.deepEqual(errors, []);
        console.log("delete, reload, detail 404 and original localStorage OK");
    } finally {
        if (created) {
            const res = await admin.request.get(detail);
            if (res.ok() && (await res.json()).data.nama_produk.startsWith(name + " ")) {
                await admin.request.delete(detail);
            }
        }
        await browser.close();
    }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
