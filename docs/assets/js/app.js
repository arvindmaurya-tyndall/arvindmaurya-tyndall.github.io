/* Renders the page from window.SITE_CONTENT. Uses textContent only, never innerHTML. */
(function () {
  "use strict";
  /* GitHub Pages cannot send frame-ancestors or X-Frame-Options, so refuse to show the page inside another site (clickjacking) */
  if (window.top !== window.self) {
    document.documentElement.style.display = "none";
    try { window.top.location.replace(window.location.href); } catch (e) { /* blocked by the framing page */ }
    return;
  }
  /* open at the top on every load or refresh, unless the address points to a section */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (!location.hash) {
    var toTop = function () { window.scrollTo({ top: 0, left: 0, behavior: "instant" }); };
    window.addEventListener("pageshow", function (e) { if (e.persisted) toTop(); });
  }
  if (!window.SITE_CONTENT) return; // retain the static records on a failed request
  var C = window.SITE_CONTENT;
  // The device setting "reduce motion" gives still frames. The visitor can start the animations for this visit.
  var prefersReduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var motionOn = /[?&]motion=on\b/.test(location.search);
  try { motionOn = motionOn || sessionStorage.getItem("motion") === "on"; } catch (e) { /* storage blocked */ }
  var reduce = prefersReduce && !motionOn;

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function get(path) {
    return path.split(".").reduce(function (o, k) { return o && o[k]; }, C);
  }
  function safeUrl(u) {
    if (typeof u !== "string") return null;
    u = u.trim();
    if (/^https:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
    return null;
  }
  function safeLocal(src) {
    // figures must be relative paths inside the site, no protocol and no parent traversal
    if (typeof src !== "string" || /^[a-z]+:/i.test(src) || src.indexOf("..") !== -1 || src.charAt(0) === "/") return null;
    return src;
  }
  function link(href, text, cls) {
    var u = safeUrl(href);
    if (!u) return el("span", cls, text);
    var a = el("a", cls, text);
    a.href = u;
    if (u.indexOf("mailto:") !== 0) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
    return a;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }

  /* simple bindings */
  document.querySelectorAll("[data-bind]").forEach(function (n) {
    var v = get(n.getAttribute("data-bind"));
    if (typeof v === "string" && v && n.textContent !== v) n.textContent = v;
  });
  if (C.site && C.site.name) document.title = C.site.name + " · Fibre-optic sensing and DAS";

  // The prerender step discovers optional previews and measures the images. Reuse
  // these hints only for matching paths, so content.js can still be edited directly.
  var previews = window.PREVIEWS || Array.from(document.querySelectorAll("[srcset]"), function (n) {
    return n.getAttribute("srcset");
  });
  function preview(src) {
    if (!/^figures\/[\w-]+\.jpg$/i.test(src)) return null;
    var url = src.replace("figures/", "figures/thumbs/").replace(/\.jpg$/i, ".webp");
    return previews.indexOf(url) >= 0 ? url : null;
  }
  var sizes = new Map(), captions = new Map();
  document.querySelectorAll(".fig img[width]").forEach(function (img) {
    sizes.set(img.getAttribute("src"), [img.getAttribute("width"), img.getAttribute("height")]);
  });
  document.querySelectorAll(".demo[data-demo] .cap").forEach(function (cap) {
    captions.set(cap.parentElement.dataset.demo, cap.textContent);
  });
  var photo = C.site && safeLocal(C.site.photo), avatar = $("avatar");
  if (photo) {
    avatar.addEventListener("error", function () { avatar.removeAttribute("srcset"); }, { once: true });
    if (preview(photo)) avatar.srcset = preview(photo); else avatar.removeAttribute("srcset");
    if (avatar.getAttribute("src") !== photo) avatar.src = photo;
  } else avatar.remove();

  var links = (C.contact && C.contact.links) || [];
  var scholar = links.filter(function (l) { return /scholar/i.test(l.label); })[0];
  if (scholar && safeUrl(scholar.url)) $("scholarBtn").href = scholar.url; else $("scholarBtn").remove();

  /* the HTML ships with a prerendered copy of the records for search engines and no-JS readers; replace it */
  ["stats", "dasSteps", "dasApps", "areas", "collabs", "positions", "education", "awards", "service", "links"].forEach(function (id) { var n = $(id); if (n) clear(n); });

  /* stats */
  var stats = [
    [(C.journals || []).length, "journal articles"],
    [(C.proceedings || []).length, "conference papers"],
    [(C.patents || []).length, "patents"],
    [(C.presentations || []).length, "presentations"]
  ];
  stats.forEach(function (s) {
    if (!s[0]) return;
    var d = el("div");
    d.appendChild(el("dt", null, s[1]));
    d.appendChild(el("dd", null, s[0]));
    $("stats").appendChild(d);
  });

  /* DAS explainer */
  if (C.das) {
    (C.das.steps || []).forEach(function (s) {
      var li = el("li");
      li.appendChild(el("h3", null, s.title));
      li.appendChild(el("p", null, s.text));
      $("dasSteps").appendChild(li);
    });
    (C.das.applications || []).forEach(function (a) { $("dasApps").appendChild(el("li", null, a)); });
  }

  /* research */
  var areas = $("areas"), demosUrl = document.currentScript.dataset.demos, demosReady;
  function initDemo(box) {
    if (!demosReady) {
      demosReady = new Promise(function (resolve, reject) {
        var script = el("script");
        script.onload = resolve; script.onerror = reject;
        script.src = demosUrl;
        document.head.appendChild(script);
      });
    }
    demosReady.then(function () {
      var name = box.dataset.demo;
      if (!window.Demos || !Object.prototype.hasOwnProperty.call(window.Demos, name)) { box.remove(); return; }
      var demo = el("div", "demo");
      demo.dataset.demo = name;
      box.replaceWith(demo);
      try { window.Demos[name](demo, reduce); }
      catch (e) { demo.replaceWith(box); throw e; }
    }).catch(function (e) {
      box.classList.remove("pending");
      if (window.PRERENDER) throw e;
    });
  }
  var nearby = !window.PRERENDER && "IntersectionObserver" in window && new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      nearby.unobserve(entry.target);
      initDemo(entry.target);
    });
  }, { rootMargin: "800px 0px" });
  if (!window.PRERENDER) document.querySelectorAll("#das .demo.pending[data-demo]").forEach(function (box) { if (nearby) nearby.observe(box); else initDemo(box); });
  (C.research || []).forEach(function (r, i) {
    var row = el("article", "area reveal");
    row.id = "r-" + (r.id || i);
    var txt = el("div");
    txt.appendChild(el("span", "area-k", String(i + 1).padStart(2, "0") + " / " + String((C.research || []).length).padStart(2, "0")));
    txt.appendChild(el("h3", null, r.title));
    txt.appendChild(el("p", null, r.summary));
    if (r.keywords && r.keywords.length) {
      var kw = el("ul", "kw");
      r.keywords.forEach(function (k) { kw.appendChild(el("li", null, k)); });
      txt.appendChild(kw);
    }
    if (r.related && r.related.length) {
      var rl = el("ul", "rel");
      r.related.forEach(function (key) {
        var rec, kind, meta;
        if (/^patent:/.test(key)) {
          rec = (C.patents || []).filter(function (p) { return p.number === key.slice(7); })[0];
          if (rec) meta = "Indian patent " + rec.number + " · " + String(rec.date || "").slice(0, 4);
        } else {
          rec = (C.journals || []).concat(C.proceedings || []).filter(function (p) { return p.doi === key || p.title === key; })[0];
          if (rec) { var vn = String(rec.venue || "").split(" (")[0], yr = String(rec.date || "").slice(0, 4); meta = vn.indexOf(yr) >= 0 ? vn : vn + " · " + yr; }
        }
        if (!rec) return;
        var li = el("li");
        if (rec.doi) li.appendChild(link("https://doi.org/" + encodeURI(rec.doi), rec.title)); else li.appendChild(el("span", "t", rec.title));
        li.appendChild(el("span", "m", meta));
        rl.appendChild(li);
      });
      if (rl.childNodes.length) { txt.appendChild(el("p", "rel-h", "Related work")); txt.appendChild(rl); }
    }
    txt.className = "area-txt";
    row.appendChild(txt);

    var vis = el("div", "visual");
    String(r.demo || "").split(",").forEach(function (name) {
      name = name.trim();
      if (!name) return;
      var box = el("div", "demo pending");
      box.dataset.demo = name;
      if (captions.has(name)) box.appendChild(el("p", "cap", captions.get(name)));
      vis.appendChild(box);
      if (nearby) nearby.observe(box); else initDemo(box);
    });
    var figs = (r.figures || []).filter(function (f) { return safeLocal(f.src); });
    if (figs.length) {
      var g = el("div", "figs" + (figs.length === 2 ? " solo" : ""));
      figs.forEach(function (f) {
        var fig = el("figure", "fig");
        var b = el("button");
        b.type = "button";
        b.setAttribute("aria-label", "Enlarge figure: " + (f.caption || ""));
        var img = el("img");
        img.alt = f.caption || ""; img.loading = "lazy"; img.decoding = "async";
        var size = sizes.get(f.src);
        if (size) { img.width = size[0]; img.height = size[1]; }
        var thumb = preview(f.src);
        if (thumb) {
          var pic = el("picture"), source = el("source");
          source.type = "image/webp"; source.srcset = thumb;
          pic.appendChild(source); pic.appendChild(img); b.appendChild(pic);
          img.addEventListener("error", function () { source.remove(); }, { once: true });
        } else b.appendChild(img);
        img.src = f.src;
        b.addEventListener("click", function () { openLightbox(f, b); });
        fig.appendChild(b);
        fig.appendChild(el("figcaption", null, f.caption));
        g.appendChild(fig);
      });
      vis.appendChild(g);
    }
    var vids = (r.videos || []).filter(function (v) { return safeLocal(v.src) && /\.mp4$/i.test(v.src); });
    if (vids.length) {
      var vg = el("div", "vids");
      vids.forEach(function (v) {
        var fig = el("figure", "vid");
        var video = el("video");
        video.setAttribute("loading", "lazy");
        video.controls = true; video.preload = "none"; video.playsInline = true;
        video.width = 640; video.height = 360;
        video.setAttribute("playsinline", "");
        if (safeLocal(v.poster)) video.poster = v.poster;
        video.setAttribute("aria-label", v.caption || "Experiment video");
        var source = el("source"); source.src = v.src; source.type = "video/mp4";
        video.appendChild(source);
        fig.appendChild(video);
        var cap = el("figcaption");
        cap.appendChild(el("span", "vt", v.caption || ""));
        if (v.credit) cap.appendChild(el("span", "vc", v.credit + " "));
        if (v.link) cap.appendChild(link(v.link, "View article", "vc"));
        fig.appendChild(cap);
        vg.appendChild(fig);
      });
      vis.appendChild(vg);
    }
    if (vis.childNodes.length) row.appendChild(vis);
    areas.appendChild(row);
  });

  /* lightbox */
  var lb = $("lightbox"), lastFocus = null;
  var background = document.querySelectorAll(".skip,header,main,footer");
  function openLightbox(f, opener) {
    lastFocus = opener;
    var cap = $("lbCap"); clear(cap);
    var image = el("img");
    image.id = "lbImg"; image.alt = f.caption || ""; image.src = f.src;
    lb.insertBefore(image, cap);
    cap.appendChild(document.createTextNode((f.caption ? f.caption + ". " : "") + (f.credit || "") + " "));
    if (f.link) cap.appendChild(link(f.link, "View article"));
    lb.hidden = false; document.body.style.overflow = "hidden";
    background.forEach(function (n) { n.inert = true; });
    $("lbClose").focus();
  }
  function closeLightbox() {
    lb.hidden = true; document.body.style.overflow = ""; $("lbImg").remove();
    background.forEach(function (n) { n.inert = false; });
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  $("lbClose").addEventListener("click", closeLightbox);
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLightbox(); });
  lb.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeLightbox();
    if (e.key !== "Tab") return;
    var first = $("lbClose"), last = lb.querySelector("a") || first;
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });

  /* records */
  function authors(str) {
    var p = el("p", "a");
    String(str || "").split(/(A\. K\. Maurya†?|Arvind Kumar Maurya†?|A\. Maurya†?)/).forEach(function (part, i) {
      if (!part) return;
      p.appendChild(i % 2 ? el("b", null, part) : document.createTextNode(part));
    });
    return p;
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(d) {
    var m = /^(\d{4})(?:-(\d{2}))?/.exec(String(d || ""));
    if (!m) return String(d || "");
    return m[2] ? MONTHS[parseInt(m[2], 10) - 1] + " " + m[1] : m[1];
  }
  function sortList(list, dir) {
    return list.map(function (r, i) { return { r: r, i: i }; }).sort(function (a, b) {
      var da = String(a.r.date || ""), db = String(b.r.date || "");
      if (da !== db) return dir === "asc" ? (da < db ? -1 : 1) : (da < db ? 1 : -1);
      return dir === "asc" ? b.i - a.i : a.i - b.i;
    }).map(function (x) { return x.r; });
  }
  function rec(r, n, kind) {
    var li = el("li", "rec");
    li.appendChild(el("span", "n", "[" + n + "]"));
    var body = el("div");
    var t = el("p", "t");
    if (r.type) t.appendChild(el("span", "tag" + (/oral/i.test(r.type) ? " oral" : ""), r.type));
    t.appendChild(document.createTextNode(r.title || ""));
    body.appendChild(t);
    body.appendChild(authors(kind === "patent" ? r.inventors : r.authors));
    var v = el("p", "v");
    if (kind === "patent") {
      v.textContent = "Application no. " + (r.number || "") + (r.status ? " · " + r.status : "");
    } else {
      if (r.venue) v.appendChild(el(kind === "journal" ? "i" : "span", null, r.venue));
      if (r.details) v.appendChild(document.createTextNode(", " + r.details));
      if (r.doi) {
        v.appendChild(document.createTextNode(" · "));
        v.appendChild(link("https://doi.org/" + encodeURI(r.doi), "doi:" + r.doi, "doi"));
      }
    }
    body.appendChild(v);
    li.appendChild(body);
    li.appendChild(el("span", "d", fmtDate(r.date)));
    return li;
  }
  /* a talk that also appears as a proceedings paper is listed under proceedings only */
  function norm(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  var procTitles = {};
  (C.proceedings || []).forEach(function (p) { procTitles[norm(p.title)] = 1; });
  C.presentations = (C.presentations || []).filter(function (p) { return !procTitles[norm(p.title)]; });
  var groups = [
    ["journals", C.journals, "journal", "nJ"],
    ["proceedings", C.proceedings, "conf", "nC"],
    ["patentList", C.patents, "patent", "nP"],
    ["presentationList", C.presentations, "pres", "nT"]
  ];
  function renderRecords(dir) {
    groups.forEach(function (g) {
      var list = g[1] || [], ol = $(g[0]);
      clear(ol);
      $(g[3]).textContent = "(" + list.length + ")";
      var sorted = sortList(list, dir);
      sorted.forEach(function (r, i) {
        var n = dir === "asc" ? i + 1 : list.length - i;
        ol.appendChild(rec(r, n, g[2]));
      });
    });
  }
  renderRecords("desc");
  document.querySelectorAll("[data-sort]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("[data-sort]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderRecords(b.getAttribute("data-sort"));
    });
  });

  /* collaborations, grouped by lab */
  var cbox = $("collabs");
  if (cbox) {
    (C.collaborations || []).forEach(function (c) {
      var card = el("article", "collab");
      var h = el("h3"); h.appendChild(link(c.url, c.name)); card.appendChild(h);
      var place = [c.place, c.note].filter(Boolean).join(" · ");
      if (place) card.appendChild(el("p", "pl", place));
      var ul = el("ul", "people");
      (c.people || []).forEach(function (p) {
        var li = el("li"); li.appendChild(link(p.scholar, p.name));
        if (p.note) li.appendChild(el("span", "pn", p.note));
        ul.appendChild(li);
      });
      card.appendChild(ul);
      if (c.works && c.works.length) card.appendChild(el("p", "works", "Joint work: " + c.works.join(" · ")));
      cbox.appendChild(card);
    });
    if (!cbox.childNodes.length) { var sec = $("collaborations"); if (sec) sec.remove(); var nl = document.querySelector('#navlinks a[href="#collaborations"]'); if (nl) nl.parentNode.remove(); }
  }

  /* profile timelines */
  function timeline(id, list) {
    var ul = $(id);
    (list || []).forEach(function (x) {
      var li = el("li");
      li.appendChild(el("span", "p", x.period));
      var d = el("div");
      d.appendChild(el("p", "ti", x.title));
      var place = [x.place, x.note].filter(Boolean).join(" · ");
      if (place) d.appendChild(el("p", "pl", place));
      if (x.thesis) d.appendChild(el("p", "th", "Thesis: " + x.thesis));
      li.appendChild(d);
      ul.appendChild(li);
    });
  }
  timeline("positions", C.positions);
  timeline("education", C.education);
  timeline("awards", C.awards);
  timeline("service", C.service);

  /* contact */
  links.forEach(function (l) {
    var li = el("li"); li.appendChild(link(l.url, l.label)); $("links").appendChild(li);
  });
  var em = $("email");
  if (C.contact && C.contact.emailUser && C.contact.emailDomain) {
    em.addEventListener("click", function (e) {
      var addr = C.contact.emailUser + "@" + C.contact.emailDomain;
      if (em.dataset.shown) return;
      e.preventDefault();
      em.textContent = addr; em.href = "mailto:" + addr; em.dataset.shown = "1";
    });
  } else { em.parentNode.remove(); }

  /* latest: the three newest dated records, shown on the Home tab */
  (function () {
    var stats = $("stats"); if (!stats) return;
    var pool = [];
    (C.journals || []).forEach(function (r) { pool.push({ r: r, k: "Journal article", tab: "publications" }); });
    (C.proceedings || []).forEach(function (r) { pool.push({ r: r, k: "Conference paper", tab: "publications" }); });
    (C.presentations || []).forEach(function (r) { pool.push({ r: r, k: r.type ? r.type + " presentation" : "Presentation", tab: "presentations" }); });
    (C.patents || []).forEach(function (r) { pool.push({ r: r, k: "Patent application", tab: "patents" }); });
    pool = pool.filter(function (x) { return /^\d{4}/.test(String(x.r.date || "")); });
    pool.sort(function (a, b) { var da = String(a.r.date), db = String(b.r.date); return da < db ? 1 : da > db ? -1 : 0; });
    if (!pool.length) return;
    var box = el("div", "latest"), h = el("p", "latest-h", "Latest"), ul = el("ul");
    box.appendChild(h);
    pool.slice(0, 3).forEach(function (x) {
      var li = el("li");
      li.appendChild(el("span", "latest-d", fmtDate(x.r.date) + " \u00b7 " + x.k));
      var a = el("a", null, x.r.title || ""); a.href = "#" + x.tab;
      li.appendChild(a); ul.appendChild(li);
    });
    box.appendChild(ul);
    stats.parentNode.insertBefore(box, stats.nextSibling);
  })();
  /* nav */
  var nav = $("nav"), menu = $("menu"), navlinks = $("navlinks");
  function onScroll() { nav.classList.toggle("solid", window.scrollY > 40); }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pageshow", onScroll);
  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    navlinks.classList.toggle("show", open);
  }
  menu.addEventListener("click", function () { setMenu(menu.getAttribute("aria-expanded") !== "true"); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true" && lb.hidden) {
      setMenu(false); menu.focus();
    }
  });
  navlinks.addEventListener("click", function (e) {
    if (e.target.tagName === "A") setMenu(false);
  });
  if ("IntersectionObserver" in window) {
    var secs = document.querySelectorAll("main section, footer");
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        navlinks.querySelectorAll("a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    secs.forEach(function (s) { so.observe(s); });
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); ro.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".reveal").forEach(function (n) { ro.observe(n); });
  } else {
    document.querySelectorAll(".reveal").forEach(function (n) { n.classList.add("in"); });
  }

  /* tabs: the side list shows one section at a time; the address keeps the open tab, so links and Back work */
  if (!window.PRERENDER) {
    var hero = document.querySelector(".top .hero"), panels = Object.create(null), current = "top";
    panels.top = hero;
    document.querySelectorAll("main > section[id], footer#contact").forEach(function (s) { panels[s.id] = s; });
    var homeLi = document.createElement("li"), homeA = el("a", null, "Home");
    homeA.href = "#top"; homeLi.appendChild(homeA); navlinks.insertBefore(homeLi, navlinks.firstChild);
    document.documentElement.classList.add("tabs");
    var panelFor = function (id) {
      if (!id || id === "top") return "top";
      if (id === "main") return current;
      if (Object.prototype.hasOwnProperty.call(panels, id)) return id;
      var n = document.getElementById(id);
      if (n) for (var k in panels) if (panels[k] && panels[k].contains(n)) return k;
      return "top";
    };
    var show = function (id, jump) {
      current = panelFor(id);
      Object.keys(panels).forEach(function (k) { if (panels[k]) panels[k].hidden = k !== current; });
      // Canvases measured while hidden have no size; a resize makes the hero simulation measure again.
      window.dispatchEvent(new Event("resize"));
      navlinks.querySelectorAll("a").forEach(function (a) {
        var on = a.getAttribute("href") === "#" + current;
        a.classList.toggle("on", on);
        if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      if (!jump) return;
      var inner = id && id !== current && id !== "main" ? document.getElementById(id) : null;
      if (inner) window.scrollTo({ top: inner.getBoundingClientRect().top + window.scrollY - 72, left: 0, behavior: "instant" });
      else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", function () { show(location.hash.slice(1), true); });
    show(location.hash.slice(1), !!location.hash);
  }
  var motionBtn = $("motionBtn");
  if (motionBtn && prefersReduce && !window.PRERENDER) {
    motionBtn.textContent = reduce ? "Play animations" : "Stop animations";
    motionBtn.hidden = false;
    if (!reduce) document.documentElement.classList.add("motion-on");
    motionBtn.addEventListener("click", function () {
      var stored = false;
      try { if (reduce) sessionStorage.setItem("motion", "on"); else sessionStorage.removeItem("motion"); stored = true; } catch (e) { /* storage blocked */ }
      if (stored || !reduce) location.replace(location.pathname);
      else location.replace(location.pathname + "?motion=on");
    });
  }

  // Run the simulation after the first layout, not during record construction.
  if (window.DAS && !window.PRERENDER) {
    requestAnimationFrame(function () { setTimeout(function () { window.DAS.init(reduce); }, 0); });
  }
})();
