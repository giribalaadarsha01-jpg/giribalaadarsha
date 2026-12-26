// ক্লায়েন্টকে পাঠানোর ফোল্ডার বানায় (dist/ থেকে, অ্যাডমিন প্যানেল বাদে):  node tools/make-package.mjs <ফোল্ডার>
import { cp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const dist = fileURLToPath(new URL("../dist/", import.meta.url)), out = process.argv[2];
if (!out) throw new Error("কোন ফোল্ডারে? যেমন: node tools/make-package.mjs D:/Giribala-School-Website");
await rm(out, { recursive: true, force: true });
await cp(dist, out, { recursive: true });
for (const f of ["admin", "_headers", "404.html", "robots.txt", "sitemap.xml"]) await rm(join(out, f), { recursive: true, force: true });
// file:// থেকে খুললে crossorigin ফন্ট preload কাজ করে না
for (const f of (await readdir(out)).filter((f) => f.endsWith(".html"))) {
  const p = join(out, f);
  await writeFile(p, (await readFile(p, "utf8")).replace(/\s*<link rel="preload"[^>]*>/, ""));
}
console.log("OK: " + out);
