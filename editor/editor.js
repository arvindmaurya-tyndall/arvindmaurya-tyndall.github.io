/* Local content editor. Edits window.SITE_CONTENT and downloads a new content.js. */
(function () {
  "use strict";
  var data = window.SITE_CONTENT ? JSON.parse(JSON.stringify(window.SITE_CONTENT)) : null;
  var form = document.getElementById("form"), toc = document.getElementById("toc"), statusEl = document.getElementById("status");
  var LONG = /summary|intro|text|caption|credit|note|title|authors|inventors|venue/i;
  var HELP = {
    site: "Name, role and the short introduction at the top of the page. The photo path is relative to the site folder, for example figures/arvind.jpg.",
    das: "Text for the distributed acoustic sensing section.",
    related: "Research area: DOIs of journal or proceedings records, exact titles for records without a DOI, or patent:NUMBER. Shown as Related work beside the demos.",
    collaborations: "Labs from the affiliations on joint papers. url links the lab name; scholar links each person (https:// only).",
    research: "Research areas. demo can be vernier, acoustic, minnaert, profile, pulse, vortex, traffic, or several separated by commas, or empty. Only add figures you have the right to reuse, and fill in the credit line.",
    journals: "Dates use YYYY-MM or YYYY. The list is sorted by date automatically, so new entries can go anywhere. Use † after a name for equal contribution.",
    proceedings: "Dates use YYYY-MM or YYYY. Leave doi empty if there is none.",
    presentations: "type is shown as a tag, for example Oral or Poster.",
    patents: "Application number and status (for example Published or Granted).",
    contact: "Email is split into two parts so it is not stored as plain text on the page. Links must start with https://."
  };

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function flash(msg) { statusEl.textContent = msg; statusEl.classList.add("show"); clearTimeout(flash.t); flash.t = setTimeout(function () { statusEl.classList.remove("show"); }, 2200); }
  function blank(v) {
    if (Array.isArray(v)) return [];
    if (v && typeof v === "object") { var o = {}; Object.keys(v).forEach(function (k) { o[k] = blank(v[k]); }); return o; }
    return typeof v === "number" ? 0 : "";
  }
  function labelOf(o) { return o.title || o.label || o.name || o.src || ""; }

  function input(obj, key, labelText) {
    var wrap = el("label", "field"), v = obj[key];
    wrap.appendChild(el("span", null, labelText));
    var long = typeof v === "string" && (v.length > 70 || LONG.test(key));
    var f = el(long ? "textarea" : "input");
    if (!long) f.type = "text";
    f.value = v == null ? "" : String(v);
    if (long) f.rows = Math.min(8, Math.max(2, Math.ceil(f.value.length / 90)));
    f.addEventListener("input", function () { obj[key] = typeof v === "number" ? Number(f.value) : f.value; });
    wrap.appendChild(f);
    return wrap;
  }

  function stringList(arr, labelText) {
    var box = el("div", "sub");
    box.appendChild(el("div", "label", labelText));
    arr.forEach(function (s, i) {
      var row = el("div", "card-h");
      var f = el("input"); f.type = "text"; f.value = s;
      f.addEventListener("input", function () { arr[i] = f.value; });
      var del = el("button", null, "Remove"); del.type = "button"; del.className = "del";
      del.addEventListener("click", function () { arr.splice(i, 1); render(); });
      var tools = el("div", "tools"); tools.appendChild(del);
      row.appendChild(f); row.appendChild(tools); box.appendChild(row);
    });
    var add = el("button", "add", "+ Add"); add.type = "button";
    add.addEventListener("click", function () { arr.push(""); render(); });
    box.appendChild(add);
    return box;
  }

  function objectList(arr, labelText, template) {
    var box = el("div");
    if (labelText) box.appendChild(el("div", "label", labelText));
    arr.forEach(function (item, i) {
      var card = el("div", "card");
      var h = el("div", "card-h");
      h.appendChild(el("strong", null, (i + 1) + ". " + (labelOf(item) || "New entry")));
      var tools = el("div", "tools");
      [["↑", function () { if (i > 0) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); render(); } }],
       ["↓", function () { if (i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); render(); } }],
       ["Remove", function () { if (confirm("Remove this entry?")) { arr.splice(i, 1); render(); } }]].forEach(function (b) {
        var btn = el("button", b[0] === "Remove" ? "del" : null, b[0]); btn.type = "button";
        btn.setAttribute("aria-label", b[0] === "↑" ? "Move up" : b[0] === "↓" ? "Move down" : "Remove");
        btn.addEventListener("click", b[1]); tools.appendChild(btn);
      });
      h.appendChild(tools); card.appendChild(h);
      fields(item, card);
      box.appendChild(card);
    });
    var add = el("button", "add", "+ Add entry"); add.type = "button";
    add.addEventListener("click", function () { arr.unshift(blank(template || arr[0] || { title: "" })); render(); flash("Blank entry added at the top"); });
    box.appendChild(add);
    return box;
  }

  function fields(obj, parent) {
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (Array.isArray(v)) {
        var isObj = v.length ? typeof v[0] === "object" : /figures|links|steps/.test(k);
        var sub = el("div", "sub");
        if (isObj) sub.appendChild(objectList(v, k, k === "figures" ? { src: "", caption: "", credit: "", link: "" } : k === "links" ? { label: "", url: "" } : k === "steps" ? { title: "", text: "" } : null));
        else sub.appendChild(stringList(v, k));
        parent.appendChild(sub);
      } else if (v && typeof v === "object") {
        var s = el("div", "sub"); s.appendChild(el("div", "label", k)); fields(v, s); parent.appendChild(s);
      } else {
        parent.appendChild(input(obj, k, k));
      }
    });
  }

  function render() {
    var y = window.scrollY;
    while (form.firstChild) form.removeChild(form.firstChild);
    while (toc.firstChild) toc.removeChild(toc.firstChild);
    if (!data) { form.appendChild(el("p", "hint", "Could not load content.js. Use “Open content.js” to choose the file from docs/assets/js/.")); return; }
    Object.keys(data).forEach(function (k) {
      var sec = el("section", "top"); sec.id = "s-" + k;
      sec.appendChild(el("h2", null, k));
      if (HELP[k]) sec.appendChild(el("p", "hint", HELP[k]));
      var v = data[k];
      if (Array.isArray(v)) sec.appendChild(objectList(v, "", null));
      else fields(v, sec);
      form.appendChild(sec);
      var a = el("a", null, k); a.href = "#s-" + k; toc.appendChild(a);
    });
    window.scrollTo(0, y);
  }

  function validate() {
    var bad = [];
    JSON.stringify(data, function (k, v) {
      if ((k === "url" || k === "link" || k === "scholar") && v && !/^https:\/\//i.test(v)) bad.push(v);
      return v;
    });
    return bad;
  }

  document.getElementById("save").addEventListener("click", function () {
    if (!data) return;
    var bad = validate();
    if (bad.length && !confirm("These links do not start with https:// and will be hidden on the site:\n\n" + bad.join("\n") + "\n\nDownload anyway?")) return;
    var out = "window.SITE_CONTENT = " + JSON.stringify(data, null, 1) + ";\n";
    var blob = new Blob([out], { type: "text/javascript" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "content.js";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    flash("Saved. Replace docs/assets/js/content.js with the downloaded file.");
  });

  document.getElementById("file").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var s = String(r.result), i = s.indexOf("{"), j = s.lastIndexOf("}");
        data = JSON.parse(s.slice(i, j + 1)); render(); flash("Loaded " + f.name);
      } catch (err) { alert("That file could not be read as content.js."); }
    };
    r.readAsText(f);
  });

  render();
})();
