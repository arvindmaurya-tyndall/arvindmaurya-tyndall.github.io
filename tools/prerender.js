/* Bakes the records from docs/assets/js/content.js into docs/index.html, so search engines and
   readers without JavaScript see the full page. app.js clears and re-renders the same containers.
   Usage (from the repo root):  cd tools && npm install && npx playwright install chromium && node prerender.js
   Edit tools/index.template.html for markup changes, then run this script. */
const fs = require("fs"), path = require("path"), http = require("http");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, ".."), DOCS = path.join(ROOT, "docs");
const TEMPLATE = fs.readFileSync(path.join(__dirname, "index.template.html"), "utf8");
const IDS = ["stats", "dasSteps", "dasApps", "areas", "journals", "proceedings", "patentList", "presentationList",
  "nJ", "nC", "nP", "nT", "collabs", "positions", "education", "awards", "service", "links"];
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".jpg": "image/jpeg",
  ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".xml": "application/xml", ".txt": "text/plain" };

(async () => {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
    // Leave the previous static copy intact until the new render succeeds.
    if (p === "/index.html") { res.writeHead(200, { "Content-Type": TYPES[".html"] }); return res.end(TEMPLATE); }
    const f = path.join(DOCS, path.normalize(p));
    if (!f.startsWith(DOCS) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res);
  }).listen(0);
  const port = server.address().port;
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  // Only publish preview URLs that exist. A new image needs no extra build step.
  const thumbs = path.join(DOCS, "figures", "thumbs");
  await page.addInitScript(files => { window.PRERENDER = true; window.PREVIEWS = files; },
    fs.existsSync(thumbs) ? fs.readdirSync(thumbs).map(f => "figures/thumbs/" + f) : []);
  await page.goto(`http://localhost:${port}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const snap = await page.evaluate(async (ids) => {
    await Promise.all(Array.from(document.querySelectorAll(".fig img"), async img => {
      img.loading = "eager";
      try {
        await img.decode();
        img.width = img.naturalWidth;
        img.height = img.naturalHeight;
      } catch { /* An image may not have been uploaded yet. */ }
      img.loading = "lazy";
    }));
    document.querySelectorAll("#areas canvas, #areas .ctl").forEach(n => n.remove());
    document.querySelectorAll("#areas .demo").forEach(n => n.classList.add("pending"));
    document.querySelectorAll("[style]").forEach(n => n.removeAttribute("style"));
    document.querySelectorAll(".reveal").forEach(n => n.classList.remove("reveal", "in"));
    const html = {}; ids.forEach(id => { const n = document.getElementById(id); if (n) html[id] = n.innerHTML; });
    const binds = {}; document.querySelectorAll("[data-bind]").forEach(n => { binds[n.getAttribute("data-bind")] = n.textContent; });
    const av = document.getElementById("avatar"), sb = document.getElementById("scholarBtn");
    return { html, binds, title: document.title, avatar: av && av.outerHTML, scholar: sb && sb.getAttribute("href") };
  }, IDS);
  await browser.close(); server.close();
  if (errors.length) { console.error(errors); process.exit(1); }

  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let out = TEMPLATE;
  for (const id of IDS) {
    if (snap.html[id] == null) continue;
    const re = new RegExp(`(<(\\w+)[^>]*\\bid="${id}"[^>]*>)(</\\2>)`);
    if (!re.test(out)) throw new Error("empty container not found in template: " + id);
    out = out.replace(re, (m, open, tag, close) => open + snap.html[id] + close);
  }
  for (const [k, v] of Object.entries(snap.binds)) {
    const re = new RegExp(`(<(\\w+)[^>]*data-bind="${k.replace(/\./g, "\\.")}"[^>]*>)[^<]*(</\\2>)`, "g");
    out = out.replace(re, (m, open, tag, close) => open + esc(v) + close);
  }
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${esc(snap.title)}</title>`);
  if (snap.avatar) out = out.replace(/<img class="avatar" id="avatar"[^>]*>/, () => snap.avatar);
  if (snap.scholar) out = out.replace(/(<a class="btn" id="scholarBtn" href=")[^"]*"/, `$1${snap.scholar}"`);
  fs.writeFileSync(path.join(DOCS, "index.html"), out);
  console.log("prerendered docs/index.html:", Object.keys(snap.html).length, "containers,", (out.length / 1024).toFixed(0), "kB");
})().catch(e => { console.error(e); process.exit(1); });
