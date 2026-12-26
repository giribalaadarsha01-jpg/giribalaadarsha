// সাইট তৈরি করে:  node build.mjs
//   content/blog-index.json, content/site-data.js — যাতে এই ফোল্ডারের index.html ডাবল-ক্লিক করেও দেখা যায়
//   dist/ — ইন্টারনেটে প্রকাশের আসল সাইট: লেখা আগে থেকেই HTML-এর ভেতরে (Google-এর জন্য), প্রতিটি ব্লগের আলাদা পেজ,
//           sitemap.xml, robots.txt, আর মোবাইলের জন্য ছোট ছবি।
// হোস্টিং (Cloudflare Pages / Netlify) প্রতিবার বদলের পর এটা নিজে থেকেই চালায়।
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHTML } from "./tools/linkedom.mjs";

const root = dirname(fileURLToPath(import.meta.url));
const at = (...p) => join(root, ...p);
const dist = (...p) => join(root, "dist", ...p);
const readJson = async (f) => JSON.parse(await readFile(at("content", f), "utf8"));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/* ---------- 1. Content ---------- */
const posts = [];
for (const f of (await readdir(at("content/blog"))).filter((f) => f.endsWith(".json"))) {
  try {
    const p = await readJson("blog/" + f);
    if (!p.draft) posts.push({ slug: f.replace(/\.json$/, ""), ...p });
  } catch (e) {
    console.warn("Skipping " + f + ": " + e.message);
  }
}
posts.sort((a, b) => (b.pinned === true) - (a.pinned === true) || String(b.date || "").localeCompare(String(a.date || "")));
await writeFile(at("content/blog-index.json"), JSON.stringify({ posts }, null, 2) + "\n");

const data = { "blog-index": { posts } };
for (const n of ["texts-bn", "texts-en", "settings", "home", "teachers", "testimonials", "classes", "gallery"]) data[n] = await readJson(n + ".json");
const siteData = (d) => "/* স্বয়ংক্রিয়ভাবে তৈরি — হাতে বদলাবেন না। */\nwindow.SITE_DATA = " + JSON.stringify(d).replace(/</g, "\\u003c") + ";\n";
await writeFile(at("content/site-data.js"), siteData(data));

const S = data.settings, T = data["texts-bn"], E = data["texts-en"];

/* ---------- 2. dist/ with only the images the site uses ---------- */
await rm(dist(), { recursive: true, force: true });
await mkdir(dist("content"), { recursive: true });
for (const d of ["css", "js", "fonts", "admin"]) await cp(at(d), dist(d), { recursive: true });

const used = new Set();
(function walk(v) {
  if (typeof v === "string") for (const m of v.matchAll(/\/images\/[^)"\n]+?\.(?:svg|png|jpe?g|webp|gif|avif)/gi)) used.add(m[0]);
  else if (v && typeof v === "object") Object.values(v).forEach(walk);
})(data);
["/images/logo.svg", "/images/favicon.svg"].forEach((p) => used.add(p));

let sharp = null;
try { sharp = (await import("sharp")).default; } catch { console.warn("sharp নেই — মোবাইলের ছোট ছবি বানানো হল না (সাইট চলবে)। চাইলে: npm install"); }
const images = {};
await Promise.all([...used].map(async (src) => {
  let file = src;
  if (!existsSync(at(file))) { try { file = decodeURI(src); } catch {} }
  if (!existsSync(at(file))) { console.warn("ছবি পাওয়া যায়নি: " + src); return; }
  await mkdir(dirname(dist(file)), { recursive: true });
  await copyFile(at(file), dist(file));
  if (!sharp || !/^\.(jpe?g|png|webp)$/i.test(extname(file))) return;
  try {
    const buf = await readFile(at(file));
    const meta = await sharp(buf).metadata();
    const flip = meta.orientation >= 5; // phone photos stored sideways
    const [w, h] = flip ? [meta.height, meta.width] : [meta.width, meta.height];
    const key = createHash("sha1").update(buf).digest("hex").slice(0, 12);
    const set = [...new Set([360, 720, 1200, 1600].filter((x) => x < w).concat(Math.min(w, 1600)))];
    await mkdir(dist("images/_w"), { recursive: true });
    for (const x of set) await sharp(buf).rotate().resize(x).webp({ quality: 74 }).toFile(dist("images/_w", key + "-" + x + ".webp"));
    images[src] = { w, h, key, set };
  } catch (e) { console.warn("ছবি ছোট করা গেল না: " + src + " (" + e.message + ")"); }
}));
data.images = images;
await writeFile(dist("content/site-data.js"), siteData(data));

/* ---------- 3. Site address ---------- */
// settings.siteUrl (নিজের ডোমেইন) সবার আগে; না থাকলে হোস্টিং-এর দেওয়া ঠিকানা
const env = process.env;
const site = (S.siteUrl || "").trim().replace(/\/+$/, "").replace(/^(?!https?:\/\/)(?=.)/, "https://") ||
  (env.CF_PAGES_URL || "").replace(/^https:\/\/[^.]+\.([^.]+\.pages\.dev)$/, "https://$1") ||
  (env.NETLIFY && env.URL) || "";
if (!site) console.warn("সাইটের ঠিকানা জানা নেই: canonical ও sitemap বাদ গেল। অ্যাডমিন → সেটিংস → 'সাইটের ঠিকানা' পূরণ করুন।");
const abs = (p) => site + "/" + encodeURI(String(p).replace(/^\//, ""));

/* ---------- 4. Ready-made HTML ---------- */
const mainJs = await readFile(at("js/main.js"), "utf8");
async function prerender(file, { post, title, description, path, image, ld = [], noindex, type = "website" }) {
  const { document, window: w } = parseHTML(await readFile(at(file), "utf8"));
  const html = document.documentElement;
  html.setAttribute("data-built", "");
  if (post) document.body.setAttribute("data-post", post);
  const win = { SITE_DATA: data, PRERENDER: true };
  new Function("window", "document", "location", "localStorage", "Image", mainJs)(
    win, document, { search: "", hash: "", protocol: "https:" }, { getItem: () => null, setItem() {} }, w.Image);
  await new Promise((r) => setTimeout(r, 0));
  await new Promise((r) => setTimeout(r, 0));

  // ব্লগের নিজের পেজে লুকানো তালিকার দরকার নেই
  if (post) document.getElementById("post-list")?.remove();

  document.title = title;
  document.querySelectorAll('meta[name="description"]').forEach((m) => m.remove());
  const tags = [`<meta name="description" content="${esc(description)}">`];
  if (noindex) tags.push('<meta name="robots" content="noindex">');
  if (S.googleVerification && file === "index.html") {
    // পুরো <meta …> ট্যাগ বা শুধু কোড — দুটোই চলে
    const code = String(S.googleVerification).match(/content=["']([^"']+)["']/)?.[1] || String(S.googleVerification).trim();
    tags.push(`<meta name="google-site-verification" content="${esc(code)}">`);
  }
  tags.push(`<meta property="og:type" content="${type}">`, `<meta property="og:locale" content="bn_IN">`,
    `<meta property="og:site_name" content="${esc(T.foot.name)}">`, `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`, `<meta name="twitter:card" content="summary_large_image">`);
  if (site && !noindex) {
    tags.push(`<link rel="canonical" href="${esc(abs(path))}">`, `<meta property="og:url" content="${esc(abs(path))}">`);
    if (image) tags.push(`<meta property="og:image" content="${esc(abs(image))}">`);
  }
  for (const o of ld) tags.push(`<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`);
  document.head.insertAdjacentHTML("beforeend", "  " + tags.join("\n  ") + "\n");
  return "<!DOCTYPE html>\n" + html.outerHTML + "\n";
}

const share = S.shareImage || S.heroImage;
const school = {
  "@context": "https://schema.org", "@type": "ElementarySchool", ...(site && { "@id": site + "/#school", url: site + "/", logo: abs(S.logo || "/images/logo.svg"), image: abs(share) }),
  name: T.foot.name, alternateName: [...new Set([E.foot.name, T.brand.name, E.brand.name, "Giribala Adarsha Abaitanik Primary School", "গিরিবালা স্কুল রায়দিঘী"])].filter(Boolean),
  description: T.meta.description, foundingDate: "2001", telephone: (S.phones || []).map((p) => "+91" + p), ...(S.email && { email: S.email }),
  address: { "@type": "PostalAddress", streetAddress: "24 No. Lot, Raidighi", addressLocality: "Raidighi", addressRegion: "West Bengal", postalCode: "743383", addressCountry: "IN" },
  hasMap: S.mapLink || undefined, sameAs: [S.facebook].filter(Boolean), identifier: { "@type": "PropertyValue", propertyID: "UDISE", value: S.udise }
};
const website = { "@context": "https://schema.org", "@type": "WebSite", name: T.foot.name, alternateName: [T.brand.name, E.brand.name], ...(site && { url: site + "/" }), inLanguage: ["bn", "en"] };

const pages = [
  ["index.html", "index.html", { title: T.meta.title, description: T.meta.description, path: "", image: share, ld: [school, website] }],
  ["gallery.html", "gallery.html", { title: T.meta.galleryTitle, description: T.meta.galleryDescription, path: "gallery", image: share }],
  ["blog.html", "blog.html", { title: T.meta.blogTitle, description: T.meta.blogDescription, path: "blog", image: share }],
  ["404.html", "blog.html", { post: "404", title: T.blog.notFound + " | " + T.foot.name, description: T.blog.notFound, path: "404", noindex: true }]
];
for (const p of posts) {
  const path = "blog-" + encodeURIComponent(p.slug), image = p.cover || share;
  const desc = p.summary || String(p.body || "").replace(/!?\[([^\]]*)\]\([^)]*\)|[#*>]/g, "$1").replace(/\s+/g, " ").slice(0, 155);
  pages.push([path + ".html", "blog.html", {
    post: p.slug, title: p.title + " | " + T.foot.name, description: desc, path, image, type: "article",
    ld: [{ "@context": "https://schema.org", "@type": "BlogPosting", headline: p.title, description: desc, inLanguage: "bn", ...(p.date && { datePublished: String(p.date).slice(0, 10) }), ...(site && { url: abs(path), mainEntityOfPage: abs(path), image: abs(image) }), author: { "@type": "EducationalOrganization", name: T.foot.name }, publisher: { "@type": "EducationalOrganization", name: T.foot.name } }]
  }]);
}
for (const [out, src, opt] of pages) {
  let html = await prerender(src, opt);
  // 404 পেজ যেকোনো ঠিকানায় দেখা যায়, তাই তার লিঙ্ক সাইটের গোড়া থেকে
  if (out === "404.html") html = html.replace("<head>", '<head><base href="/">');
  await writeFile(dist(out), html);
}

/* ---------- 5. Google ও হোস্টিং-এর ফাইল ---------- */
if (site) await writeFile(dist("sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  pages.filter(([, , o]) => !o.noindex).map(([, , o]) => `  <url><loc>${esc(abs(o.path))}</loc></url>`).join("\n") + "\n</urlset>\n");
await writeFile(dist("robots.txt"), "User-agent: *\nAllow: /\n" + (site ? `\nSitemap: ${site}/sitemap.xml\n` : ""));
await writeFile(dist("_headers"), `/images/_w/*
  Cache-Control: public, max-age=31536000, immutable
/fonts/*
  Cache-Control: public, max-age=31536000, immutable
/images/*
  Cache-Control: public, max-age=86400
/admin/*
  X-Robots-Tag: noindex
  X-Frame-Options: DENY
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
`);

/* ---------- 6. অ্যাডমিন প্যানেলকে GitHub রিপোজিটরির নাম জানানো ---------- */
let yml = await readFile(dist("admin/config.yml"), "utf8");
if (yml.includes("YOUR-GITHUB-USERNAME/")) {
  const git = existsSync(at(".git/config")) ? readFileSync(at(".git/config"), "utf8") : "";
  const repo = ((env.REPOSITORY_URL || "") + "\n" + git).match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\s*$/m);
  if (repo) { yml = yml.replace(/YOUR-GITHUB-USERNAME\/[\w.-]+/, repo[1] + "/" + repo[2]); console.log("Admin repo: " + repo[1] + "/" + repo[2]); }
  else console.warn("admin/config.yml-এ GitHub রিপোজিটরির নাম বসানো নেই — অ্যাডমিন প্যানেলে লগইন হবে না।");
}
if (site) yml = yml.replace(/^site_url: .*$/m, "site_url: " + site).replace(/^display_url: .*$/m, "display_url: " + site);
await writeFile(dist("admin/config.yml"), yml);

console.log(`Built dist/: ${pages.length} pages, ${posts.length} posts, ${used.size} images` + (site ? " → " + site : ""));
