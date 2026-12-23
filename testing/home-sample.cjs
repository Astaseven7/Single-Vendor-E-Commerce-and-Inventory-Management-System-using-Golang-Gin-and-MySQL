const {chromium} = require("playwright");
const {execFileSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
process.chdir(path.join(__dirname, ".."));
const ref = process.argv[2] || "HEAD";
function assets(before) {
    const files = new Map();
    const read = file => before
        ? execFileSync("git", ["show", ref + ":frontend/" + file])
        : Buffer.from(fs.readFileSync("frontend/" + file, "utf8").replaceAll("\r\n","\n"));
    const html = read("index.html");
    for (const [,file] of html.toString().matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)) files.set("/"+file, read(file));
    console.log(before ? "before" : "after", [...files.values()].reduce((n,b)=>n+b.length,0), "JS+CSS bytes");
    files.set("/index.html",html);
    return files;
}
async function run() {
    const sets = [assets(true), assets(false)];
    const browser = await chromium.launch({channel:"chrome"});
    try {
        const samples = [[],[]];
        for (let i=0;i<12;i++) {
            const k=i%2;
            const page = await browser.newPage({viewport:{width:1366,height:850}});
            let requests=0;
            await page.route("**/*", route => {
                requests++;
                const u=new URL(route.request().url());
                const file=sets[k].get(u.pathname);
                if (file) return route.fulfill({body:file, contentType: u.pathname.endsWith(".css") ? "text/css" : u.pathname.endsWith(".js") ? "application/javascript" : "text/html"});
                if (u.pathname.startsWith("/api/")) return route.fulfill({status:401, json:{},headers:{"Access-Control-Allow-Origin":"http://127.0.0.1:5500","Access-Control-Allow-Credentials":"true"}});
                return route.fulfill({status:204});
            });
            await page.goto("http://127.0.0.1:5500/index.html");
            await page.waitForLoadState("networkidle");
            const ms = await page.evaluate(()=>performance.getEntriesByType("navigation")[0].loadEventEnd);
            if (i>=2) samples[k].push({requests,ms});
            await page.close();
        }
        console.log(samples.map(set=>set.sort((a,b)=>a.ms-b.ms)[2]));
    } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
