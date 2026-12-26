/* গিরিবালা আদর্শ — সাইটের সব ইন্টারঅ্যাকশন
   সব লেখা ও তথ্য content/ ফোল্ডারের JSON ফাইল থেকে আসে (অ্যাডমিন প্যানেল থেকে বদলানো যায়)। */
(function () {
  "use strict";

  var KEY = "giribala-lang";
  var lang = "bn";
  try { lang = localStorage.getItem(KEY) === "en" ? "en" : "bn"; } catch (e) {}

  var D = { texts: { bn: {}, en: {} }, settings: {}, home: {}, teachers: [], testimonials: [], classes: [], photos: [], videos: [], posts: [], images: {} };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var get = function (obj, key) {
    var i = key.indexOf(".");
    var sec = obj && obj[key.slice(0, i)];
    return sec ? sec[key.slice(i + 1)] : "";
  };
  var t = function (key) { return get(D.texts[lang], key) || get(D.texts.bn, key) || ""; };
  var pick = function (obj) { return obj ? (obj[lang] || obj.bn || "") : ""; };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  // "/images/x.jpg" → "images/x.jpg" so pages also work when opened by double-click (file://)
  var url = function (p) {
    if (!p) return "";
    if (/^\/(?!\/)/.test(p)) p = p.slice(1);
    return encodeURI(p);
  };
  var BN_DIGITS = "০১২৩৪৫৬৭৮৯";
  var num = function (s) {
    return lang === "bn" ? String(s).replace(/\d/g, function (d) { return BN_DIGITS[d]; }) : String(s);
  };
  var firstGrapheme = function (word) {
    if (window.Intl && Intl.Segmenter) {
      var it = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(word)[Symbol.iterator]().next();
      return it.done ? "" : it.value.segment;
    }
    return Array.from(word)[0] || "";
  };
  var initials = function (name) {
    var parts = String(name).trim().split(/\s+/);
    var first = firstGrapheme(parts[0] || "");
    if (!/^[A-Za-z]/.test(first) || parts.length < 2) return first;
    return (first + firstGrapheme(parts[parts.length - 1])).toUpperCase();
  };
  var MONTHS = {
    bn: ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"],
    en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  };
  var fmtDate = function (iso) {
    var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return "";
    return num(+m[3]) + " " + MONTHS[lang][+m[2] - 1] + " " + num(m[1]);
  };

  // <img> with width/height and, on the built site, small WebP copies for phones (made by build.mjs)
  var img = function (src, alt, sizes, extra) {
    var info = D.images[src];
    var at = info ? ' width="' + info.w + '" height="' + info.h + '"' : "";
    if (info && info.set.length) {
      at += ' srcset="' + info.set.map(function (w) { return encodeURI("images/_w/" + info.key + "-" + w + ".webp") + " " + w + "w"; }).join(", ") +
        '" sizes="' + (sizes || "100vw") + '"';
    }
    return '<img src="' + esc(url(src)) + '" alt="' + esc(alt) + '"' + at + (extra || ' loading="lazy" decoding="async"') + ">";
  };

  /* ---------- Tiny, safe Markdown → HTML (for blog posts) ---------- */
  var unesc = function (s) {
    return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  };
  function inline(s) {
    s = esc(s);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, alt, src) {
      src = src.replace(/&amp;/g, "&");
      return '<a class="post-zoom" href="' + esc(url(src)) + '" target="_blank" rel="noopener">' + img(src, unesc(alt), "(max-width: 860px) 94vw, 820px") + "</a>" +
        (alt ? '<span class="post-cap">' + alt + " · " + (lang === "bn" ? "বড় করে দেখতে ছবিতে চাপুন" : "Tap to enlarge") + "</span>" : "");
    });
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, text, href) {
      var h = href.replace(/&amp;/g, "&");
      if (!/^(https?:|mailto:|tel:|\/|#)/.test(h)) return text;
      return '<a href="' + esc(h) + '"' + (/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : "") + ">" + text + "</a>";
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
    return s;
  }
  function markdown(md) {
    var out = [], list = null, para = [];
    var flush = function () {
      if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; }
      if (list) { out.push("</" + list + ">"); list = null; }
    };
    String(md || "").replace(/\r/g, "").split("\n").forEach(function (line) {
      var m;
      if (!line.trim()) { flush(); return; }
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flush(); var n = Math.min(m[1].length + 1, 4); out.push("<h" + n + ">" + inline(m[2]) + "</h" + n + ">"); return; }
      if ((m = line.match(/^\s*[-*]\s+(.*)/)) || (m = line.match(/^\s*\d+[.)]\s+(.*)/))) {
        var type = /^\s*\d/.test(line) ? "ol" : "ul";
        if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; }
        if (list !== type) { if (list) out.push("</" + list + ">"); out.push("<" + type + ">"); list = type; }
        out.push("<li>" + inline(m[1]) + "</li>");
        return;
      }
      if ((m = line.match(/^>\s?(.*)/))) { flush(); out.push("<blockquote>" + inline(m[1]) + "</blockquote>"); return; }
      if (list) { out.push("</" + list + ">"); list = null; }
      para.push(line.trim());
    });
    flush();
    return out.join("\n");
  }

  /* ---------- Text / language ---------- */
  function applyText() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      if (get(D.texts.bn, key) === undefined) return; // unknown key: keep what the page has
      var v = t(key);
      el.textContent = v;
      el.hidden = !v; // a text emptied in the admin panel disappears from the page
    });
    $$("[data-i18n-ph]").forEach(function (el) { el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph"))); });
    $$("[data-i18n-label]").forEach(function (el) { el.setAttribute("aria-label", t(el.getAttribute("data-i18n-label"))); });
    var titleKey = document.body.getAttribute("data-title-key") || "meta.title";
    if (!document.body.hasAttribute("data-post-open")) document.title = t(titleKey);
  }

  /* ---------- Page layout: sections, menu, lists, colours (content/home.json, settings.json) ---------- */
  var isHome = !!document.getElementById("home");
  // "#about" → "index.html#about" on the gallery and blog pages; javascript: and similar links are dropped
  var link = function (h) {
    h = String(h || "").trim();
    if (h.charAt(0) === "#") return isHome ? h : "index.html" + h;
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) && !/^(https?|tel|mailto):/i.test(h)) return "#";
    return h || "#";
  };
  var ext = function (h) { return /^https?:/i.test(h) ? ' target="_blank" rel="noopener"' : ""; };
  var hiddenIds = {};

  function renderBrand() {
    var S = D.settings, C = S.colors || {};
    var vars = { primary: "--purple", heading: "--purple-deep", accent: "--orange", dark: "--night", text: "--ink" };
    var css = Object.keys(vars).filter(function (k) { return /^#[0-9a-f]{3,8}$/i.test(C[k] || ""); })
      .map(function (k) { return vars[k] + ":" + C[k]; }).join(";");
    if (css) document.documentElement.setAttribute("style", css);
    if (S.logo) $$("[data-logo]").forEach(function (el) { el.setAttribute("src", url(S.logo)); });
    var fav = $("[data-favicon]");
    if (fav && S.favicon) { fav.setAttribute("href", url(S.favicon)); if (!/\.svg$/i.test(S.favicon)) fav.removeAttribute("type"); }
  }

  function customSection(c, i) {
    var el = document.createElement("section");
    var style = { tint: " section-tint", dark: " section-dark" }[c.style] || "";
    el.className = "section custom" + style;
    el.id = /^[a-z][\w-]*$/i.test(c.anchor || "") ? c.anchor : "custom-" + (i + 1);
    el.setAttribute("data-custom", "");
    var btn = pick(c.button), body = pick(c.body);
    var text = (body ? '<div class="post-body">' + markdown(body) + "</div>" : "") +
      (btn && c.link ? '<p><a class="btn btn-orange" href="' + esc(link(c.link)) + '"' + ext(c.link) + ">" + esc(btn) + "</a></p>" : "");
    var pic = c.image ? "<div>" + img(c.image, pick(c.title), "(max-width: 900px) 94vw, 580px") + "</div>" : "";
    el.innerHTML = '<div class="container"><div class="section-head">' +
      (pick(c.kicker) ? '<span class="kicker">' + esc(pick(c.kicker)) + "</span>" : "") +
      (pick(c.title) ? "<h2>" + esc(pick(c.title)) + "</h2>" : "") + "</div>" +
      (text || pic ? '<div class="custom-grid' + (text && pic ? "" : " solo") + '">' + (text ? "<div>" + text + "</div>" : "") + pic + "</div>" : "") +
      "</div>";
    return el;
  }

  function renderSections() {
    var list = D.home.sections;
    if (!list || !list.length) return;
    var shown = {};
    list.forEach(function (s) { if (s.type !== "custom" && s.show !== false) shown[s.id] = 1; });
    ["home", "about", "programs", "facilities", "admission", "teachers", "gallery", "blog", "testimonials", "contact", "location"]
      .forEach(function (id) { hiddenIds[id] = !shown[id]; });
    if (!isHome) return;
    var main = $("main");
    $$("[data-custom]", main).forEach(function (el) { el.parentNode.removeChild(el); });
    Object.keys(hiddenIds).forEach(function (id) { var el = document.getElementById(id); if (el) el.hidden = hiddenIds[id]; });
    list.forEach(function (s, i) {
      if (s.show === false) return;
      var el = s.type === "custom" ? customSection(s, i) : document.getElementById(s.id);
      if (!el) return;
      if (s.type !== "custom" || s.bg) el.setAttribute("style", /^#[0-9a-f]{3,8}$/i.test(s.bg || "") ? "background:" + s.bg : "");
      main.appendChild(el);
    });
  }

  function renderMenus() {
    var item = function (m) {
      var h = String(m.link || "");
      if (m.show === false || (h.charAt(0) === "#" && hiddenIds[h.slice(1)])) return "";
      return '<li><a href="' + esc(link(h)) + '"' + ext(h) + ">" + esc(pick(m.label)) + "</a></li>";
    };
    $$("[data-menu]").forEach(function (el) { el.innerHTML = (D.home.menu || []).map(item).join(""); });
    $$("[data-footer-links]").forEach(function (el) { el.innerHTML = (D.home.footerLinks || []).map(item).join(""); });
  }

  var PIN = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z"/></svg> ';
  var LISTS = {
    badges: function (x) { return '<span class="badge badge-blue">' + (x.icon ? esc(x.icon) + " " : "") + "<span>" + esc(pick(x.text)) + "</span></span>"; },
    heroChips: function (x) {
      var ic = x.icon === "📍" ? PIN : x.icon ? "<span>" + esc(x.icon) + "</span> " : "";
      return '<span class="hero-chip">' + ic + (pick(x.strong) ? "<strong>" + esc(pick(x.strong)) + "</strong> " : "") + "<span>" + esc(pick(x.text)) + "</span></span>";
    },
    stats: function (x) { return '<div class="stat"><strong>' + esc(pick(x.value)) + "</strong><span>" + esc(pick(x.label)) + "</span></div>"; },
    awards: function (x) { return '<div class="award"><span class="award-icon">' + esc(x.icon) + "</span><div><strong>" + esc(pick(x.title)) + "</strong><span>" + esc(pick(x.text)) + "</span></div></div>"; },
    values: function (x) { return '<div class="value reveal"><span class="ico">' + esc(x.icon) + "</span><h3>" + esc(pick(x.title)) + "</h3><p>" + esc(pick(x.text)) + "</p></div>"; },
    facilities: function (x) {
      var bg = /^#[0-9a-f]{3,8}$/i.test(x.color || "") ? x.color : "#E9E0FF";
      return '<div class="f-card reveal"><div class="ico" style="background:' + bg + '">' + esc(x.icon) + "</div><h3>" + esc(pick(x.title)) + "</h3><p>" + esc(pick(x.text)) + "</p></div>";
    },
    documents: function (x) { return "<li>" + esc(pick(x.text)) + "</li>"; },
    hours: function (x) { return '<div class="time-row"><span>' + esc(pick(x.day)) + "</span><strong>" + esc(pick(x.time)) + "</strong></div>"; }
  };
  function renderLists() {
    $$("[data-list]").forEach(function (el) {
      var name = el.getAttribute("data-list");
      el.innerHTML = (D.home[name] || []).map(LISTS[name]).join("");
    });
  }

  function renderContacts() {
    var S = D.settings;
    var phones = (S.phones || []).map(function (p) {
      return '<a href="tel:+91' + esc(p) + '">' + esc(num(p)) + "</a>";
    }).join(" / ");
    $$("[data-phones]").forEach(function (el) { el.innerHTML = phones; });
    $$("[data-email-row]").forEach(function (el) { el.hidden = !S.email; });
    if (S.email) {
      $$("[data-email]").forEach(function (el) {
        el.innerHTML = '<a href="mailto:' + esc(S.email) + '">' + esc(S.email) + "</a>";
      });
    }
    $$("[data-udise]").forEach(function (el) { el.textContent = num(S.udise || ""); });
    $$("[data-year]").forEach(function (el) { el.textContent = num(new Date().getFullYear()); });
    $$("[data-wa]").forEach(function (el) { el.href = "https://wa.me/" + (S.whatsapp || ""); });
    var callNo = (S.phones || [])[0]; // the first number in settings is the one the call button dials
    $$("[data-call]").forEach(function (el) { el.hidden = !callNo; el.href = "tel:+91" + callNo; });
    $$("[data-call-num]").forEach(function (el) { el.textContent = num(callNo || ""); });
    $$("[data-maplink]").forEach(function (el) { el.href = S.mapLink || "#"; });
    $$("[data-fb-text]").forEach(function (el) { el.textContent = String(S.facebook || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""); });
    $$("[data-fb]").forEach(function (el) { el.href = S.facebook || "#"; });
    $$("[data-fb-wrap]").forEach(function (el) { el.hidden = !S.facebook; });
  }

  function renderMap() {
    var box = $("[data-map]");
    if (!box || box.firstChild || !D.settings.mapQuery) return;
    var f = document.createElement("iframe");
    f.title = "Google Map";
    f.loading = "lazy";
    f.referrerPolicy = "no-referrer-when-downgrade";
    f.src = "https://maps.google.com/maps?q=" + encodeURIComponent(D.settings.mapQuery) + "&z=15&output=embed";
    box.appendChild(f);
  }

  function renderHero() {
    var frame = $("#hero-bg");
    if (!frame || !D.settings.heroImage || frame.getAttribute("data-src") === D.settings.heroImage) return;
    frame.setAttribute("data-src", D.settings.heroImage);
    // the photo fills the height of the hero, so on phones it is drawn much wider than the screen
    frame.innerHTML = img(D.settings.heroImage, "", "(max-width: 900px) 460px, 100vw", ' fetchpriority="high"');
  }

  /* ---------- Avatars: photo if present, else initials ---------- */
  function avatar(el, src, name) {
    el.textContent = initials(name);
    if (!src) return;
    el.innerHTML = img(src, name, "160px");
    el.firstChild.addEventListener("error", function () { el.textContent = initials(name); });
  }

  function renderTeachers() {
    var grid = $("#teacher-grid");
    if (grid) {
      grid.innerHTML = D.teachers.map(function (tc, i) {
        var exp = pick(tc.experience);
        return '<article class="t-card">' +
          '<div class="avatar" data-ti="' + i + '"></div>' +
          "<h3>" + esc(pick(tc.name)) + "</h3>" +
          '<div class="t-role">' + esc(pick(tc.role)) + "</div>" +
          (pick(tc.badge) ? '<span class="t-tag">🏆 ' + esc(pick(tc.badge)) + "</span>" : "") +
          '<dl class="t-info">' +
          "<div><dt>🎓 " + esc(t("teach.qual")) + "</dt><dd>" + esc(pick(tc.qualification)) + "</dd></div>" +
          (exp ? "<div><dt>⏳ " + esc(t("teach.exp")) + "</dt><dd>" + esc(exp) + "</dd></div>" : "") +
          (pick(tc.joined) ? "<div><dt>🏫 " + esc(t("teach.joined")) + "</dt><dd>" + esc(pick(tc.joined)) + "</dd></div>" : "") +
          "</dl></article>";
      }).join("");
      $$("[data-ti]", grid).forEach(function (el) {
        var tc = D.teachers[+el.getAttribute("data-ti")];
        avatar(el, tc.photo, pick(tc.name));
      });
    }
    var head = $("#head-avatar");
    if (head && D.teachers[0]) avatar(head, D.settings.headPhoto || D.teachers[0].photo, pick(D.teachers[0].name));
  }

  function renderClasses() {
    var grid = $("#class-grid");
    var colors = ["c-pink", "c-green", "c-blue", "c-yellow", "c-peach", "c-lav"];
    if (grid) {
      grid.innerHTML = D.classes.map(function (c, i) {
        return '<article class="p-card ' + colors[i % colors.length] + '">' +
          (c.image ? '<div class="p-img">' + img(c.image, pick(c.name), "(max-width: 640px) 94vw, 380px") + "</div>" : "") +
          "<h3>" + esc(pick(c.name)) + "</h3></article>";
      }).join("");
    }
    var sel = $("#f-class");
    if (sel) {
      var cur = sel.selectedIndex;
      sel.innerHTML = '<option value="">' + esc(t("form.classPick")) + "</option>" +
        D.classes.map(function (c) { return "<option>" + esc(pick(c.name)) + "</option>"; }).join("");
      sel.selectedIndex = Math.max(cur, 0);
    }
  }

  function renderTestimonials() {
    var grid = $("#testimonial-grid");
    if (!grid) return;
    var colors = ["c-pink", "c-blue", "c-green", "c-yellow", "c-peach", "c-lav"];
    grid.innerHTML = D.testimonials.map(function (q, i) {
      var name = pick(q.name);
      return '<article class="q-card ' + colors[i % colors.length] + '">' +
        '<div class="q-stars" aria-hidden="true">★★★★★</div>' +
        "<blockquote>“" + esc(pick(q.text)) + "”</blockquote>" +
        '<div class="q-person"><span class="q-initial">' + esc(initials(name)) + "</span>" +
        "<div><strong>" + esc(name) + "</strong><span>" + esc(pick(q.child)) + "</span></div></div>" +
        "</article>";
    }).join("");
  }

  /* ---------- Gallery ---------- */
  var lbIndex = 0;

  function renderPhotos() {
    $$("[data-photos]").forEach(function (grid) {
      var limit = +grid.getAttribute("data-limit") || Infinity;
      var photos = D.photos.slice(0, limit);
      if (!photos.length) {
        grid.innerHTML = '<p class="empty-note" style="grid-column:1/-1">📸 ' + esc(t("gal.soon")) + "</p>";
        return;
      }
      grid.innerHTML = photos.map(function (p, i) {
        var cap = pick(p.caption);
        return '<figure class="g-cell"><button class="g-item" type="button" data-pi="' + i + '" aria-label="' + esc(cap || t("gal.photos")) + '">' +
          img(p.file, cap || t("foot.name"), "(max-width: 640px) 47vw, 400px") + "</button>" +
          (cap ? "<figcaption>" + esc(cap) + "</figcaption>" : "") +
          "</figure>";
      }).join("");
    });
  }

  function openLightbox(i) {
    var lb = $("#lightbox");
    if (!lb || !D.photos.length) return;
    lbIndex = (i + D.photos.length) % D.photos.length;
    var p = D.photos[lbIndex];
    $("img", lb).src = url(p.file);
    $("img", lb).alt = pick(p.caption);
    $("figcaption", lb).textContent = pick(p.caption);
    lb.classList.add("open");
    document.body.style.overflow = "hidden";
    $(".lb-close", lb).focus();
  }
  function closeLightbox() {
    var lb = $("#lightbox");
    if (!lb) return;
    lb.classList.remove("open");
    document.body.style.overflow = "";
  }

  function ytId(u) {
    var m = String(u).match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/);
    return m ? m[1] : "";
  }

  function renderVideos() {
    var grid = $("[data-videos]");
    if (!grid) return;
    var vids = D.videos.filter(function (v) { return ytId(v.url); });
    if (!vids.length) {
      grid.innerHTML = '<p class="empty-note" style="grid-column:1/-1">🎬 ' + esc(t("gal.noVideos")) + "</p>";
      return;
    }
    grid.innerHTML = vids.map(function (v) {
      var id = ytId(v.url);
      var title = pick(v.title);
      return '<article class="v-item">' +
        '<button class="v-thumb" type="button" data-yt="' + id + '" aria-label="▶ ' + esc(title) + '" ' +
        "style=\"background-image:url('https://i.ytimg.com/vi/" + id + "/hqdefault.jpg')\"></button>" +
        "<h3>" + esc(title) + "</h3></article>";
    }).join("");
  }

  /* ---------- Blog ---------- */
  // The built site has one ready-made page per post (better for Google); the source folder uses blog.html?post=
  var BUILT = document.documentElement.hasAttribute("data-built");
  var postLink = function (p) { return BUILT ? "blog-" + encodeURIComponent(p.slug) + ".html" : "blog.html?post=" + encodeURIComponent(p.slug); };
  var time = function (p) { return p.date ? '<time datetime="' + esc(String(p.date).slice(0, 10)) + '">' + esc(fmtDate(p.date)) + "</time>" : ""; };
  function postCard(p) {
    return '<article class="b-card">' +
      '<a class="b-img" href="' + postLink(p) + '" tabindex="-1" aria-hidden="true">' +
      (p.cover ? img(p.cover, "", "(max-width: 640px) 94vw, 380px") : '<span>📰</span>') + "</a>" +
      '<div class="b-body">' + time(p) +
      '<h3><a href="' + postLink(p) + '">' + esc(p.title) + "</a></h3>" +
      (p.summary ? "<p>" + esc(p.summary) + "</p>" : "") +
      '<a class="b-more" href="' + postLink(p) + '">' + esc(t("blog.readMore")) + "</a></div></article>";
  }

  function renderBlog() {
    $$("[data-posts]").forEach(function (grid) {
      var limit = +grid.getAttribute("data-limit") || Infinity;
      var posts = D.posts.slice(0, limit);
      grid.innerHTML = posts.length ? posts.map(postCard).join("")
        : '<p class="empty-note" style="grid-column:1/-1">📰 ' + esc(t("blog.empty")) + "</p>";
    });

    var view = $("#post-view");
    if (!view) return;
    var slug = document.body.getAttribute("data-post") || new URLSearchParams(location.search).get("post");
    var list = $("#post-list");
    if (!slug) { view.hidden = true; if (list) list.hidden = false; document.body.removeAttribute("data-post-open"); return; }
    var p = D.posts.filter(function (x) { return x.slug === slug; })[0];
    if (list) list.hidden = true;
    view.hidden = false;
    document.body.setAttribute("data-post-open", "");
    var back = '<a class="back-link" href="blog.html">' + esc(t("blog.back")) + "</a>";
    if (!p) {
      view.innerHTML = '<div class="container post-container">' + back + '<p class="empty-note">' + esc(t("blog.notFound")) + "</p></div>";
      return;
    }
    document.title = p.title + " | " + t("foot.name");
    view.innerHTML = '<div class="container post-container">' + back +
      '<article class="post">' +
      time(p) +
      "<h1>" + esc(p.title) + "</h1>" +
      (p.cover && String(p.body || "").indexOf(p.cover) < 0 ? img(p.cover, "", "(max-width: 860px) 94vw, 820px", ' class="post-cover"') : "") +
      '<div class="post-body">' + markdown(p.body) + "</div></article></div>";
  }

  /* ---------- Enquiry → WhatsApp ---------- */
  function setupForm() {
    var form = $("#enquiry-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var parent = form.parent.value.trim();
      var phone = form.phone.value.replace(/[^\d০-৯]/g, "")
        .replace(/[০-৯]/g, function (d) { return BN_DIGITS.indexOf(d); })
        .replace(/^(91|0)(?=\d{10}$)/, "");
      var err = $(".form-err", form);
      if (!parent || !/^[6-9]\d{9}$/.test(phone)) {
        err.classList.add("show");
        (parent ? form.phone : form.parent).focus();
        return;
      }
      err.classList.remove("show");
      var lines = [t("form.waHead"), "", t("form.waParent") + ": " + parent, t("form.waPhone") + ": " + phone];
      if (form.child.value.trim()) lines.push(t("form.waChild") + ": " + form.child.value.trim());
      if (form.klass.value) lines.push(t("form.waClass") + ": " + form.klass.value);
      if (form.msg.value.trim()) lines.push(t("form.waMsg") + ": " + form.msg.value.trim());
      window.open("https://wa.me/" + D.settings.whatsapp + "?text=" + encodeURIComponent(lines.join("\n")), "_blank", "noopener");
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var io = null;
  function setupReveal() {
    var els = $$(".reveal:not(.in)");
    if (!("IntersectionObserver" in window)) { els.forEach(function (el) { el.classList.add("in"); }); return; }
    io = io || new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    els.forEach(function (el) { io.observe(el); });
  }

  function renderAll() {
    renderBrand();
    renderSections();
    renderLists();
    renderMenus();
    applyText();
    renderContacts();
    renderClasses();
    renderTeachers();
    renderTestimonials();
    renderPhotos();
    renderVideos();
    renderBlog();
  }

  /* ---------- Events ---------- */
  function setFb(open) {
    var pop = $("#fb-pop");
    if (!pop) return;
    pop.hidden = !open;
    $("[data-fb-toggle]").setAttribute("aria-expanded", open);
  }

  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target : e.target.parentElement;

    if (el.closest("[data-lang-toggle]")) {
      lang = lang === "bn" ? "en" : "bn";
      try { localStorage.setItem(KEY, lang); } catch (err) {}
      renderAll();
      setupReveal();
      return;
    }

    if (el.closest("[data-fb-toggle]")) { setFb($("#fb-pop").hidden); return; }
    if (el.closest("[data-fb-close]")) { setFb(false); return; }
    if (!el.closest("#fb-pop")) setFb(false);

    var toggle = el.closest(".menu-toggle");
    var header = $(".site-header");
    if (toggle) {
      var open = header.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open);
      return;
    }
    if (el.closest(".main-nav a") && header) {
      header.classList.remove("nav-open");
      $(".menu-toggle").setAttribute("aria-expanded", "false");
    }

    var pi = el.closest("[data-pi]");
    if (pi) { openLightbox(+pi.getAttribute("data-pi")); return; }
    if (el.closest(".lb-close") || el.id === "lightbox") { closeLightbox(); return; }
    if (el.closest(".lb-prev")) { openLightbox(lbIndex - 1); return; }
    if (el.closest(".lb-next")) { openLightbox(lbIndex + 1); return; }

    var yt = el.closest("[data-yt]");
    if (yt && !yt.querySelector("iframe")) {
      // YouTube refuses embedded playback on pages opened from disk (file://), so open the video there instead
      if (location.protocol === "file:") {
        window.open("https://www.youtube.com/watch?v=" + yt.getAttribute("data-yt"), "_blank", "noopener");
        return;
      }
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + yt.getAttribute("data-yt") + "?autoplay=1&rel=0";
      f.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture";
      f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      f.title = yt.getAttribute("aria-label") || "YouTube";
      // Swap the button for a plain box: a player inside a <button> does not get clicks in every browser
      var box = document.createElement("div");
      box.className = "v-thumb is-playing";
      box.appendChild(f);
      yt.replaceWith(box);
      return;
    }

    var tab = el.closest("[role=tab]");
    if (tab) {
      $$("[role=tab]").forEach(function (b) {
        var on = b === tab;
        b.setAttribute("aria-selected", on);
        var panel = document.getElementById(b.getAttribute("aria-controls"));
        if (panel) panel.hidden = !on;
      });
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setFb(false);
    var lb = $("#lightbox");
    if (!lb || !lb.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") openLightbox(lbIndex - 1);
    if (e.key === "ArrowRight") openLightbox(lbIndex + 1);
  });

  /* ---------- Load content ---------- */
  // Content comes from content/site-data.js (built by build.mjs). If it is missing, fall back to the JSON files.
  var SD = window.SITE_DATA;
  var load = function (name) {
    if (SD && SD[name]) return Promise.resolve(SD[name]);
    return fetch("content/" + name + ".json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  };
  var needs = document.body.getAttribute("data-needs") || "";
  setupForm();
  Promise.all([
    load("texts-bn"), load("texts-en"), load("settings"), load("home"),
    /teachers/.test(needs) ? load("teachers") : {},
    /testimonials/.test(needs) ? load("testimonials") : {},
    /classes/.test(needs) ? load("classes") : {},
    /gallery/.test(needs) ? load("gallery") : {},
    /blog/.test(needs) ? load("blog-index") : {}
  ]).then(function (r) {
    D.texts = { bn: r[0], en: r[1] };
    D.settings = r[2] || {};
    D.home = r[3] || {};
    D.teachers = r[4].teachers || [];
    D.testimonials = r[5].testimonials || [];
    D.classes = r[6].classes || [];
    D.photos = r[7].photos || [];
    D.videos = r[7].videos || [];
    D.posts = r[8].posts || [];
    D.images = (SD && SD.images) || {};
    if (window.PRERENDER) { renderAll(); renderHero(); return; } // running inside build.mjs
    var old = BUILT && new URLSearchParams(location.search).get("post");
    if (old && D.posts.some(function (p) { return p.slug === old; })) { location.replace(postLink({ slug: old })); return; }
    // The built page already contains the Bengali text, so there is nothing to draw again
    if (!(BUILT && lang === "bn" && !old)) renderAll();
    renderHero();
    renderMap();
    setupReveal();
    // Content above a #section link may have moved while loading
    if (!BUILT && location.hash.length > 1) { var tg = document.getElementById(location.hash.slice(1)); if (tg) tg.scrollIntoView(); }
  });
})();
