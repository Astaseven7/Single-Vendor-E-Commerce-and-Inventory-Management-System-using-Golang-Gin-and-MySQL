const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "../frontend");
const origin = "https://shop.test";
const product = { id_produk: 7, nama_produk: "Test <shoe>", harga: 45000, stok: 5, kategori: "Shoes" };

async function run() {
    const browser = await chromium.launch({ channel: "chrome", headless: true });
    try {
        const page = await browser.newPage();
        page.setDefaultTimeout(15000);
        const failures = [];
        const calls = [];
        let denied = false;
        page.on("pageerror", error => failures.push(error.message));
        page.on("console", msg => { if (msg.type() === "error" && !(denied && msg.text().includes("401"))) failures.push(msg.text()); });
        page.on("dialog", dialog => dialog.accept());
        await page.route("**/*", route => {
            const url = new URL(route.request().url());
            if (url.origin !== origin) return route.fulfill({ status: 204 });
            const endpoint = url.pathname;
            if (endpoint.startsWith("/api/")) {
                calls.push(endpoint);
                if (denied) return route.fulfill({status: 401, json: {} });
                // Render-only fixtures. Live API verification runs separately in final_audit/v2/browser.cjs.
                const role = page.url().includes("/superadmin/") ? "super_admin" :
                    page.url().includes("/admin/") ? "admin" : "pelanggan";
                const payload = {
                    "/api/suppliers": {data:[]}, "/api/categories": {data:[]},
                    "/api/users": {data:[]}, "/api/admins": {data:[]},
                    "/api/audit": {data:[]}, "/api/roles": {data:[]},
                    "/api/settings": {}, "/api/penjualan": {data:[]}, "/api/pelanggan": {data:[]},
                    "/api/laporan": {ringkasan:{}, laporan_bulanan:[],produk_terlaris:[]},
                    "/api/profile": { id_pelanggan: 1, name: "QA", email: "qa@example.invalid", phone: "123", address: "Test", city: "Test", postal: "12345" },
                    "/api/orders": {data: [], total_pages: 0},
                    "/api/checkout": {sale_ids: [42]},
                    "/api/me": {role, username: "QA"},
                    "/api/login": { user: { role: "pelanggan" } },
                    "/api/register": {}, "/api/logout": {},
                    "/api/admin/check": {}, "/api/super-admin/check": {},
                    "/api/produk": { data: [product], categories: ["Shoes"], page: 1, total_pages: 1, total: 1 },
                    "/api/produk/7": { data: product },
                    "/api/dashboard": { data: { total_produk: 1, total_orders: 0, diproses: 0, total_revenue: 0 } }
                };
                if (!(endpoint in payload)) failures.push(endpoint);
                return route.fulfill({ status: endpoint === "/api/checkout" ? 201 : 200, json: payload[endpoint] || {} });
            }
            const file = path.resolve(root, "." + endpoint);
            if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
                failures.push(endpoint);
                return route.fulfill({ status: 404 });
            }
            return route.fulfill({ path: file });
        });
        const visit = file => page.goto(origin + "/" + file, { waitUntil: "load" });
        const pages = fs.readdirSync(root, {recursive: true}).filter(x => x.endsWith(".html"));
        for (const width of [360, 768, 1366]) {
            await page.setViewportSize({width, height: 850});
            for (let file of pages) {
                file = file.replaceAll("\\", "/");
                if (file.endsWith("product-detail.html")) file += "?id=7";
                await visit(file);
                await page.waitForFunction(() => !document.body.hidden);
                await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
                const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
                if (overflow > 1) failures.push([file, width, overflow]);
            }
        }
        await visit("customer/register.html");
        for (const [id, value] of Object.entries({name:"Test", username:"test_user", email:"test@example.invalid", password:"test-only", "confirm-password":"test-only"})) {
            await page.fill("#register-" + id, value);
        }
        await page.click("#customer-register-button");
        await page.waitForURL("**/login.html?registered=1");
        await page.fill("#customer-email","test_user");
        await page.fill("#customer-password","test-only");
        await page.click("#customer-login-button");
        await page.waitForURL("**/index.html");
        await page.click(".product-link");
        await page.click("#add-to-cart");
        await visit("customer/cart.html");
        await page.waitForSelector(".cart-item");
        await page.click(".cart-remove");
        await page.waitForSelector("#cart-empty");
        await visit("customer/product-detail.html?id=7");
        await page.click("#add-to-cart");
        await visit("customer/checkout.html");
        await page.locator('input[name="payment"]').first().check();
        await page.click(".place-order-btn");
        await page.waitForSelector("#order-success");
        assert.equal(await page.textContent("#success-order-id"), "42");
        assert.equal(calls.filter(x => x === "/api/checkout").length, 1);
        await visit("admin/dashboard.html");
        await page.click("[data-logout]");
        await page.waitForURL("**/admin/login.html");
        assert.equal(calls.filter(x => x === "/api/register").length, 1);
        assert.ok(calls.includes("/api/logout"));
        denied = true;
        await visit("superadmin/dashboard.html");
        await page.waitForURL("**/superadmin/login.html");
        console.log(pages.length, "pages x 3 widths", JSON.stringify(failures));
        assert.equal(failures.length, 0);
    } finally {
        await browser.close();
    }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
