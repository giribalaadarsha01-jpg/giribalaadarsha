# গিরিবালা আদর্শ অবৈতনিক প্রাথমিক বিদ্যালয় — ওয়েবসাইট

## ১. ইন্টারনেটে চালু করা (একবারই, পুরো ফ্রি)

**ক. GitHub — সাইটের ফাইল রাখার জায়গা**

প্রজেক্ট: https://github.com/giribalaadarsha01-jpg/giribalaadarsha
ফাইল পাঠাতে এই ফোল্ডারে চালান: `git push -u origin main` (প্রথমবার ব্রাউজারে GitHub লগইন চাইবে)।

ভিডিও ফাইল, Word ফাইল আর শিক্ষকদের আসল বড় ছবি আপলোড হবে না (`.gitignore`-এ বাদ দেওয়া আছে)।

**খ. Cloudflare Pages — সাইট দেখানোর জায়গা**
1. https://dash.cloudflare.com/sign-up -এ ফ্রি অ্যাকাউন্ট খুলুন।
2. **Workers & Pages → Create application** → নিচের দিকে **Pages**-এর লিঙ্ক (Get started / Continue to Pages) → **Import an existing Git repository**।
3. GitHub যুক্ত করে `giribalaadarsha` বাছুন → **Begin setup**।
4. Project name: `giribalaadarsha` · Production branch: `main` · Build command: `npm run build` · Build output directory: `dist`
5. **Save and Deploy**। কয়েক মিনিটে সাইট চালু হবে, ঠিকানা হবে `https://giribalaadarsha.pages.dev` (নামটা অন্য কেউ নিয়ে থাকলে একটু আলাদা হবে)।

**গ. অ্যাডমিন প্যানেলে ঢোকা**
1. `আপনার-সাইট/admin/` খুলুন → **Sign In Using Access Token**।
2. সেখানকার লিঙ্ক থেকে GitHub-এর টোকেন পাতায় যান → টোকেন বানান → কপি করে পেস্ট করুন।
3. ওই ব্রাউজারে লগইন মনে থাকবে। টোকেন পাসওয়ার্ডের মতোই গোপন; কাউকে দেবেন না।

## ২. Google-এ দেখানো
1. https://search.google.com/search-console → **URL prefix** → সাইটের ঠিকানা দিন।
2. **HTML tag** পদ্ধতির লাইনটা কপি করুন → অ্যাডমিন → সাইটের সব অংশ → **ফোন, লোগো, রং ও Google সেটিংস** → "Google Search Console-এর কোড" ঘরে পেস্ট → Save।
3. ২–৩ মিনিট পরে Search Console-এ **Verify**।
4. **Sitemaps** → `sitemap.xml` লিখে Submit।
5. **URL inspection**-এ হোম পেজের ঠিকানা দিয়ে **Request indexing**।
6. Google Maps-এ স্কুলের জায়গাটা https://business.google.com থেকে নিজের নামে নিন, ওয়েবসাইটের ঘরে সাইটের ঠিকানা দিন। Facebook পেজেও ঠিকানাটা দিন।

## ৩. পরে নিজের ডোমেইন
Cloudflare → প্রোজেক্ট → **Custom domains → Set up a domain**। তারপর অ্যাডমিন → সেটিংস → "সাইটের ঠিকানা" ঘরে নতুন ঠিকানা দিন, আর Search Console-এ নতুন ঠিকানাটাও যোগ করুন।

## ৪. অ্যাডমিন প্যানেলে কী কোথায়
| কী বদলাবেন | কোথায় |
|---|---|
| ব্লগ লেখা, বদলানো, ডিলিট | ব্লগ |
| ছবি ও ইউটিউব ভিডিও | ছবি ও ভিডিও |
| সেকশন উপর-নিচ, লুকানো, নতুন সেকশন, মেনু, পুরস্কার, সুবিধা, কাগজপত্র, সময় | হোম পেজ |
| শিক্ষক, শ্রেণি, মতামত | নিজের নিজের নামে |
| প্রতিটি শিরোনাম ও অনুচ্ছেদ | সব লেখা (বাংলা) / (English) |
| ফোন, WhatsApp, লোগো, বড় ছবি, রং, ডোমেইন | ফোন, লোগো, রং ও Google সেটিংস |

**Save** চাপলে ২–৩ মিনিটে সাইটে বদল দেখা যায়। আপলোডের সময় বড় ছবি নিজে থেকেই ছোট হয়। ভুল হলে GitHub-এ আগের সব সংস্করণ থেকে যায়।

## ৫. কারিগরি
- তথ্য: `content/*.json` · পাতা: `index.html`, `gallery.html`, `blog.html` · প্রকাশের সাইট: `dist/` (`npm run build` বানায়; হাতে বদলাবেন না)
- কম্পিউটারে দেখা: `index.html` ডাবল-ক্লিক, অথবা `node .claude/serve-dist.mjs` চালিয়ে http://127.0.0.1:5501
- অ্যাডমিনের ফর্ম বদলাতে: `node tools/make-admin-config.mjs` · ক্লায়েন্টের ফোল্ডার: `node tools/make-package.mjs D:/Giribala-School-Website`
