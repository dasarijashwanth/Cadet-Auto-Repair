// Production build: node scripts/build.mjs → dist/
import crypto from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "dist");

let esbuild = null;
try { esbuild = await import("esbuild"); } catch { /* unminified fallback */ }

const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);
async function minify(code, loader) {
  if (!esbuild) return code;
  return (await esbuild.transform(code, { loader, minify: true, legalComments: "none", target: "es2020" })).code;
}
function take(html, tag) {
  const re = tag === "script"
    ? /<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/i
    : new RegExp(`<${tag}(?![^>]*\\bsrc=)[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = html.match(re);
  if (!m) throw new Error(`build: no inline <${tag}> found in index.html`);
  return { whole: m[0], body: m[1] };
}

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, "assets"), { recursive: true });
await mkdir(path.join(out, "data"), { recursive: true });

let html = await readFile(path.join(root, "index.html"), "utf8");
const style = take(html, "style");
const script = take(html, "script");
const css = await minify(style.body, "css");
const rawJs = script.body.replace(/(["'])\.\/data\//g, "$1/data/");
const js = await minify(rawJs, "js");
const est = await minify(await readFile(path.join(root, "estimator.js"), "utf8"), "js");
const svc = await minify(await readFile(path.join(root, "data/services.js"), "utf8"), "js");

const files = {
  css: `assets/app.${hash(css)}.css`,
  js: `assets/app.${hash(js)}.js`,
  est: `assets/est.${hash(est)}.js`,
};
await writeFile(path.join(out, files.css), css);
await writeFile(path.join(out, files.js), js);
await writeFile(path.join(out, files.est), est);
await writeFile(path.join(out, "data/services.js"), svc);
try { await cp(path.join(root, "images"), path.join(out, "images"), { recursive: true }); } catch { /* no images dir */ }

html = html
  .replace(style.whole, () => `<link rel="stylesheet" href="/${files.css}">`)
  .replace(script.whole, () => `<script type="module" src="/${files.js}"></script>`)
  .replace(/<script src="estimator\.js"><\/script>/, () => `<script src="/${files.est}"></script>`);
await writeFile(path.join(out, "index.html"), html);
console.log(`built dist/: html ${(html.length / 1024).toFixed(1)} KB, css ${(css.length / 1024).toFixed(1)} KB, app js ${(js.length / 1024).toFixed(1)} KB, estimator ${(est.length / 1024).toFixed(1)} KB`);
