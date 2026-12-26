// অ্যাডমিন প্যানেলের ফর্ম (admin/config.yml) বানায়।  চালান: node tools/make-admin-config.mjs
// texts-bn.json-এ নতুন লেখা যোগ করলে আবার চালাতে হবে। (JSON লেখা হয় — JSON মানেই বৈধ YAML)
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const bn = JSON.parse(await readFile(new URL("content/texts-bn.json", root), "utf8"));
const out = new URL("admin/config.yml", root);
// আগে বসানো রিপোজিটরির নাম রেখে দাও
const repo = (existsSync(out) && (await readFile(out, "utf8")).match(/^\s+"?repo"?: "?([\w.-]+\/[\w.-]+)/m)?.[1]) || "giribalaadarsha01-jpg/giribalaadarsha";

const f = (name, label, widget = "string", more = {}) => ({ name, label, widget, required: false, ...more });
const bi = (name, label, widget = "string", more = {}) => ({ name, label, widget: "object", ...more, fields: [f("bn", "বাংলা", widget), f("en", "English", widget)] });
const list = (name, label, one, summary, fields, more = {}) => ({ name, label, label_singular: one, widget: "list", required: false, collapsed: true, summary, fields, ...more });
const icon = f("icon", "আইকন (ইমোজি)", "string", { hint: "কিবোর্ড থেকে যেকোনো একটা ইমোজি দিন" });
const show = f("show", "সাইটে দেখাবে", "boolean", { default: true });
const bg = f("bg", "নিজের পছন্দের ব্যাকগ্রাউন্ড রং (খালি = আগের মতো)", "color");
const file = (name, label, path, fields, ic) => ({ name, label, icon: ic, file: path, fields });

const SECTIONS = [["home", "প্রথম অংশ (বড় ছবি)"], ["about", "আমাদের কথা"], ["programs", "শ্রেণি"], ["facilities", "সুবিধা"], ["admission", "ভর্তি তথ্য"], ["teachers", "শিক্ষকমণ্ডলী"], ["gallery", "গ্যালারি"], ["blog", "ব্লগ"], ["testimonials", "মতামত"], ["contact", "যোগাযোগ ও ফর্ম"], ["location", "ম্যাপ"]];
const linkHint = "একই পেজের অংশ: #about, #programs, #facilities, #admission, #teachers, #gallery, #blog, #testimonials, #contact, #location · অন্য পেজ: gallery.html, blog.html · বাইরের সাইট: https://…";
const linkField = f("link", "লিঙ্ক", "string", { hint: linkHint });

const TEXT_LABELS = {
  meta: "🔎 Google ও ব্রাউজার ট্যাবের লেখা", brand: "স্কুলের নাম (উপরে)", lang: "ভাষা বোতাম", nav: "ভর্তির খোঁজ বোতাম",
  call: "ফোন বোতাম", wa: "WhatsApp বোতাম", fb: "Facebook পপ-আপ", hero: "প্রথম অংশ", about: "আমাদের কথা ও প্রধান শিক্ষকের বার্তা",
  prog: "শ্রেণি অংশ", why: "সুবিধা অংশ", adm: "ভর্তি অংশ", teach: "শিক্ষক অংশ", gal: "গ্যালারি অংশ", blog: "ব্লগ অংশ",
  test: "মতামত অংশ", con: "যোগাযোগ অংশ", form: "ভর্তির ফর্ম", foot: "ফুটার (একদম নিচে)"
};
const textFields = Object.entries(bn).map(([sec, keys]) => ({
  name: sec, label: TEXT_LABELS[sec] || sec, widget: "object", collapsed: true,
  fields: Object.entries(keys).map(([k, v]) => f(k, String(v).length > 45 ? String(v).slice(0, 45) + "…" : String(v) || k, String(v).length > 70 ? "text" : "string"))
}));

const config = {
  backend: { name: "github", repo, branch: "main", commit_messages: { create: "নতুন: {{slug}}", update: "আপডেট: {{slug}}", delete: "মুছে ফেলা: {{slug}}", uploadMedia: "ছবি আপলোড: {{path}}", deleteMedia: "ছবি মুছে ফেলা: {{path}}" } },
  site_url: "SITE", display_url: "SITE",
  app_title: "গিরিবালা আদর্শ — অ্যাডমিন",
  logo: { src: "/images/logo.svg", show_in_header: true },
  theme: { colors: { accent: "#7B3FC0" } },
  media_folder: "images/uploads",
  public_folder: "/images/uploads",
  // মোবাইলের বড় ছবি আপলোডের সময় নিজে থেকেই ছোট ও হালকা হয়ে যায়
  media_libraries: { all: { max_file_size: 20000000, slugify_filename: true, transformations: { raster_image: { format: "webp", quality: 82, width: 1600, height: 1600 } } } },
  slug: { encoding: "ascii", clean_accents: true },
  collections: [
    {
      name: "blog", label: "ব্লগ", label_singular: "ব্লগ পোস্ট", icon: "article", folder: "content/blog", format: "json", extension: "json", create: true, delete: true,
      description: "নতুন লেখা যোগ, বদল বা ডিলিট করুন।",
      slug: "{{year}}-{{month}}-{{day}}-{{hour}}{{minute}}{{second}}", identifier_field: "title", summary: "{{title}}", sortable_fields: ["date", "title"],
      fields: [
        f("title", "শিরোনাম", "string", { required: true }),
        f("date", "তারিখ (না জানা থাকলে খালি রাখুন)", "datetime", { format: "YYYY-MM-DD", date_format: "DD/MM/YYYY", time_format: false }),
        f("pinned", "সবার উপরে দেখাবে", "boolean", { default: false }),
        f("cover", "প্রধান ছবি", "image"),
        f("summary", "ছোট সারাংশ (তালিকায় ও Google-এ দেখাবে)", "text"),
        f("body", "পুরো লেখা", "markdown", { buttons: ["bold", "italic", "link", "heading-two", "heading-three", "bulleted-list", "numbered-list", "quote"], editor_components: ["image"] }),
        f("draft", "খসড়া (এখন প্রকাশ হবে না)", "boolean", { default: false })
      ]
    },
    {
      name: "pages", label: "সাইটের সব অংশ", icon: "web",
      files: [
        file("gallery", "ছবি ও ভিডিও", "content/gallery.json", [
          list("photos", "ছবি", "ছবি", "{{fields.caption.bn}}", [f("file", "ছবি", "image", { required: true }), bi("caption", "ছবির নিচের লেখা")]),
          list("videos", "ইউটিউব ভিডিও", "ভিডিও", "{{fields.title.bn}}", [f("url", "ইউটিউব লিঙ্ক", "string", { required: true }), bi("title", "ভিডিওর শিরোনাম")])
        ], "photo_library"),
        file("home", "হোম পেজ: সেকশন, মেনু ও তালিকা", "content/home.json", [
          {
            name: "sections", label: "সেকশন: টেনে উপর-নিচ করুন, লুকান, নতুন বানান", label_singular: "সেকশন", widget: "list", required: false, collapsed: true, typeKey: "type",
            types: [
              { name: "builtin", label: "তৈরি থাকা সেকশন", widget: "object", summary: "{{fields.id}}", fields: [f("id", "কোন সেকশন", "select", { required: true, options: SECTIONS.map(([value, label]) => ({ value, label })) }), show, bg] },
              { name: "custom", label: "✨ নিজের নতুন সেকশন", widget: "object", summary: "{{fields.title.bn}}", fields: [
                bi("kicker", "উপরের ছোট লেখা"), bi("title", "শিরোনাম"), bi("body", "লেখা", "markdown", { hint: "ছবি, তালিকা ও লিঙ্ক দেওয়া যাবে" }), f("image", "পাশের ছবি", "image"),
                bi("button", "বোতামের লেখা (না চাইলে খালি)"), f("link", "বোতামের লিঙ্ক", "string", { hint: linkHint }),
                f("style", "চেহারা", "select", { default: "light", options: [{ value: "light", label: "সাদা" }, { value: "tint", label: "হালকা রঙিন" }, { value: "dark", label: "গাঢ়" }] }), bg,
                f("anchor", "মেনুতে লিঙ্ক দেওয়ার নাম (ইংরেজি, যেমন: notice)", "string", { hint: "মেনুতে #notice লিখলে এখানে আসবে" }), show] }
            ]
          },
          list("menu", "উপরের মেনু", "মেনু", "{{fields.label.bn}}", [bi("label", "লেখা"), linkField, show]),
          list("footerLinks", "নিচের দ্রুত লিঙ্ক", "লিঙ্ক", "{{fields.label.bn}}", [bi("label", "লেখা"), linkField]),
          list("badges", "প্রথম অংশ: উপরের ব্যাজ", "ব্যাজ", "{{fields.text.bn}}", [icon, bi("text", "লেখা")]),
          list("heroChips", "প্রথম অংশ: নিচের ছোট তথ্য", "তথ্য", "{{fields.strong.bn}} {{fields.text.bn}}", [icon, bi("strong", "মোটা লেখা"), bi("text", "লেখা")]),
          list("stats", "আমাদের কথা: সংখ্যা/তথ্যের ঘর", "ঘর", "{{fields.value.bn}} {{fields.label.bn}}", [bi("value", "বড় লেখা"), bi("label", "ছোট লেখা")]),
          list("awards", "পুরস্কার", "পুরস্কার", "{{fields.title.bn}}", [icon, bi("title", "পুরস্কারের নাম"), bi("text", "সাল ও বিবরণ")]),
          list("values", "আমাদের বৈশিষ্ট্য (৩টি কার্ড)", "কার্ড", "{{fields.title.bn}}", [icon, bi("title", "শিরোনাম"), bi("text", "লেখা", "text")]),
          list("facilities", "সুবিধা (মিড-ডে মিল, কম্পিউটার…)", "সুবিধা", "{{fields.title.bn}}", [icon, f("color", "আইকনের পিছনের রং", "color"), bi("title", "নাম"), bi("text", "বিবরণ", "text")]),
          list("documents", "ভর্তির কাগজপত্র", "কাগজ", "{{fields.text.bn}}", [bi("text", "কাগজের নাম")]),
          list("hours", "বিদ্যালয়ের সময়", "সময়", "{{fields.day.bn}}", [bi("day", "দিন"), bi("time", "সময়")])
        ], "home"),
        file("teachers", "শিক্ষক-শিক্ষিকা", "content/teachers.json", [
          list("teachers", "শিক্ষক তালিকা (প্রথম জন = প্রধান শিক্ষক)", "শিক্ষক", "{{fields.name.bn}}", [f("photo", "ছবি (বর্গাকার, শুধু মুখ)", "image"), bi("name", "নাম"), bi("role", "পদ"), bi("qualification", "শিক্ষাগত যোগ্যতা"), bi("experience", "অভিজ্ঞতা"), bi("joined", "যোগদানের সাল"), bi("badge", "বিশেষ সম্মান (থাকলে)")])
        ], "school"),
        file("classes", "শ্রেণি", "content/classes.json", [list("classes", "শ্রেণি", "শ্রেণি", "{{fields.name.bn}}", [bi("name", "শ্রেণির নাম"), f("image", "ছবি", "image")])], "backpack"),
        file("testimonials", "অভিভাবকদের মতামত", "content/testimonials.json", [list("testimonials", "মতামত", "মতামত", "{{fields.name.bn}}", [bi("name", "নাম"), bi("child", "পরিচয়"), bi("text", "মতামত", "text")])], "reviews"),
        file("bn", "সব লেখা (বাংলা)", "content/texts-bn.json", textFields, "translate"),
        file("en", "সব লেখা (English)", "content/texts-en.json", textFields, "translate"),
        file("settings", "ফোন, লোগো, রং ও Google সেটিংস", "content/settings.json", [
          f("phones", "ফোন নম্বর (প্রথমটায় ফোন বোতাম কল করে)", "list", { field: { name: "phone", label: "নম্বর", widget: "string" } }),
          f("whatsapp", "WhatsApp নম্বর (91 সহ, যেমন 919932606806)"),
          f("email", "ইমেল"), f("facebook", "Facebook পেজের লিঙ্ক"), f("udise", "UDISE কোড"),
          f("mapLink", "Google Maps লিঙ্ক"), f("mapQuery", "ম্যাপে দেখানোর জায়গা"),
          f("heroImage", "হোম পেজের বড় ছবি", "image"), f("headPhoto", "প্রধান শিক্ষকের বার্তার পাশের ছবি (বর্গাকার)", "image"),
          f("logo", "লোগো", "image"), f("favicon", "ব্রাউজার ট্যাবের ছোট আইকন", "image"),
          f("shareImage", "WhatsApp/Facebook-এ লিঙ্ক পাঠালে যে ছবি দেখাবে (1200×630)", "image"),
          { name: "colors", label: "সাইটের রং", widget: "object", collapsed: true, fields: [f("primary", "প্রধান রং (বোতাম)", "color"), f("heading", "শিরোনামের রং", "color"), f("accent", "কমলা রং", "color"), f("dark", "গাঢ় সেকশনের রং", "color"), f("text", "সাধারণ লেখার রং", "color")] },
          f("siteUrl", "সাইটের ঠিকানা (নিজের ডোমেইন কিনলে এখানে দিন)", "string", { hint: "যেমন https://www.example.com — খালি রাখলে ফ্রি ঠিকানা ব্যবহার হবে" }),
          f("googleVerification", "Google Search Console-এর কোড", "string", { hint: "HTML tag পদ্ধতির পুরো <meta …> লাইনটা এখানে পেস্ট করুন" })
        ], "settings")
      ]
    }
  ]
};

const yaml = (v, d = 0) => {
  const pad = "  ".repeat(d);
  return Object.entries(v).map(([k, x]) => k === "backend" ? `backend:\n  name: github\n  repo: ${x.repo}\n  branch: main\n  auth_methods: [token]\n  commit_messages: ${JSON.stringify(x.commit_messages)}`
    : k === "collections" ? "collections:\n" + x.map((c) => "  - " + JSON.stringify(c)).join("\n")
    : /_url$/.test(k) ? `${k}: /` : `${pad}${k}: ${JSON.stringify(x)}`).join("\n");
};
await writeFile(out, "# অ্যাডমিন প্যানেলের সেটিংস (Sveltia CMS) — tools/make-admin-config.mjs থেকে তৈরি।\n" + yaml(config) + "\n");
console.log("admin/config.yml written, repo: " + repo);
