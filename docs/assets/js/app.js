/* Renders the page from window.SITE_CONTENT. Uses textContent only, never innerHTML. */
(function () {
  "use strict";
  /* open at the top on every load or refresh, unless the address points to a section */
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (!location.hash) {
    var toTop = function () { var h = document.documentElement, b = h.style.scrollBehavior; h.style.scrollBehavior = "auto"; window.scrollTo(0, 0); h.style.scrollBehavior = b; };
    toTop(); window.addEventListener("load", toTop); window.addEventListener("pageshow", function (e) { if (e.persisted) toTop(); });
  }
  var C = window.SITE_CONTENT || {};
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    if (typeof v === "string" && v) n.textContent = v;
  });
  if (C.site && C.site.name) document.title = C.site.name + " · Fibre-optic sensing and DAS";

  var photo = C.site && safeLocal(C.site.photo);
  if (photo) $("avatar").src = photo; else $("avatar").remove();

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
  var areas = $("areas");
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
      if (!name || !window.Demos || !window.Demos.hasOwnProperty(name)) return;
      var box = el("div", "demo");
      vis.appendChild(box);
      try { window.Demos[name](box, reduce); } catch (e) { box.remove(); }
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
        img.src = f.src; img.alt = f.caption || ""; img.loading = "lazy"; img.decoding = "async";
        b.appendChild(img);
        b.addEventListener("click", function () { openLightbox(f); });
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
        video.controls = true; video.preload = "none"; video.playsInline = true;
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
  function openLightbox(f) {
    lastFocus = document.activeElement;
    $("lbImg").src = f.src; $("lbImg").alt = f.caption || "";
    var cap = $("lbCap"); clear(cap);
    cap.appendChild(document.createTextNode((f.caption ? f.caption + ". " : "") + (f.credit || "") + " "));
    if (f.link) cap.appendChild(link(f.link, "View article"));
    lb.hidden = false; document.body.style.overflow = "hidden";
    $("lbClose").focus();
  }
  function closeLightbox() {
    lb.hidden = true; document.body.style.overflow = ""; $("lbImg").removeAttribute("src");
    if (lastFocus) lastFocus.focus();
  }
  $("lbClose").addEventListener("click", closeLightbox);
  lb.addEventListener("click", function (e) { if (e.target === lb) closeLightbox(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !lb.hidden) closeLightbox(); });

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

  /* nav */
  var nav = $("nav"), menu = $("menu"), navlinks = $("navlinks");
  function onScroll() { nav.classList.toggle("solid", window.scrollY > 40); }
  window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  menu.addEventListener("click", function () {
    var open = menu.getAttribute("aria-expanded") !== "true";
    menu.setAttribute("aria-expanded", String(open));
    navlinks.classList.toggle("show", open);
  });
  navlinks.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { menu.setAttribute("aria-expanded", "false"); navlinks.classList.remove("show"); }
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

  if (window.DAS) window.DAS.init(reduce);
})();
