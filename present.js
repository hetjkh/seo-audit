/* Presentation mode for the NewSmart deck.
   - Default when opening index.html. Use ?scroll for the plain scrolling page, ?export for the exporter.
   - Keys: → ␣ PgDn Enter = next · ← PgUp Backspace = previous · Home/End · G overview · F fullscreen · A autoplay
   - Per-slide animation: page transition + light sweep, split-text titles, staggered reveals,
     count-up numbers, growing bars, drawing rings, floating accents, top progress bar.            */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search);
  if (q.has("export") || q.has("scroll")) return;

  var root = document.documentElement;
  root.classList.add("present");

  var slides = [].slice.call(document.querySelectorAll(".slide"));
  var N = slides.length;
  var W = 1280, H = 720;

  /* ---------- build stage ---------- */
  var stage = document.createElement("div"); stage.id = "stage";
  var deck = document.createElement("div"); deck.id = "deck";
  var wipe = document.createElement("div"); wipe.id = "wipe";
  slides[0].parentNode.insertBefore(stage, slides[0]);
  stage.appendChild(deck);
  slides.forEach(function (s) { deck.appendChild(s); });
  deck.appendChild(wipe);

  var prog = document.createElement("div"); prog.id = "prog"; document.body.appendChild(prog);

  var hud = document.createElement("div"); hud.id = "hud";
  var ticks = slides.map(function (s, i) {
    return '<button class="tick" data-i="' + i + '" aria-label="Slide ' + (i + 1) + ": " + (s.dataset.title || "") + '"><i></i></button>';
  }).join("");
  hud.innerHTML =
    '<button class="hb" id="hPrev" aria-label="Previous slide"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>' +
    '<div class="hmid"><div class="hticks">' + ticks + '</div><div class="hrow"><span id="hTitle"></span><span id="hCount"></span></div></div>' +
    '<button class="hb" id="hNext" aria-label="Next slide"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>' +
    '<span class="hsep"></span>' +
    '<button class="hb" id="hAuto" aria-label="Autoplay (A)" title="Autoplay (A)"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button>' +
    '<button class="hb" id="hGrid" aria-label="Overview (G)" title="Overview (G)"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/></svg></button>' +
    '<button class="hb" id="hFull" aria-label="Fullscreen (F)" title="Fullscreen (F)"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>';
  document.body.appendChild(hud);
  var hint = document.createElement("div"); hint.id = "hint";
  hint.textContent = "← → to navigate  ·  F fullscreen  ·  G overview  ·  A autoplay";
  document.body.appendChild(hint);

  /* ---------- scaling ---------- */
  function fit() {
    var full = !!document.fullscreenElement;
    var m = full ? 0 : 28;
    var s = Math.min((window.innerWidth - m * 2) / W, (window.innerHeight - m * 2) / H);
    deck.style.setProperty("--s", s);
  }
  window.addEventListener("resize", fit);
  document.addEventListener("fullscreenchange", function () { root.classList.toggle("fs", !!document.fullscreenElement); fit(); });
  fit();

  /* ---------- prepare per-slide animation targets ---------- */
  var counters = new Map(); // slide -> [{node, pre, val, dec, suf, comma, start}]

  function mark(el, cls, delay) {
    if (!el || el.__rv) return;
    el.__rv = true;
    cls.split(" ").forEach(function (c) { el.classList.add(c); });
    el.style.setProperty("--d", delay.toFixed(2) + "s");
  }

  function splitChars(el, delay) {
    if (!el || el.children.length) { mark(el, "rv", delay); return; }
    var text = el.textContent;
    el.setAttribute("aria-label", text);
    el.textContent = "";
    var i = 0;
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(" ")); return; }
      var w = document.createElement("span"); w.className = "stw"; w.setAttribute("aria-hidden", "true");
      part.split("").forEach(function (ch) {
        var c = document.createElement("span"); c.className = "stc"; c.textContent = ch;
        c.style.setProperty("--i", i++);
        w.appendChild(c);
      });
      el.appendChild(w);
    });
    el.style.setProperty("--d", delay.toFixed(2) + "s");
    el.classList.add("stx");
  }

  var CHILD = "li, tbody > tr, figure, .tiles > div, .t8 > div, .hw > div, .prow, .gap, .qrow, .kb, .kpanel, .float, .browser, .chip, .oplat";
  var NUM = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(\D*)$/;

  function prep(slide) {
    var hdr = slide.querySelector(".hdr");
    if (hdr) {
      mark(hdr.querySelector(".eb"), "rv rv-left", 0.2);
      splitChars(hdr.querySelector("h2"), 0.3);
      mark(hdr.querySelector("p"), "rv", 0.62);
    }
    var h1 = slide.querySelector("h1");
    if (h1) mark(h1, "rv rv-title", 0.35);

    var body = slide.querySelector(".body");
    if (!body) return;
    var list = [];
    var cells = [].slice.call(body.querySelectorAll(".c"));
    cells.forEach(function (c, k) {
      var cd = Math.min(0.4 + k * 0.07, 1.15);
      mark(c, "rv-fade", cd);
      var j = 0;
      [].slice.call(c.querySelectorAll(CHILD)).forEach(function (el) {
        if (el.__rv) return;
        mark(el, "rv", cd + 0.18 + Math.min(j, 14) * 0.06);
        j++;
      });
      [].slice.call(c.querySelectorAll(".onode, .ocore")).forEach(function (el, n) { el.__rv = false; mark(el, "rv-pop", cd + 0.25 + n * 0.12); });
      [].slice.call(c.querySelectorAll(".bar i, .ub .tr i, .kt i, .hb .tr i, .split, .tbl .tr i")).forEach(function (el, n) { el.__rv = false; mark(el, "rv-wipe", cd + 0.45 + n * 0.05); });
      [].slice.call(c.querySelectorAll(".ring .val, .donut circle:not(.trk)")).forEach(function (el, n) { el.__rv = false; el.classList.add("rv-draw"); el.style.setProperty("--d", (cd + 0.4 + n * 0.1).toFixed(2) + "s"); });
      [].slice.call(c.querySelectorAll(".big, .huge, .kn2, .ring .num, .donut .num")).forEach(function (el) {
        for (var n = el.firstChild; n; n = n.nextSibling) {
          if (n.nodeType !== 3) continue;
          var m = NUM.exec(n.nodeValue.trim());
          if (!m) break;
          if (/^0\d/.test(m[2])) break; // leading zero ids like 01
          var dec = (m[2].split(".")[1] || "").length;
          list.push({ node: n, pre: m[1], val: parseFloat(m[2].replace(/,/g, "")), dec: dec, suf: m[3], comma: m[2].indexOf(",") > -1, ws: n.nodeValue.match(/^\s*/)[0], we: n.nodeValue.match(/\s*$/)[0], start: cd + 0.35 });
          break;
        }
      });
    });
    counters.set(slide, list);
  }

  function fmt(c, v) {
    var s = c.dec ? v.toFixed(c.dec) : String(Math.round(v));
    if (c.comma) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: c.dec, maximumFractionDigits: c.dec });
    return c.ws + c.pre + s + c.suf + c.we;
  }
  function setCounters(slide, final) {
    (counters.get(slide) || []).forEach(function (c) { c.token = (c.token || 0) + 1; c.node.nodeValue = fmt(c, final ? c.val : 0); });
  }
  function runCounters(slide) {
    (counters.get(slide) || []).forEach(function (c) {
      var token = c.token = (c.token || 0) + 1;
      c.node.nodeValue = fmt(c, 0);
      setTimeout(function () {
        var t0 = performance.now(), dur = 1300;
        (function step(now) {
          if (c.token !== token) return;
          var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          c.node.nodeValue = fmt(c, c.val * e);
          if (p < 1) requestAnimationFrame(step); else c.node.nodeValue = fmt(c, c.val);
        })(t0);
      }, c.start * 1000);
    });
  }

  slides.forEach(function (s) { prep(s); setCounters(s, false); });

  /* ---------- navigation ---------- */
  var cur = -1, overview = false, outTimers = new Map(), inTimer = null;
  var hTitle = document.getElementById("hTitle"), hCount = document.getElementById("hCount");
  var tickEls = [].slice.call(hud.querySelectorAll(".tick"));

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function go(i, opts) {
    opts = opts || {};
    i = Math.max(0, Math.min(N - 1, i));
    if (i === cur && !opts.force) return;
    var dir = i >= cur ? 1 : -1, first = cur < 0;
    cur = i;
    slides.forEach(function (s, k) {
      s.classList.toggle("is-active", k === cur);
      s.classList.toggle("is-before", k < cur);
      s.classList.toggle("is-after", k > cur);
      if (k !== cur && s.classList.contains("in") && !outTimers.has(s)) {
        outTimers.set(s, setTimeout(function () {
          outTimers.delete(s);
          if (!s.classList.contains("is-active")) { s.classList.remove("in"); setCounters(s, false); }
        }, 1000));
      }
    });
    var act = slides[cur];
    if (outTimers.has(act)) { clearTimeout(outTimers.get(act)); outTimers.delete(act); }
    if (!overview) {
      if (!first) {
        wipe.classList.remove("go", "back"); void wipe.offsetWidth;
        wipe.classList.add("go"); if (dir < 0) wipe.classList.add("back");
      }
      act.classList.remove("in"); setCounters(act, false);
      clearTimeout(inTimer);
      inTimer = setTimeout(function () { void act.offsetWidth; act.classList.add("in"); runCounters(act); }, first ? 150 : 330);
    }
    prog.style.width = ((cur + 1) / N * 100) + "%";
    hTitle.textContent = pad(cur + 1) + "  " + (act.dataset.title || "");
    hCount.textContent = pad(cur + 1) + " / " + pad(N);
    tickEls.forEach(function (t, k) { t.classList.toggle("on", k === cur); t.classList.toggle("done", k < cur); });
    if (history.replaceState) history.replaceState(null, "", "#" + (cur + 1));
  }
  function next() { go(cur + 1); }
  function prev() { go(cur - 1); }

  /* ---------- overview ---------- */
  function setOverview(on) {
    overview = on;
    root.classList.toggle("overview", on);
    if (on) {
      clearTimeout(inTimer);
      slides.forEach(function (s) { s.classList.add("in"); setCounters(s, true); });
      var a = slides[cur]; setTimeout(function () { a.scrollIntoView({ block: "center", inline: "center" }); }, 30);
    } else {
      slides.forEach(function (s) { if (s !== slides[cur]) { s.classList.remove("in"); setCounters(s, false); } });
      go(cur, { force: true });
    }
  }

  /* ---------- autoplay ---------- */
  var auto = null;
  function setAuto(on) {
    clearInterval(auto); auto = null;
    root.classList.toggle("autoplay", on);
    if (on) auto = setInterval(function () { if (cur >= N - 1) setAuto(false); else next(); }, 9000);
  }

  function fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (root.requestFullscreen) root.requestFullscreen().catch(function () {});
  }

  /* ---------- input ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === "ArrowRight" || k === "PageDown" || k === " " || k === "Enter" || k === "ArrowDown") { e.preventDefault(); if (overview) return; next(); }
    else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace" || k === "ArrowUp") { e.preventDefault(); if (overview) return; prev(); }
    else if (k === "Home") go(0);
    else if (k === "End") go(N - 1);
    else if (k === "g" || k === "G" || k === "o" || k === "O") setOverview(!overview);
    else if (k === "Escape") { if (overview) setOverview(false); }
    else if (k === "f" || k === "F") fullscreen();
    else if (k === "a" || k === "A") setAuto(!auto);
    else return;
    wake();
  });

  stage.addEventListener("click", function (e) {
    if (e.target.closest("a")) return;
    if (overview) {
      var s = e.target.closest(".slide");
      if (s) { cur = slides.indexOf(s); setOverview(false); }
      return;
    }
    var x = e.clientX / window.innerWidth;
    if (x < 0.3) prev(); else next();
  });

  var wheelLock = 0;
  window.addEventListener("wheel", function (e) {
    if (overview) return;
    var now = Date.now();
    if (now < wheelLock || Math.abs(e.deltaY) < 30) return;
    wheelLock = now + 900;
    if (e.deltaY > 0) next(); else prev();
  }, { passive: true });

  var tx = null;
  window.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; }, { passive: true });
  window.addEventListener("touchend", function (e) {
    if (tx === null || overview) return;
    var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 50) { if (dx < 0) next(); else prev(); }
  }, { passive: true });

  hud.addEventListener("click", function (e) {
    e.stopPropagation();
    var t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("tick")) { if (overview) setOverview(false); go(+t.dataset.i); }
    else if (t.id === "hPrev") prev();
    else if (t.id === "hNext") next();
    else if (t.id === "hGrid") setOverview(!overview);
    else if (t.id === "hFull") fullscreen();
    else if (t.id === "hAuto") setAuto(!auto);
  });

  /* ---------- HUD idle hide ---------- */
  var idle = null;
  function wake() {
    root.classList.remove("idle");
    clearTimeout(idle);
    idle = setTimeout(function () { if (!overview) root.classList.add("idle"); }, 2800);
  }
  window.addEventListener("mousemove", wake);
  window.addEventListener("mousedown", wake);
  wake();
  setTimeout(function () { hint.classList.add("gone"); }, 6500);

  /* ---------- printing from present mode: show everything in its final state ---------- */
  window.addEventListener("beforeprint", function () {
    slides.forEach(function (s) { s.classList.add("in"); setCounters(s, true); });
  });
  window.addEventListener("afterprint", function () {
    slides.forEach(function (s) { if (!overview && s !== slides[cur]) { s.classList.remove("in"); setCounters(s, false); } });
  });

  window.addEventListener("hashchange", function () {
    var n = parseInt((location.hash || "").replace("#", ""), 10);
    if (!isNaN(n) && n - 1 !== cur) { if (overview) setOverview(false); go(n - 1); }
  });

  /* ---------- start ---------- */
  var start = parseInt((location.hash || "").replace("#", ""), 10);
  var startAt = isNaN(start) ? 0 : start - 1;
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { go(startAt); });
})();
