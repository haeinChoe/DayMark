(function () {
  "use strict";

  var S = window.STRINGS;
  var SAMPLE = window.SAMPLE;
  var V = window.VARIANT;
  var TODAY = SAMPLE.today.date;
  var LENS = ["oneLine", "threeLines", "page"];
  var FORMATS = {
    fullPage: { len: "page", lines: 17, newLine: true, lh: 34, font: 17, small: false },
    threeLines: { len: "threeLines", lines: 3, newLine: true, lh: 56, font: 16, small: false, tracking: -0.6 },
    weekly: { len: "threeLines", lines: 7, newLine: false, lh: 26, font: 16, small: false },
    multiYear: { len: "threeLines", lines: 9, newLine: false, lh: 28, font: 16, small: true }
  };
  var SCREENS = { s1: 1, s3: 1, s7: 1, s8: 1, s9: 1 };

  /* ---------- 문구, 날짜 ---------- */

  function t(key, vars) {
    var item = S[key];
    if (!item) return "[" + key + "]";
    return item.text.replace(/\{(\w+)\}/g, function (all, name) {
      return vars && vars[name] !== undefined ? String(vars[name]) : all;
    });
  }

  function toDate(iso) {
    var p = iso.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function toIso(d) {
    function two(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  }

  function fmtDate(iso) {
    var d = toDate(iso);
    var weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "long" }).format(d);
    return t("common.any.date", { month: d.getMonth() + 1, day: d.getDate(), weekday: weekday });
  }

  function lenName(len) { return t("common.length." + len); }

  /* ---------- DOM ---------- */

  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.indexOf("on") === 0) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }

  function add(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (c) { add(el, c); });
    else el.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }

  function btn(label, onClick, o) {
    o = o || {};
    return h("button", {
      type: "button",
      class: "btn " + (o.cls || ""),
      "data-fk": o.fk || label,
      "aria-label": o.aria,
      "aria-disabled": o.disabled ? "true" : null,
      onclick: function () { if (this.getAttribute("aria-disabled") !== "true") onClick(); }
    }, o.content || label);
  }

  /* ---------- 상태 ---------- */

  var store, nav, seq, timers, pendingFocus;

  var SVG_PHOTO = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">' +
    '<rect width="400" height="400" fill="#c3ccd1"/><circle cx="290" cy="110" r="40" fill="#eef1ec"/>' +
    '<path d="M0 300L120 180L220 280L290 220L400 320V400H0Z" fill="#66736e"/></svg>');

  function clone(x) { return JSON.parse(JSON.stringify(x)); }

  function newDay(date) {
    return { date: date, memos: [], diary: null, gen: null, fail: null, noSentence: false, regenFail: null, load: null, sourceFailed: false };
  }

  function day(date) {
    if (!store.days[date]) store.days[date] = newDay(date);
    return store.days[date];
  }

  function sampleMemo(date, m) {
    var photos = [];
    for (var i = 0; i < (m.photoCount || 0); i++) photos.push({ url: SVG_PHOTO, broken: false });
    return { id: m.id, time: m.time, text: m.text, photos: photos, late: false };
  }

  function reset() {
    (timers || []).forEach(clearTimeout);
    timers = [];
    seq = 0;
    store = { days: {}, format: null, everHad: true, firstDate: null, drafts: {}, copyPos: {}, clock: 22 * 60 + 15 };
    day(TODAY).memos = SAMPLE.today.memos.map(function (m) { return sampleMemo(TODAY, m); });
    SAMPLE.pastDays.forEach(function (p) {
      var d = day(p.date);
      d.memos = p.memos.map(function (m) { return sampleMemo(p.date, m); });
      if (p.diary) d.diary = makeDiary(p.date, d.memos, null);
      if (!store.firstDate || p.date < store.firstDate) store.firstDate = p.date;
    });
    nav = [{ n: "s1", date: TODAY }];
    pendingFocus = null;
  }

  function textMemos(d) {
    return d.memos.filter(function (m) { return m.text.trim() !== ""; });
  }

  function sorted(memos) {
    return memos.slice().sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : 0; });
  }

  function findMemo(d, id) {
    return d.memos.filter(function (m) { return m.id === id; })[0] || null;
  }

  /* ---------- 일기 만들기 (미리 써 둔 예시) ---------- */

  function norm(text) { return text.replace(/[\s\p{P}\p{S}]/gu, ""); }

  function signature(m) {
    return m.text + "|" + m.photos.map(function (p) { return p.url.length; }).join(",");
  }

  function makeDiary(date, memos, previous) {
    var input = sorted(memos.filter(function (m) { return m.text.trim() !== ""; }));
    var past = SAMPLE.pastDays.filter(function (p) { return p.date === date; })[0];
    var sampleMemos = date === TODAY ? SAMPLE.today.memos.concat([SAMPLE.today.fourthMemo]) : (past && past.diary ? past.memos : []);
    var map = {};
    var used = {};
    sampleMemos.forEach(function (sm) {
      var hit = input.filter(function (m) { return !used[m.id] && norm(m.text) === norm(sm.text); })[0];
      if (hit) { map[sm.id] = hit.id; used[hit.id] = true; }
    });
    var version = null;
    if (date === TODAY) version = SAMPLE.today.versions[map[SAMPLE.today.fourthMemo.id] ? "four" : "three"][V];
    else if (past && past.diary) version = past.diary[V];

    function allHere(x) { return x.memos.every(function (id) { return map[id]; }); }
    function order(ids) {
      return Math.min.apply(null, ids.map(function (id) {
        for (var i = 0; i < input.length; i++) if (input[i].id === id) return i;
        return input.length;
      }));
    }

    var sentences = {};
    var count = 0;
    LENS.forEach(function (len) {
      var list = [];
      var covered = {};
      (version ? version[len] : []).filter(allHere).forEach(function (s) {
        var ids = s.memos.map(function (id) { covered[map[id]] = true; return map[id]; });
        list.push({ text: s.text, memos: ids, interpreted: s.interpreted, basis: s.basis.slice() });
      });
      input.forEach(function (m) {
        if (!covered[m.id] && norm(m.text) !== "") list.push({ text: m.text, memos: [m.id], interpreted: false, basis: [] });
      });
      list.sort(function (a, b) { return order(a.memos) - order(b.memos); });
      list.forEach(function (s) {
        s.id = "s" + (++seq);
        s.orig = s.text;
        s.edited = false;
        s.removed = false;
      });
      count += list.length;
      sentences[len] = list;
    });
    if (!count) return null;

    var answered = previous ? previous.questions.filter(function (q) { return q.answer; }) : [];
    var questions = (version ? version.questions : []).filter(allHere).filter(function (q) {
      return !answered.some(function (a) { return a.id === q.id || a.text === q.text; });
    }).map(function (q) {
      return { id: q.id, text: q.text, answer: "" };
    });

    var known = {};
    memos.forEach(function (m) { known[m.id] = signature(m); });
    return {
      sentences: sentences,
      questions: answered.concat(questions),
      snapshot: clone(input),
      known: known,
      keptSig: null,
      len: previous ? previous.len : "threeLines",
      showSources: false
    };
  }

  function changes(d) {
    var r = { added: [], edited: [], deleted: [] };
    var diary = d.diary;
    d.memos.forEach(function (m) {
      if (diary.known[m.id] === undefined) r.added.push(m.id);
      else if (diary.known[m.id] !== signature(m)) r.edited.push(m.id);
    });
    Object.keys(diary.known).forEach(function (id) {
      if (!findMemo(d, id)) r.deleted.push(id);
    });
    r.total = r.added.length + r.edited.length + r.deleted.length;
    r.sig = JSON.stringify([r.added, r.edited.map(function (id) { return signature(findMemo(d, id)); }), r.edited, r.deleted]);
    return r;
  }

  function snap(diary, id) {
    return diary.snapshot.filter(function (m) { return m.id === id; })[0];
  }

  function sourceState(d, s) {
    var r = { deleted: false, changed: false };
    s.memos.forEach(function (id) {
      var now = findMemo(d, id);
      if (!now) r.deleted = true;
      else if (now.text !== snap(d.diary, id).text) r.changed = true;
    });
    return r;
  }

  function active(diary, len) {
    return diary.sentences[len].filter(function (s) { return !s.removed; });
  }

  function answers(diary) {
    return diary.questions.filter(function (q) { return q.answer; });
  }

  function status(date) {
    var d = day(date);
    if (d.gen) return d.gen.kind === "first" ? "generating" : "regenerating";
    if (d.diary) {
      if (!textMemos(d).length) return "diaryOnly";
      return changes(d).total ? "changed" : "hasDiary";
    }
    if (d.fail) return "failed";
    if (d.noSentence) return "noSentence";
    if (textMemos(d).length) return "memo";
    if (d.memos.length) return "photo";
    if (date === TODAY) return store.everHad ? "todayEmpty" : "first";
    return "noRecord";
  }

  /* ---------- 이동 ---------- */

  function top() { return nav[nav.length - 1]; }

  function focusedKey() {
    var a = document.activeElement;
    return a && a.getAttribute ? a.getAttribute("data-fk") : null;
  }

  function push(layer) {
    layer.opener = focusedKey();
    layer.fresh = true;
    nav.push(layer);
    try { history.pushState({ daymark: nav.length }, ""); } catch (e) { /* 기록을 못 남겨도 화면의 뒤로는 동작한다 */ }
    render();
  }

  function close() {
    var layer = nav.pop();
    if (layer.onClose) layer.onClose(layer);
    pendingFocus = layer.opener;
    return layer;
  }

  function back() {
    if (nav.length < 2) return;
    close();
    render();
  }

  window.addEventListener("popstate", function () {
    if (nav.length > 1) back();
    else history.back();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.length > 1) { e.preventDefault(); back(); }
  });

  /* ---------- 틀 ---------- */

  var phone = document.getElementById("phone");
  var stage = h("div", { class: "stage" });
  var live = h("div", { class: "sr", "aria-live": "polite", role: "status" });
  var filePicker = h("input", { type: "file", accept: "image/*", class: "sr", tabindex: "-1", "aria-label": t("S2.empty.addPhoto"), onchange: onFile });
  add(phone, [stage, live, filePicker]);

  function announce(msg) {
    live.textContent = "";
    setTimeout(function () { live.textContent = msg; }, 40);
  }

  function render() {
    var active_ = document.activeElement;
    var keep = focusedKey();
    var sel = active_ && active_.tagName === "TEXTAREA" ? [active_.selectionStart, active_.selectionEnd] : null;
    nav.forEach(function (l) {
      var sc = l.el && l.el.isConnected ? l.el.querySelector(".scroll") : null;
      if (sc) l.scrollTop = sc.scrollTop;
    });

    var base = 0;
    nav.forEach(function (l, i) { if (SCREENS[l.n]) base = i; });
    stage.textContent = "";
    for (var i = base; i < nav.length; i++) {
      var l = nav[i];
      l.el = VIEWS[l.n](l);
      if (i < nav.length - 1) l.el.setAttribute("inert", "");
      stage.appendChild(l.el);
    }
    for (var j = base; j < nav.length; j++) {
      var sc = nav[j].el.querySelector(".scroll");
      if (sc && nav[j].scrollTop) sc.scrollTop = nav[j].scrollTop;
    }

    var cur = top();
    var target = null;
    var wanted = pendingFocus || (cur.fresh ? null : keep);
    if (wanted) {
      target = Array.prototype.filter.call(cur.el.querySelectorAll("[data-fk]"), function (n) {
        return n.getAttribute("data-fk") === wanted;
      })[0] || null;
    }
    if (!target && (cur.fresh || pendingFocus || keep)) {
      target = cur.el.querySelector("[data-autofocus]") || cur.el.querySelector("h1, h2");
    }
    if (target) {
      target.focus({ preventScroll: true });
      if (sel && target.tagName === "TEXTAREA") target.setSelectionRange(sel[0], sel[1]);
    }
    if (cur.scrollTo) {
      var mark = cur.el.querySelector(cur.scrollTo);
      var box = cur.el.querySelector(".scroll");
      if (mark && box) {
        var delta = mark.getBoundingClientRect().top - box.getBoundingClientRect().top;
        if (delta < 0 || delta > box.clientHeight - 80) {
          box.scrollTop += delta - (cur.scrollAt ? box.clientHeight * cur.scrollAt : 60);
        }
      }
      cur.scrollTo = null;
      cur.scrollAt = null;
    }
    nav.forEach(function (x, i) { if (i >= base && x.n === "s7") syncCurrent(x.el, x); });
    cur.fresh = false;
    pendingFocus = null;
  }

  function header(title, o) {
    o = o || {};
    return h("header", { class: "head" + (o.back ? " has-back" : "") + (o.cls ? " " + o.cls : "") },
      o.back ? btn(t("common.any.back.a11y"), back, { cls: "icon", aria: t("common.any.back.a11y"), content: "←", fk: "back" }) : null,
      h("div", { class: "grow" },
        o.kicker ? h("span", { class: "kicker", text: o.kicker }) : null,
        h("h1", { tabindex: "-1", text: title })),
      o.right);
  }

  function screenEl(l, head, body, bar, extra) {
    var toast = null;
    if (l.toast) {
      toast = h("div", { class: "toast" },
        h("p", { text: l.toast.text }),
        l.toast.more,
        h("div", { class: "row" },
          l.toast.undo ? btn(t("S3.afterRemove.undo"), l.toast.undo, { fk: "undo" }) : null,
          btn(t("common.any.close"), function () { dismissToast(l); }, { fk: "toast-close" })));
    }
    var screen = h("section", { class: "screen " + (extra || "") }, head, h("main", { class: "scroll" }, body), toast);
    add(screen, bar);
    return screen;
  }

  /* 알림을 닫으면 초점을 가까운 문장이나 메모로 보낸다 */
  function dismissToast(l) {
    var key = l.toast.focus ? l.toast.focus() : null;
    if (!key) {
      var first = l.el.querySelector("[data-fk^='sent-'], [data-fk^='memo-']");
      if (first) key = first.getAttribute("data-fk");
    }
    l.toast = null;
    pendingFocus = key;
    if (key) l.scrollTo = "[data-fk='" + key + "']";
    render();
  }

  function nearSentence(list, s) {
    var at = list.indexOf(s);
    var next = list.slice(at + 1).filter(function (x) { return !x.removed; })[0];
    var prev = list.slice(0, at).filter(function (x) { return !x.removed; }).pop();
    var found = next || prev;
    return found ? "sent-" + found.id : null;
  }

  function sheet(l, title, body, actions) {
    var id = "title-" + l.n;
    var overlay = h("div", { class: "overlay", onclick: function (e) { if (e.target === overlay) back(); } },
      h("div", { class: "sheet sheet-" + l.n + (l.fresh ? " enter" : ""), role: "dialog", "aria-modal": "true", "aria-labelledby": id },
        h("div", { class: "top" },
          h("h2", { id: id, tabindex: "-1", text: title }),
          btn(t("common.any.close"), back, { cls: "text", fk: "sheet-close" })),
        h("div", { class: "scroll" }, body),
        actions ? h("div", { class: "bar" }, actions) : null));
    return overlay;
  }

  function dialog(l, title, body, actions) {
    var id = "title-" + l.n;
    return h("div", { class: "overlay center" },
      h("div", { class: "dialog", role: "alertdialog", "aria-modal": "true", "aria-labelledby": id },
        h("h2", { id: id, tabindex: "-1", text: title }),
        body,
        h("div", { class: "row" }, actions)));
  }

  function notice(title, body, actions, bad) {
    return h("div", { class: "notice" + (bad ? " bad" : "") },
      title ? h("h2", { text: title }) : null,
      body,
      actions ? h("div", { class: "row" }, actions) : null);
  }

  function p(text, cls) { return h("p", { class: cls, text: text }); }

  function eraseInfo(d) {
    return [h("h3", { text: t("common.erase.title") }),
      p(t(textMemos(d).length ? "common.erase.body" : "common.erase.bodyNoTextMemo"))];
  }

  function photoButton(memo, photo, label, big) {
    if (photo.broken) {
      return h("div", { class: "photo-fail" },
        h("span", { text: t("S3.photoFailed.body") }),
        btn(t("common.any.retry"), function () { photo.broken = false; render(); }, { fk: "photo-retry-" + memo.id }));
    }
    var idx = memo.photos.indexOf(photo);
    return h("button", {
      type: "button", class: "photo", "data-fk": "photo-" + memo.id + "-" + idx + (big || ""), "aria-label": label,
      onclick: function () { push({ n: "s9", photo: photo, time: memo.time }); }
    }, h("img", { src: photo.url, alt: "" }));
  }

  /* ---------- S1 하루 ---------- */

  function viewS1(l) {
    var d = day(l.date);
    var isToday = l.date === TODAY;
    var st = status(l.date);
    var hasBack = nav.indexOf(l) > 0;
    var head = header(fmtDate(l.date), {
      back: hasBack,
      cls: isToday ? "today" : "",
      kicker: isToday ? t("common.any.today") : null,
      right: isToday && !hasBack ? btn(t("S1.common.pastDays"), function () { push({ n: "s8" }); }, { cls: "text" }) : null
    });

    if (d.load === "loading") return screenEl(l, head, p(t("S1.loading.status"), "blank"), null);
    if (d.load === "failed") {
      return screenEl(l, head, h("div", { class: "blank" },
        h("h2", { text: t("S1.loadFailed.title") }),
        p(t("S1.loadFailed.body")),
        btn(t("common.any.retry"), function () { d.load = null; render(); }, { cls: "primary" })), null);
    }

    var body = [];
    if (st === "first") body.push(h("div", { class: "blank" }, h("h2", { text: t("S1.first.title") }), p(t("S1.first.body"))));
    if (st === "todayEmpty") body.push(h("div", { class: "blank" }, h("h2", { text: t("S1.todayEmpty.title") }), p(t("S1.todayEmpty.body"))));
    if (st === "noRecord") body.push(h("div", { class: "blank" }, h("h2", { text: t("S1.noRecord.title") }), p(t("S1.noRecord.body"))));
    if (st === "failed") body.push(notice(t("S1.generateFailed.title"), p(t("S1.generateFailed.body")), null, true));
    if (st === "noSentence") body.push(notice(t("S1.noSentence.title"), p(t(isToday ? "S1.noSentence.body" : "S1.noSentence.bodyPast")), null, true));
    if (st === "generating") body.push(notice(null, [p(t("S1.generating.status")), h("div", { class: "progress", "aria-hidden": "true" })]));
    if (st === "regenerating") body.push(notice(null, [p(t("S1.regenerating.status")), h("div", { class: "progress", "aria-hidden": "true" })]));
    if (d.regenFail && d.diary) body.push(notice(t("S1.regenerateFailed.title"), p(t("S1.regenerateFailed.body")), null, true));
    if (st === "diaryOnly") body.push(notice(null, p(t("S1.diaryOnly.body"))));

    if (d.memos.length) {
      body.push(h("ul", { class: "ruled memos-list" }, sorted(d.memos).map(function (m) {
        var photos = m.photos.map(function (ph) {
          return photoButton(m, ph, t("S1.common.photo.a11y", { time: m.time }));
        });
        var attrs = { class: "memo-item" + (l.focusMemo === m.id ? " flash" : ""), "data-memo": m.id };
        if (!m.text.trim()) {
          attrs["class"] += " line";
          return h("li", attrs,
            h("div", { class: "gut", text: m.time }),
            h("div", { class: "body" },
              h("div", { class: "row" }, photos),
              m.late ? h("span", { class: "tag", text: t("common.lateEdit.mark") }) : null,
              h("div", {}, btn(t("S2.common.titleEdit"), function () { openMemo(l.date, m.id); },
                { cls: "text", fk: "memo-" + m.id, aria: t("S1.common.editMemo.a11y", { time: m.time }) }))));
        }
        var button = h("button", {
          type: "button", class: "memo-btn", "data-fk": "memo-" + m.id,
          onclick: function () { openMemo(l.date, m.id); }
        },
          h("span", { class: "gut", text: m.time }),
          h("span", { class: "body" },
            h("span", { class: "memo-text", text: m.text }),
            m.late ? [" ", h("span", { class: "tag", text: t("common.lateEdit.mark") })] : null,
            h("span", { class: "sr", text: t("S1.common.editMemo.a11y", { time: m.time }) })));
        return h("li", attrs, button, photos.length ? h("div", { class: "memo-photos" }, photos) : null);
      })));
    }
    if (st === "photo") body.push(p(t("S1.photoOnly.body"), "note"));

    var actions = [];
    var newMemo = function (primary) {
      if (isToday) actions.push(btn(t("S1.common.newMemo"), function () { openMemo(l.date, null); }, { cls: primary ? "primary" : "" }));
    };
    var openDiary = function () { push({ n: "s3", date: l.date }); };
    var photoMemo = d.memos.filter(function (m) { return m.photos.length && !m.text.trim(); })[0];
    var addText = function (key, primary) {
      if (photoMemo) actions.push(btn(t(key), function () { openMemo(l.date, photoMemo.id); }, { cls: primary ? "primary" : "", fk: "add-text" }));
    };

    if (st === "first" || st === "todayEmpty") newMemo(true);
    else if (st === "memo") { newMemo(); actions.push(btn(t("S1.hasMemo.make"), function () { startGen(l.date, "first"); }, { cls: "primary" })); }
    else if (st === "photo") { newMemo(); addText("S1.photoOnly.addText", true); }
    else if (st === "failed") { newMemo(); actions.push(btn(t("common.any.retry"), function () { startGen(l.date, "first"); }, { cls: "primary" })); }    else if (st === "noSentence") { newMemo(); actions.push(btn(t("S1.noSentence.make"), function () { startGen(l.date, "first"); }, { cls: "primary" })); }
    else if (st === "generating") { newMemo(); actions.push(btn(t("S1.generating.open"), openDiary, { cls: "primary" })); }
    else if (st === "regenerating") { newMemo(); actions.push(btn(t("S1.regenerating.viewPrevious"), openDiary, { cls: "primary" })); }
    else if (st === "diaryOnly") { addText("S1.diaryOnly.addText"); newMemo(); actions.push(btn(t("S1.diaryOnly.view"), openDiary, { cls: "primary" })); }
    else if (d.diary) {
      newMemo();
      if (d.regenFail) {
        actions.push(btn(t("common.any.retry"), function () { askRegenerate(l.date); }));
        actions.push(btn(t("S1.regenerateFailed.view"), openDiary, { cls: "primary" }));
      } else actions.push(btn(t("S1.hasDiary.view"), openDiary, { cls: "primary" }));
    }

    if (l.focusMemo) l.scrollTo = l.scrollTo || (l.scrolled ? null : "[data-memo='" + l.focusMemo + "']");
    l.scrolled = true;
    return screenEl(l, head, body, actions.length ? h("div", { class: "bar" }, actions) : null, "memos");
  }

  /* ---------- S2 메모 작성, 수정 ---------- */

  function openMemo(date, id) {
    var d = day(date);
    var memo = id ? findMemo(d, id) : null;
    var key = id || "new";
    var draft = store.drafts[key];
    var layer = {
      n: "s2", date: date, id: id, key: key,
      text: draft ? draft.text : memo ? memo.text : "",
      photos: draft ? draft.photos.slice() : memo ? memo.photos.slice() : [],
      restored: !!draft, onClose: keepDraft
    };
    push(layer);
  }

  function keepDraft(l) {
    if (l.done) return;
    var memo = l.id ? findMemo(day(l.date), l.id) : null;
    var oldText = memo ? memo.text : "";
    var oldPhotos = memo ? memo.photos : [];
    var same = l.text === oldText && l.photos.length === oldPhotos.length &&
      l.photos.every(function (ph, i) { return ph === oldPhotos[i]; });
    var empty = !memo && !l.text.trim() && !l.photos.length;
    if (same || empty) delete store.drafts[l.key];
    else store.drafts[l.key] = { text: l.text, photos: l.photos.slice() };
    l.token = null;
  }

  function canSaveMemo(l) {
    return !l.loading && (l.text.trim() !== "" || l.photos.length > 0);
  }

  function saveMemo(l) {
    var d = day(l.date);
    if (l.id) {
      var m = findMemo(d, l.id);
      var dirty = m.text !== l.text || m.photos.length !== l.photos.length;
      m.text = l.text;
      m.photos = l.photos.slice();
      if (dirty && l.date < TODAY) m.late = true;
    } else {
      var mins = store.clock++;
      var time = ("0" + Math.floor(mins / 60) % 24).slice(-2) + ":" + ("0" + mins % 60).slice(-2);
      d.memos.push({ id: "n" + (++seq), time: time, text: l.text, photos: l.photos.slice(), late: false });
      store.everHad = true;
    }
    d.noSentence = false;
    if (!textMemos(d).length) d.fail = null;
    l.done = true;
    delete store.drafts[l.key];
    back();
  }

  function onFile() {
    var file = filePicker.files[0];
    filePicker.value = "";
    var l = top();
    if (!file || l.n !== "s2") return;
    var token = {};
    l.token = token;
    l.loading = file.name;
    l.failedName = null;
    render();
    var fail = function () {
      if (l.token !== token) return;
      l.loading = null;
      l.failedName = file.name;
      render();
      announce(t("S2.photoFailed.body", { fileName: file.name }));
    };
    var reader = new FileReader();
    reader.onerror = fail;
    reader.onload = function () {
      var img = new Image();
      img.onerror = fail;
      img.onload = function () {
        if (l.token !== token) return;
        l.loading = null;
        l.photos.push({ url: reader.result, broken: false });
        render();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function viewS2(l) {
    var save;
    var input = h("textarea", {
      id: "memo-input", "data-fk": "memo-input", "data-autofocus": true,
      placeholder: t("S2.empty.placeholder"),
      oninput: function () {
        l.text = this.value;
        var ok = canSaveMemo(l);
        save.setAttribute("aria-disabled", ok ? "false" : "true");
        if (ok) save.removeAttribute("aria-label");
        else save.setAttribute("aria-label", t("S2.empty.saveDisabled.a11y"));
      }
    });
    input.value = l.text;
    var can = canSaveMemo(l);
    save = btn(t(l.saveFailed ? "common.any.saveAgain" : "common.any.save"), function () { l.saveFailed = false; saveMemo(l); },
      { cls: "primary", fk: "save", disabled: !can, aria: can ? null : t("S2.empty.saveDisabled.a11y") });

    var body = [
      l.restored ? notice(null, p(t("S2.draft.notice")), btn(t("S2.draft.discard"), function () {
        var memo = l.id ? findMemo(day(l.date), l.id) : null;
        delete store.drafts[l.key];
        l.text = memo ? memo.text : "";
        l.photos = memo ? memo.photos.slice() : [];
        l.restored = false;
        render();
      })) : null,
      l.saveFailed ? notice(null, p(t("S2.saveFailed.body")), null, true) : null,
      l.deleteFailed ? notice(null, p(t("S2.deleteFailed.body")), btn(t("S2.deleteFailed.retry"), function () {
        l.deleteFailed = false;
        removeMemo(l);
      }), true) : null,
      h("div", { class: "field" },
        h("label", { for: "memo-input", class: "sr", text: t("S2.empty.input.a11y") }),
        input),
      h("div", { class: "photos" }, l.photos.map(function (ph, i) {
        return h("div", { class: "stack" },
          h("div", { class: "photo" }, h("img", { src: ph.url, alt: t("S2.writing.photo.a11y") })),
          btn(t("S2.writing.removePhoto.a11y"), function () { l.photos.splice(i, 1); render(); },
            { cls: "text", fk: "remove-photo-" + i, content: t("S2.writing.removePhoto.a11y") }));
      })),
      l.loading ? notice(null, [p(t("S2.photoLoading.status")), h("div", { class: "progress", "aria-hidden": "true" })],
        btn(t("S2.photoLoading.cancel"), function () { l.token = null; l.loading = null; render(); })) : null,
      l.failedName ? notice(null, p(t("S2.photoFailed.body", { fileName: l.failedName })), [
        btn(t("S2.photoFailed.pickAgain"), function () { filePicker.click(); }),
        btn(t("S2.photoFailed.saveWithout"), function () { l.failedName = null; saveMemo(l); },
          { disabled: !canSaveMemo(l) })
      ], true) : null,
      h("div", { class: "row pad" },
        btn(t("S2.empty.addPhoto"), function () { filePicker.click(); }, { fk: "add-photo" }),
        l.id ? btn(t("S2.common.delete"), function () { push({ n: "d1", date: l.date, id: l.id }); }, { cls: "text danger" }) : null)
    ];
    return sheet(l, t(l.id ? "S2.common.titleEdit" : "S2.common.titleNew"), body, save);
  }

  function removeMemo(l) {
    var d = day(l.date);
    d.memos = d.memos.filter(function (m) { return m.id !== l.id; });
    d.noSentence = false;
    if (!textMemos(d).length) d.fail = null;
    delete store.drafts[l.key];
    l.done = true;
    back();
  }

  /* ---------- D1 ---------- */

  function viewD1(l) {
    var d = day(l.date);
    var m = findMemo(d, l.id);
    var body = [
      p(t("D1.common.target", { time: m.time })),
      m.text ? p(m.text, "memo-text") : null,
      m.photos.length ? [
        h("div", { class: "row" }, m.photos.map(function (ph) {
          return h("div", { class: "photo" }, h("img", { src: ph.url, alt: t("S2.writing.photo.a11y") }));
        })),
        p(t("D1.common.photoGone"))
      ] : null,
      d.diary ? p(t("D1.common.diaryKept")) : null,
      d.diary && snap(d.diary, l.id) ? p(t("D1.common.sourceKept")) : null,
      d.gen && d.gen.input.some(function (x) { return x.id === l.id; }) ? p(t("D1.common.inGeneration")) : null
    ];
    return dialog(l, t("D1.common.title"), body, [
      btn(t("common.any.cancel"), back, { fk: "cancel" }),
      btn(t("D1.common.confirm"), function () {
        close();
        removeMemo(top());
      }, { cls: "danger primary" })
    ]);
  }

  /* ---------- 생성 ---------- */

  function startGen(date, kind) {
    var d = day(date);
    if (d.gen || !textMemos(d).length) return;
    var job = { kind: kind, input: clone(textMemos(d)), all: clone(d.memos) };
    d.gen = job;
    d.fail = null;
    d.noSentence = false;
    d.regenFail = null;
    nav.forEach(function (x) { if (x.date === date) x.toast = null; });
    var cur = top();
    if (cur.n === "s3" && cur.date === date) render();
    else push({ n: "s3", date: date });
    announce(t(kind === "first" ? "S3.generating.title" : "S3.regenerating.status"));
    timers.push(setTimeout(function () {
      if (d.gen !== job) return;
      d.gen = null;
      var made = makeDiary(date, job.all, d.diary);
      if (made) {
        if (d.diary) carryDrafts(date, d.diary, made);
        d.diary = made;
        /* 이전 일기의 문장을 가리키는 화면은 닫는다. 옮겨 쓰기와 거기서 연 근거는 보던 일기를 그대로 둔다 */
        nav = nav.filter(function (x) { return !(x.date === date && !x.diary && ["s4", "s5", "s6", "s7q"].indexOf(x.n) >= 0); });
        nav.forEach(function (x) { if (x.date === date) x.toast = null; });
      } else if (kind === "first") d.noSentence = true;
      else d.regenFail = "noSentence";
      render();
      var onCopy = nav.some(function (x) { return x.n === "s7" && x.date === date; });
      if (made) announce(onCopy ? t("S7.common.newDiary") : t("S3.common.title", { date: fmtDate(date) }));
      else announce(t(kind === "first" ? "S3.noSentence.title" : "S3.regenerateFailed.title"));
    }, 1700));
  }

  function lost(d) {
    var r = { edited: 0, removed: 0, deleted: 0 };
    LENS.forEach(function (len) {
      d.diary.sentences[len].forEach(function (s) {
        if (s.edited) r.edited++;
        if (s.removed) r.removed++;
        if (sourceState(d, s).deleted) r.deleted++;
      });
    });
    return r;
  }

  function askRegenerate(date) {
    var r = lost(day(date));
    if (r.edited || r.removed || r.deleted) push({ n: "d2", date: date });
    else startGen(date, "regen");
  }

  /* ---------- S3 일기 ---------- */

  function sourceLabel(d, s) {
    var first = snap(d.diary, s.memos[0]).time;
    if (s.memos.length > 1) {
      return { text: t("common.polished.sourceMore", { time: first, count: s.memos.length - 1 }), aria: t("common.polished.sourceMore.a11y", { time: first, count: s.memos.length - 1 }) };
    }
    return { text: t("common.polished.source", { time: first }), aria: t("common.polished.source.a11y", { time: first }) };
  }

  function sentenceMarks(d, s) {
    var st = sourceState(d, s);
    var out = [];
    var aria = [];
    if (s.edited) {
      out.push(h("span", { class: "src", text: t("common.edited.mark") }));
      aria.push(t("common.edited.mark.a11y"));
    } else {
      var label = sourceLabel(d, s);
      out.push(h("span", { class: "src", text: label.text }));
      aria.push(label.aria);
    }
    if (s.interpreted) {
      out.push(h("span", { class: "tag interp", text: t("common.interpreted.mark") }));
      aria.push(t("common.interpreted.mark.a11y"));
    }
    if (st.changed) {
      out.push(h("span", { class: "tag", text: t("common.sourceChanged.mark") }));
      aria.push(t("common.sourceChanged.mark"));
    }
    if (st.deleted) {
      out.push(h("span", { class: "tag gone", text: t("common.sourceDeleted.mark") }));
      aria.push(t("common.sourceDeleted.mark"));
    }
    return { nodes: out, aria: aria.join(", ") };
  }

  function sourceButton(d, l, len, s) {
    var marks = sentenceMarks(d, s);
    return h("button", {
      type: "button", class: "source", "data-fk": "src-" + s.id, "aria-label": marks.aria,
      onclick: function () { push({ n: "s4", date: l.date, len: len, sid: s.id }); }
    }, marks.nodes);
  }

  function answerButton(l, q) {
    return h("button", {
      type: "button", class: "source", "data-fk": "ans-mark-" + q.id, "aria-label": t("common.answer.mark.a11y"),
      onclick: function () { push({ n: "s4", date: l.date, qid: q.id }); }
    }, h("span", { class: "src", text: t("common.answer.mark") }));
  }

  function lengthSwitch(current, pick) {
    return h("div", { class: "lengths", role: "group", "aria-label": t("common.length.label") }, LENS.map(function (len) {
      return h("button", {
        type: "button", "data-fk": "len-" + len, "aria-pressed": len === current ? "true" : "false",
        onclick: function () { if (len !== current) pick(len); }
      }, lenName(len));
    }));
  }

  function setRemoved(l, s, value) {
    s.removed = value;
    if (!value) {
      l.toast = null;
      pendingFocus = "sent-" + s.id;
      l.scrollTo = "[data-fk='sent-" + s.id + "']";
    }
    render();
    if (!value) announce(t("S3.removed.restored"));
  }

  /* 옮겨 쓰기는 들어올 때의 일기를 끝까지 보인다 */
  function dayFor(l) {
    var d = day(l.date);
    return l.diary ? Object.assign({}, d, { diary: l.diary }) : d;
  }

  /* 답과 고치던 문장의 임시 보관 */
  function answerKey(date, qid) { return "s5:" + date + ":" + qid; }
  function sentenceKey(date, sid) { return "s6:" + date + ":" + sid; }

  function dropDrafts(date) {
    Object.keys(store.drafts).forEach(function (k) {
      if (k.indexOf("s5:" + date + ":") === 0 || k.indexOf("s6:" + date + ":") === 0) delete store.drafts[k];
    });
  }

  function trimEnd(text) { return text.replace(/\s+$/, ""); }

  /* 다시 만든 뒤에도 남는 질문의 임시 답은 둔다. 고치던 문장은 문장이 바뀌므로 버린다 */
  function carryDrafts(date, before, after) {
    var kept = {};
    after.questions.forEach(function (q) {
      var old = before.questions.filter(function (x) { return x.text === q.text; })[0];
      if (!old) return;
      var draft = store.drafts[answerKey(date, old.id)];
      if (draft !== undefined) kept[answerKey(date, q.id)] = draft;
    });
    dropDrafts(date);
    Object.keys(kept).forEach(function (k) { store.drafts[k] = kept[k]; });
  }

  function keepInput(key, text, saved) {
    if (text === saved) delete store.drafts[key];
    else store.drafts[key] = text;
  }

  function keepAnswer(l) {
    var diary = day(l.date).diary;
    if (!l.done && diary) keepInput(answerKey(l.date, l.qid), l.text, findQuestion(day(l.date), l.qid).answer);
  }

  function keepSentence(l) {
    var diary = day(l.date).diary;
    if (!l.done && diary) keepInput(sentenceKey(l.date, l.sid), l.text, findSentence(day(l.date), l.len, l.sid).text);
  }

  function openSentence(date, len, s) {
    var draft = store.drafts[sentenceKey(date, s.id)];
    push({ n: "s6", date: date, len: len, sid: s.id, text: draft !== undefined ? draft : s.text, restored: draft !== undefined, onClose: keepSentence });
  }

  function draftNotice(l, key, saved) {
    if (!l.restored) return null;
    return notice(null, p(t("S2.draft.notice")), btn(t("S2.draft.discard"), function () {
      delete store.drafts[key];
      l.text = saved;
      l.restored = false;
      render();
    }));
  }

  /* 일기가 위에 남도록 원문 제목을 화면 중간 아래에 둔다 */
  function showSourcesBelow(l) {
    l.scrollTo = "[data-sources]";
    l.scrollAt = 0.55;
  }

  function viewS3(l) {
    var d = day(l.date);
    var diary = d.diary;
    var head = header(t("S3.common.title", { date: fmtDate(l.date) }), { back: true });
    var toS1 = function () { back(); };

    if (!diary) {
      if (d.gen) {
        return screenEl(l, head, h("div", { class: "blank" },
          h("h2", { text: t("S3.generating.title") }),
          h("div", { class: "progress", "aria-hidden": "true" }),
          p(t("S3.generating.body", { count: d.gen.input.length })),
          btn(t("S3.generating.cancel"), function () { d.gen = null; back(); })), null);
      }
      if (d.fail) {
        var key = d.fail === "network" ? "S3.needNetwork" : "S3.generateFailed";
        return screenEl(l, head, h("div", { class: "blank" },
          h("h2", { text: t(key + ".title") }), p(t(key + ".body"))),
          h("div", { class: "bar" },
            btn(t("common.any.close"), toS1),
            btn(t("common.any.retry"), function () { startGen(l.date, "first"); }, { cls: "primary" })));
      }
      if (d.noSentence) {
        return screenEl(l, head, [h("div", { class: "blank" },
          h("h2", { text: t("S3.noSentence.title") }), p(t("S3.noSentence.body"))),
          h("ul", { class: "ruled" }, sorted(d.memos).map(function (m) {
            return h("li", { class: "line" }, h("div", { class: "gut", text: m.time }), h("div", { class: "body" }, p(m.text, "memo-text")));
          }))],
          h("div", { class: "bar" }, btn(t("S3.noSentence.back"), toS1, { cls: "primary" })));
      }
      return screenEl(l, head, null, h("div", { class: "bar" }, btn(t("S3.noSentence.back"), toS1)));
    }

    var len = diary.len;
    var list = active(diary, len);
    var removed = diary.sentences[len].filter(function (s) { return s.removed; });
    var ch = changes(d);
    var noText = !textMemos(d).length;
    var answered = answers(diary);
    var open = diary.questions.filter(function (q) { return !q.answer; });
    var body = [lengthSwitch(len, function (next) {
      diary.len = next;
      l.toast = null;
      render();
      announce(t("common.length.selected.a11y", { length: lenName(next) }));
    })];

    if (l.deleteFailed) {
      body.push(notice(t("S3.deleteFailed.title"), p(t("S3.deleteFailed.body")), [
        btn(t("common.any.close"), function () { l.deleteFailed = false; render(); }, { fk: "df-close" }),
        btn(t("common.any.retry"), function () { l.deleteFailed = false; deleteDiary(l.date); })
      ], true));
    }
    if (l.saveFailed) {
      body.push(notice(null, p(t("S3.saveFailed.body")), btn(t("common.any.saveAgain"), function () { l.saveFailed = false; render(); }), true));
    }
    if (d.gen) {
      body.push(notice(null, [p(t("S3.regenerating.status")), h("div", { class: "progress", "aria-hidden": "true" })],
        btn(t("S3.regenerating.cancel"), function () { d.gen = null; render(); })));
    } else if (d.regenFail) {
      body.push(notice(t("S3.regenerateFailed.title"),
        p(t(d.regenFail === "noSentence" ? "S3.regenerateFailed.bodyNoSentence" : "S3.regenerateFailed.body")),
        noText ? null : btn(t("common.any.retry"), function () { askRegenerate(l.date); }), true));
    }
    if (noText) body.push(notice(null, p(t("S3.diaryOnly.body"))));
    else if (!d.gen && ch.total && diary.keptSig !== ch.sig) {
      var items = [["added", ch.added], ["edited", ch.edited], ["deleted", ch.deleted]].filter(function (x) { return x[1].length; });
      body.push(notice(t("S3.changed.title"), [
        h("ul", {}, items.map(function (x) { return h("li", { text: t("S3.changed." + x[0], { count: x[1].length }) }); })),
        p(t("S3.changed.body"))
      ], [
        btn(t("S3.changed.keep"), function () {
          diary.keptSig = ch.sig;
          if (list.length) pendingFocus = "sent-" + list[0].id;
          render();
        }),
        btn(t("S3.changed.regenerate"), function () { askRegenerate(l.date); }, { cls: "primary", fk: "changed-regen" })
      ]));
    }

    if (!d.gen && (list.length || answered.length)) body.push(p(t("S3.hasDiary.editHint"), "note"));

    if (list.length) {
      body.push(h("ul", { class: "ruled diary" }, list.map(function (s) {
        return h("li", { class: "line" },
          h("div", { class: "gut" }, sourceButton(d, l, len, s)),
          h("div", { class: "body" }, d.gen ? p(s.text, "sentence") : h("button", {
            type: "button", class: "sentence", "data-fk": "sent-" + s.id,
            "aria-label": t("S3.common.sentence.a11y", { sentence: s.text }),
            onclick: function () { openSentence(l.date, len, s); }
          }, h("span", { class: "editable", text: s.text }))));
      })));
    } else {
      body.push(h("div", { class: "blank" },
        h("h2", { text: t("S3.emptyBody.title") }),
        p(t(removed.length ? "S3.emptyBody.body" : "S3.emptyBody.bodyNoRemoved"))));
    }

    /* 길이 안내는 뺀 문장까지 넣은 원래 문장으로 판단한다 */
    var joined = function (x) { return diary.sentences[x].map(function (s) { return s.orig; }).join("\n"); };
    var same = list.length && LENS.some(function (x) { return x !== len && joined(x) === joined(len); });
    if (same) body.push(p(t("S3.sameLength.note"), "note"));
    else if (len === "page" && list.length && diary.sentences.page.length <= diary.sentences.threeLines.length) body.push(p(t("S3.shortPage.note"), "note"));
    else if (len === "threeLines" && diary.sentences[len].length < 3) {
      body.push(p(t(open.length ? "S3.fewMemos.note" : "S3.fewMemos.noteNoQuestion"), "note"));
    }

    if (diary.showSources) {
      body.push(h("section", { class: "section", "data-sources": true },
        h("h2", { tabindex: "-1", "data-fk": "sources-title", text: t("S3.showSources.title") }),
        d.sourceFailed ? notice(null, p(t("S3.sourceFailed.body")), btn(t("common.any.retry"), function () { d.sourceFailed = false; render(); }), true) : [
          p(t("S3.showSources.note"), "note"),
          h("ul", { class: "ruled memos" }, diary.snapshot.map(function (m) {
            var now = findMemo(d, m.id);
            return h("li", { class: "line" },
              h("div", { class: "gut", text: m.time }),
              h("div", { class: "body" },
                p(m.text, "memo-text"),
                !now ? h("span", { class: "tag gone", text: t("common.sourceDeleted.mark") }) :
                  now.text !== m.text ? h("span", { class: "tag", text: t("common.sourceChanged.mark") }) : null,
                m.late ? [" ", h("span", { class: "tag", text: t("common.lateEdit.mark") })] : null));
          }))
        ],
        h("div", { class: "row pad" }, btn(t("S3.showSources.close"), function () { diary.showSources = false; render(); }, { fk: "toggle-sources" }))));
    }

    if (answered.length) {
      body.push(h("section", { class: "section" },
        h("h2", { text: t("S3.questionAnswered.sectionTitle") }),
        h("ul", { class: "ruled diary" }, answered.map(function (q) {
          return h("li", { class: "line" },
            h("div", { class: "gut" }, answerButton(l, q)),
            h("div", { class: "body" }, d.gen ? p(q.answer, "sentence") : h("button", {
              type: "button", class: "sentence", "data-fk": "q-" + q.id,
              "aria-label": t("S3.questionAnswered.a11y", { answer: q.answer }),
              onclick: function () { openAnswer(l.date, q); }
            }, h("span", { class: "editable", text: q.answer }))));
        }))));
    }
    if (open.length) {
      body.push(h("section", { class: "section", "data-questions": true },
        h("h2", { text: t("S3.questionEmpty.sectionTitle") }),
        open.map(function (q) {
          return h("button", {
            type: "button", class: "question", "data-fk": "q-" + q.id,
            "aria-label": t("S3.questionEmpty.a11y", { question: q.text }),
            "aria-disabled": d.gen ? "true" : null,
            onclick: function () { if (!d.gen) openAnswer(l.date, q); }
          }, h("span", { class: "q", text: q.text }), h("span", { class: "fill", text: t("S3.questionEmpty.placeholder") }));
        })));
    }

    var photoMemos = sorted(d.memos).filter(function (m) { return m.photos.length; });
    if (photoMemos.length) {
      body.push(h("section", { class: "section" },
        h("h2", { text: t("S3.common.photos") }),
        h("div", { class: "photos" }, photoMemos.map(function (m) {
          return m.photos.map(function (ph) { return photoButton(m, ph, t("S3.common.photo.a11y", { time: m.time })); });
        }))));
    }

    if (removed.length) {
      body.push(h("section", { class: "section" },
        h("h2", { text: t("S3.removed.title") }),
        h("ul", { class: "ruled diary" }, removed.map(function (s) {
          return h("li", { class: "line" },
            h("div", { class: "gut" }, sourceButton(d, l, len, s)),
            h("div", { class: "body" },
              p(s.text, "sentence"),
              h("div", { class: "row" }, btn(t("S3.removed.restore"), function () { setRemoved(l, s, false); },
                { cls: "text", fk: "restore-" + s.id, disabled: !!d.gen, aria: t("S3.removed.restore.a11y", { sentence: s.text }) }))));
        }))));
    }

    body.push(h("div", { class: "tools" },
      diary.showSources ? null : btn(t("S3.hasDiary.showSources"), function () {
        diary.showSources = true;
        showSourcesBelow(l);
        pendingFocus = "sources-title";
        render();
      }, { cls: "text", fk: "toggle-sources" }),
      btn(t("S3.hasDiary.regenerate"), function () { askRegenerate(l.date); }, {
        cls: "text", fk: "regen", disabled: noText || !!d.gen,
        aria: noText ? t("S3.diaryOnly.regenerateDisabled.a11y") : null
      }),
      btn(t("S3.hasDiary.delete"), function () { push({ n: "d3", date: l.date }); }, { cls: "text danger", fk: "delete-diary" })));

    var nothing = !list.length && !answered.length;
    var bar = h("div", { class: "bar" },
      nothing ? p(t("S3.nothingToCopy.note"), "note") : null,
      btn(t("S3.hasDiary.transcribe"), function () {
        if (open.length) push({ n: "s7q", date: l.date });
        else openCopy(l.date);
      }, { cls: "primary", fk: "copy", disabled: nothing, aria: nothing ? t("S3.nothingToCopy.button.a11y") : null }));
    return screenEl(l, head, body, bar);
  }

  /* ---------- S4 근거 ---------- */

  function findSentence(d, len, sid) {
    return d.diary.sentences[len].filter(function (s) { return s.id === sid; })[0];
  }

  function findQuestion(d, qid) {
    return d.diary.questions.filter(function (q) { return q.id === qid; })[0];
  }

  function highlighted(text, words) {
    var ranges = [];
    words.forEach(function (w) {
      var i = text.indexOf(w);
      if (i >= 0) ranges.push([i, i + w.length, w]);
    });
    ranges.sort(function (a, b) { return a[0] - b[0]; });
    var out = [];
    var at = 0;
    ranges.forEach(function (r) {
      if (r[0] < at) return;
      out.push(text.slice(at, r[0]));
      out.push(h("mark", { "aria-label": t("S4.interpreted.word.a11y", { word: r[2] }), text: r[2] }));
      at = r[1];
    });
    out.push(text.slice(at));
    return out;
  }

  function memoSources(d, ids, basis) {
    return h("ul", { class: "ruled sources" }, sorted(ids.map(function (id) { return snap(d.diary, id); })).map(function (m) {
      var now = findMemo(d, m.id);
      var changed = now && now.text !== m.text;
      return h("li", { class: "line" },
        h("div", { class: "gut", text: m.time }),
        h("div", { class: "body" },
          h("p", { class: "memo-text" }, highlighted(m.text, basis || [])),
          m.late ? [h("span", { class: "tag", text: t("common.lateEdit.mark") }), p(t("S4.lateEdit.note"), "note")] : null,
          changed ? [h("span", { class: "tag", text: t("common.sourceChanged.mark") }), p(t("S4.changed.note"), "note")] : null,
          !now ? [h("span", { class: "tag gone", text: t("common.sourceDeleted.mark") }), p(t("S4.deleted.note"), "note")] : null,
          now && now.photos.length ? [
            p(t("S4.hasPhoto.label"), "note"),
            h("div", { class: "row" }, now.photos.map(function (ph) { return photoButton(now, ph, t("S4.hasPhoto.a11y"), "-s4"); })),
            p(t("S4.hasPhoto.note"), "note")
          ] : null,
          now ? h("div", {}, btn(t(changed ? "S4.changed.viewNow" : "S4.common.viewMemo"), function () { push({ n: "s1", date: d.date, focusMemo: m.id }); }, { cls: "text", fk: "now-" + m.id })) : null));
    }));
  }

  function viewS4(l) {
    var d = dayFor(l);
    var body;
    if (l.load === "loading") body = p(t("S4.loading.status"), "pad");
    else if (l.load === "failed") {
      body = notice(null, p(t("S4.failed.body")), btn(t("common.any.retry"), function () { l.load = null; render(); }), true);
    } else if (l.qid) {
      var q = findQuestion(d, l.qid);
      body = [
        p(t("S4.answer.title"), "label"),
        p(t("S4.answer.question"), "label"), p(q.text, "plain"),
        p(t("S4.answer.answer"), "label"), p(q.answer, "quote")
      ];
    } else {
      var s = findSentence(d, l.len, l.sid);
      var gone = sourceState(d, s).deleted;
      body = [
        p(t(s.edited ? "S4.edited.now" : "S4.common.sentence"), "label"),
        p(s.text, "quote"),
        s.edited ? [p(t("S4.edited.before"), "label"), p(s.orig, "quote")] : null,
        s.interpreted ? p(t("S4.interpreted.note"), "note") : null,
        p(s.memos.length > 1 ? t("S4.many.sources", { count: s.memos.length }) : t("S4.one.sources"), "label"),
        memoSources(d, s.memos, s.interpreted ? s.basis : []),
        gone ? notice(null, eraseInfo(d)) : null
      ];
    }
    return sheet(l, t("S4.common.title"), body, null);
  }

  /* ---------- S5 답 ---------- */

  function openAnswer(date, q) {
    var draft = store.drafts[answerKey(date, q.id)];
    push({ n: "s5", date: date, qid: q.id, text: draft !== undefined ? draft : q.answer, restored: draft !== undefined, editing: !!q.answer, onClose: keepAnswer });
  }

  function viewS5(l) {
    var d = day(l.date);
    var q = findQuestion(d, l.qid);
    var save;
    var emptyNote = p(t("S5.editAnswer.emptyNote"), "note");
    var can = function () { return l.editing || l.text.trim() !== ""; };
    var input = h("textarea", {
      id: "answer-input", "data-fk": "answer-input", "data-autofocus": true,
      placeholder: t("S5.empty.placeholder"), "aria-label": t("S5.empty.input.a11y", { question: q.text }),
      oninput: function () {
        l.text = this.value;
        save.setAttribute("aria-disabled", can() ? "false" : "true");
        emptyNote.hidden = !(l.editing && !l.text.trim());
      }
    });
    input.value = l.text;
    emptyNote.hidden = !(l.editing && !l.text.trim());
    function discard() {
      l.done = true;
      delete store.drafts[answerKey(l.date, q.id)];
      back();
    }
    function finish(answer) {
      q.answer = trimEnd(answer);
      discard();
    }
    save = btn(t(l.saveFailed ? "common.any.saveAgain" : "common.any.save"), function () {
      finish(l.text.trim() ? l.text : "");
    }, { cls: "primary", fk: "save", disabled: !can() });
    var body = [
      l.saveFailed ? notice(null, p(t("S5.saveFailed.body")), null, true) : null,
      draftNotice(l, answerKey(l.date, q.id), q.answer),
      h("div", { class: "field" }, h("label", { for: "answer-input", class: "ask", text: q.text }), input),
      p(t("S5.empty.note"), "note"),
      emptyNote
    ];
    var actions = [
      l.editing ? btn(t("S5.editAnswer.clear"), function () { finish(""); }, { cls: "danger" })
        : btn(t("S5.empty.skip"), discard),
      save
    ];
    return sheet(l, t(l.editing ? "S5.editAnswer.title" : "S5.empty.title"), body, actions);
  }

  /* ---------- S6 문장 고치기 ---------- */

  function viewS6(l) {
    var d = day(l.date);
    var s = findSentence(d, l.len, l.sid);
    var save;
    var emptyNote = p(t("S6.emptySentence.note"), "note");
    var can = function () { return l.text.trim() !== "" && trimEnd(l.text) !== trimEnd(s.text); };
    function done() {
      l.done = true;
      delete store.drafts[sentenceKey(l.date, s.id)];
    }
    function apply(value) {
      var text = trimEnd(value);
      s.text = text;
      s.edited = text !== trimEnd(s.orig);
      done();
      back();
    }
    function refresh() {
      var ok = can();
      save.setAttribute("aria-disabled", ok ? "false" : "true");
      if (ok || !l.text.trim()) save.removeAttribute("aria-label");
      else save.setAttribute("aria-label", t("S6.unchanged.saveDisabled.a11y"));
      emptyNote.hidden = l.text.trim() !== "";
    }
    var input = h("textarea", {
      id: "sentence-input", "data-fk": "sentence-input", "data-autofocus": true,
      oninput: function () { l.text = this.value; refresh(); }
    });
    input.value = l.text;
    save = btn(t(l.saveFailed ? "common.any.saveAgain" : "common.any.save"), function () { l.saveFailed = false; apply(l.text); },
      { cls: "primary", fk: "save" });
    refresh();
    var gone = sourceState(d, s).deleted;
    var body = [
      l.saveFailed ? notice(null, p(t("S6.saveFailed.body")), null, true) : null,
      draftNotice(l, sentenceKey(l.date, s.id), s.text),
      h("div", { class: "field diary-field" }, h("label", { for: "sentence-input", text: t("S6.common.input.a11y") }), input),
      emptyNote,
      p(t("S6.common.scope", { length: lenName(l.len) }), "note"),
      h("div", { class: "row pad" },
        btn(t("S6.common.remove"), function () {
          var screen = nav[nav.indexOf(l) - 1];
          s.removed = true;
          screen.toast = {
            text: t("S3.afterRemove.toast"),
            more: sourceState(d, s).deleted ? eraseInfo(d) : null,
            undo: function () { setRemoved(screen, s, false); },
            focus: function () { return nearSentence(d.diary.sentences[l.len], s); }
          };
          done();
          back();
          announce(t("S3.afterRemove.toast"));
        }, { cls: "danger" }),
        s.text !== s.orig ? btn(t("S6.common.restoreOriginal"), function () { apply(s.orig); }) : null),
      p(t("S6.common.original"), "label"),
      p(s.orig, "quote"),
      s.interpreted ? [
        h("p", { class: "note" }, h("span", { class: "tag interp", text: t("common.interpreted.mark") })),
        p(t("S4.interpreted.note"), "note")
      ] : null,
      p(t("S6.common.sources"), "label"),
      h("ul", { class: "ruled sources" }, s.memos.map(function (id) {
        var m = snap(d.diary, id);
        var now = findMemo(d, id);
        return h("li", { class: "line" },
          h("div", { class: "gut", text: m.time }),
          h("div", { class: "body" },
            h("p", { class: "memo-text" }, highlighted(m.text, s.interpreted ? s.basis : [])),
            !now ? h("span", { class: "tag gone", text: t("common.sourceDeleted.mark") }) :
              now.text !== m.text ? h("span", { class: "tag", text: t("common.sourceChanged.mark") }) : null,
            m.late ? [" ", h("span", { class: "tag", text: t("common.lateEdit.mark") })] : null));
      })),
      gone ? notice(null, eraseInfo(d)) : null
    ];
    /* '취소'는 쓰던 글을 버린다. 닫기, 바깥 누르기, 뒤로는 보관한다 */
    var cancel = btn(t("common.any.cancel"), function () { done(); back(); }, { fk: "cancel" });
    return sheet(l, t("S6.common.title"), body, [cancel, save]);
  }

  /* ---------- S7 옮겨 쓰기 ---------- */

  function copyItems(diary) {
    return active(diary, diary.len).map(function (s) { return { text: s.text, s: s }; })
      .concat(answers(diary).map(function (q) { return { text: q.answer, q: q }; }));
  }

  function itemsSig(items) { return items.map(function (x) { return x.text; }).join("\n"); }

  function openCopy(date) {
    var diary = day(date).diary;
    var items = copyItems(diary);
    var mem = store.copyPos[date];
    var index = mem && mem.len === diary.len && mem.sig === itemsSig(items) && mem.index < items.length ? mem.index : 0;
    push({ n: "s7", date: date, diary: diary, index: index, scrollTo: "[data-now]", onClose: releaseWake });
    requestWake();
  }

  var wake = null;
  function requestWake() {
    if (navigator.wakeLock) {
      navigator.wakeLock.request("screen").then(function (lock) {
        if (copying()) wake = lock;
        else lock.release().catch(function () {});
      }).catch(function () {});
    }
  }
  function copying() { return nav.some(function (x) { return x.n === "s7"; }); }
  /* 다른 앱에 다녀오면 시스템이 잠금을 풀므로 다시 요청한다 */
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && copying()) requestWake();
  });
  function releaseWake() {
    if (wake) { wake.release().catch(function () {}); wake = null; }
  }

  var measure = document.createElement("canvas").getContext("2d");

  function diaryFont() {
    return getComputedStyle(document.documentElement).getPropertyValue("--font-diary");
  }

  /* 글을 칸의 줄에 나눠 담는다. 글은 줄이거나 채우지 않는다 */
  function layout(items, spec, width) {
    measure.font = spec.font + "px " + diaryFont();
    function w(text) { return measure.measureText(text).width + (spec.tracking || 0) * Array.from(text).length; }
    var lines = [];
    var line = null;
    var used = 0;
    var numWidth = 24;
    function newLine(cont) {
      line = { segs: [], cont: cont };
      lines.push(line);
      used = 0;
    }
    /* 문장이 이어지는 새 줄. 새 칸의 첫 줄이면 같은 번호를 다시 붙인다 */
    function carry(i) {
      newLine(true);
      var seg = { i: i, num: (lines.length - 1) % spec.lines === 0, carried: true, text: "", lead: "" };
      line.segs.push(seg);
      used = seg.num ? numWidth : 0;
      return seg;
    }
    items.forEach(function (item, i) {
      var seg = null;
      /* 사용자가 넣은 줄바꿈은 그대로 둔다 */
      item.text.split("\n").forEach(function (paragraph, pi) {
        var words = paragraph.split(/\s+/).filter(Boolean);
        if (pi === 0) {
          if (!line || spec.newLine) newLine(false);
          var gap = used ? w(" ") : 0;
          if (used && used + gap + numWidth + w(words[0] || "") > width) { newLine(false); gap = 0; }
          seg = { i: i, num: true, carried: false, text: "", lead: gap ? " " : "" };
          line.segs.push(seg);
          used += gap + numWidth;
        } else seg = carry(i);
        words.forEach(function (word) {
          var piece = (seg.text ? " " : "") + word;
          if (used + w(piece) <= width) { seg.text += piece; used += w(piece); return; }
          if (w(word) <= width - numWidth) {
            seg = carry(i);
            seg.text = word;
            used += w(word);
            return;
          }
          if (seg.text) { seg.text += " "; used += w(" "); }
          Array.from(word).forEach(function (c) {
            if (used + w(c) > width) seg = carry(i);
            seg.text += c;
            used += w(c);
          });
        });
      });
    });
    return lines;
  }

  function markNodes(d, item) {
    if (item.q) return { nodes: [h("span", { class: "src", text: t("common.answer.mark") })] };
    return sentenceMarks(d, item.s);
  }

  function openSource(l, item) {
    if (item.q) push({ n: "s4", date: l.date, diary: l.diary, qid: item.q.id });
    else push({ n: "s4", date: l.date, diary: l.diary, len: dayFor(l).diary.len, sid: item.s.id });
  }

  /* 번호와 근거 표시 한 줄. 누르면 근거 보기 */
  function markRow(d, l, item, i, fk) {
    var current = i === l.index;
    return h("button", {
      type: "button", class: current ? "now" : "", "data-fk": fk,
      "aria-current": current ? "true" : null,
      onclick: function () { openSource(l, item); }
    },
      h("span", { class: "num" + (current ? " now" : ""), "aria-hidden": "true", text: String(i + 1) }),
      h("span", { class: "sr", text: t("S7.formatted.row.a11y", { number: i + 1 }) }),
      markNodes(d, item).nodes);
  }

  function formatted(d, l, items, format) {
    var spec = FORMATS[format];
    var stageWidth = phone.clientWidth || 412;
    var wide = format === "threeLines";
    var boxWidth = Math.min(spec.small ? 268 : wide ? 384 : 348, stageWidth - 24);
    /* 글이 쓸 수 있는 폭: 칸에서 테두리, 안쪽 여백, 여유를 뺀다 */
    var lines = layout(items, spec, boxWidth - (wide ? 13 : 30 + (format === "weekly" ? 8 : 0)));
    var total = Math.max(1, Math.ceil(lines.length / spec.lines));
    var out = [p(t("S7.formatted.disclaimer"), "note")];
    if (total > 1) out.push(notice(null, p(t("S7.overflow.notice"))));

    for (var b = 0; b < total; b++) {
      var rows = lines.slice(b * spec.lines, (b + 1) * spec.lines);
      var first = rows[0];
      var nextFirst = lines[(b + 1) * spec.lines];
      var fromPrev = b > 0 && first && first.segs[0] && first.segs[0].carried;
      var toNext = nextFirst && nextFirst.segs[0] && nextFirst.segs[0].carried;
      var box = h("div", {
        class: "box " + format,
        style: "--lh:" + spec.lh + "px;--font-size:" + spec.font + "px;--text-lh:" + Math.min(spec.lh, 30) + "px"
      });
      for (var r = 0; r < spec.lines; r++) {
        var row = rows[r];
        box.appendChild(h("div", { class: "rl", "aria-hidden": row ? null : "true" },
          row && format === "threeLines" && row.cont ? h("span", { class: "cont", text: t("S7.longLine.continued") }) : null,
          h("div", { class: "tx" }, row ? row.segs.map(function (seg) {
            var now = seg.i === l.index;
            return [seg.lead,
              seg.num ? h("span", { class: "num" + (now ? " now" : ""), "data-now": now, text: String(seg.i + 1) }) : null,
              h("span", { class: "seg" + (now ? " now" : ""), "data-now": now }, seg.text)];
          }) : null)));
      }
      var empty = spec.lines - rows.length;
      out.push(h("div", { class: "box-wrap" + (spec.small ? " small" : "") + (wide ? " wide" : "") },
        h("div", { class: "box-label" },
          h("span", { text: fromPrev ? t("S7.split.fromPrev") : "" }),
          total > 1 ? h("span", { "aria-label": t("S7.overflow.page.a11y", { current: b + 1, total: total }), text: t("S7.overflow.page", { current: b + 1, total: total }) }) : null),
        box,
        empty ? h("span", { class: "sr", text: t("S7.shortText.emptyLines.a11y", { count: empty }) }) : null,
        h("div", { class: "box-label" }, h("span", {}), h("span", { text: toNext ? t("S7.split.toNext") : "" }))));
    }

    out.push(h("ul", { class: "marks-list", "aria-label": t("S7.formatted.list.a11y") }, items.map(function (item, i) {
      return h("li", {}, markRow(d, l, item, i, "row-" + i));
    })));
    return out;
  }

  function viewS7(l) {
    var d = dayFor(l);
    var diary = d.diary;
    var items = copyItems(diary);
    if (l.index > items.length) l.index = items.length;
    store.copyPos[l.date] = { len: diary.len, sig: itemsSig(items), index: l.index };
    var format = l.formatFailed ? null : store.format;
    var head = header(t("S7.common.title"), { kicker: fmtDate(l.date), right: btn(t("S7.common.stop"), back, {}) });

    var body = [
      lengthSwitch(diary.len, function (next) {
        diary.len = next;
        day(l.date).diary.len = next;
        l.index = 0;
        l.lengthNotice = null;
        l.scrollTo = "[data-now]";
        render();
        announce(t("S7.lengthChanged.status.a11y", { length: lenName(next) }));
      }),
      h("div", { class: "copy-tools" }, btn(store.format ? t("S7.common.formatValue", { format: formatName(store.format) }) : t("S7.noFormat.choose"),
        function () { push({ n: "fmt", date: l.date }); }, { fk: "format" })),
      l.lengthNotice ? notice(null, [
        p(t("S7.formatLength.notice", { from: lenName(l.lengthNotice.from), to: lenName(l.lengthNotice.to) })),
        p(t("S7.formatLength.note"))
      ]) : null,
      l.formatFailed ? notice(null, p(t("S7.formatFailed.body")), btn(t("common.any.retry"), function () { l.formatFailed = false; render(); }), true) : null
    ];
    /* 옮겨 쓰는 동안 다시 만들기가 끝남. 보이는 글은 들어올 때의 일기 그대로 */
    if (l.diary && l.diary !== day(l.date).diary) body.unshift(notice(null, p(t("S7.common.newDiary"))));

    var ended = items.length && l.index >= items.length;
    if (!items.length) {
      body.push(h("div", { class: "blank" }, h("h2", { text: t("S7.nothing.title") }), p(t("S7.nothing.body"))));
    } else {
      if (ended) {
        body.push(h("div", { "data-end": true }, notice(t("S7.end.title"), null, btn(t("S7.end.back"), back, { cls: "primary" }))));
      }
      if (format) body.push(formatted(d, l, items, format));
      else {
        body.push(h("ul", { class: "ruled diary plain-copy" }, items.map(function (item, i) {
          var now = i === l.index;
          var marks = markNodes(d, item);
          return h("li", { class: "line" + (now ? " now" : ""), "data-now": now, "aria-current": now ? "true" : null },
            h("div", { class: "gut" }, h("button", {
              type: "button", class: "source", "data-fk": "row-" + i,
              "aria-label": item.q ? t("common.answer.mark.a11y") : marks.aria,
              onclick: function () { openSource(l, item); }
            }, marks.nodes)),
            h("div", { class: "body" },
              now ? h("span", { class: "sr", text: t("S7.inProgress.current.a11y", { sentence: item.text }) }) : null,
              h("p", { class: "sentence", "aria-hidden": now ? "true" : null, text: item.text })));
        })));
      }
    }

    function move(step) {
      l.index = Math.max(0, Math.min(items.length, l.index + step));
      l.scrollTo = l.index >= items.length ? "[data-end]" : "[data-now]";
      render();
      if (l.index >= items.length) announce(t("S7.end.title"));
      else announce(t("S7.inProgress.position.a11y", { total: items.length, current: l.index + 1 }) + " " + items[l.index].text);
    }
    var shown = Math.min(l.index + 1, items.length);
    var bar = h("div", { class: "pager" },
      btn(t("S7.common.prev"), function () { move(-1); }, { disabled: !items.length || l.index <= 0 }),
      h("span", { class: "pos" }, items.length ? [
        h("span", { "aria-hidden": "true", text: t("S7.inProgress.position", { current: shown, total: items.length }) }),
        h("span", { class: "sr", text: t("S7.inProgress.position.a11y", { total: items.length, current: shown }) })
      ] : null),
      btn(t("S7.common.next"), function () { move(1); }, { cls: "primary", disabled: !items.length || l.index >= items.length }));
    /* 형식을 골랐을 때는 지금 문장의 표시를 이전, 다음 위에 늘 보인다 */
    var current = null;
    if (format && items.length) {
      var at = Math.min(l.index, items.length - 1);
      var row = markRow(d, l, items[at], at, "current-mark");
      /* 칸 아래 목록의 같은 줄을 화면에서 한 번 더 보이는 것이라 읽기 도구와 탭 순서에서는 뺀다 */
      row.setAttribute("tabindex", "-1");
      row.addEventListener("click", function () { top().opener = "row-" + at; });
      current = h("div", { class: "marks-list current", "aria-hidden": "true" }, row);
    }
    var screen = screenEl(l, head, body, [current, bar]);
    screen.querySelector(".scroll").addEventListener("scroll", function () { syncCurrent(screen, l); });
    return screen;
  }

  /* 목록의 현재 줄이 보이면 고정 줄을 숨긴다. 자리는 남겨 칸과 버튼이 움직이지 않는다 */
  function syncCurrent(screen, l) {
    var fixed = screen.querySelector(".marks-list.current");
    if (!fixed) return;
    var listed = screen.querySelector(".scroll .marks-list button.now");
    var shown = false;
    if (listed) {
      var row = listed.getBoundingClientRect();
      var box = screen.querySelector(".scroll").getBoundingClientRect();
      shown = row.top >= box.top && row.bottom <= box.bottom;
    }
    var ended = !listed;
    fixed.style.visibility = shown || ended ? "hidden" : "visible";
  }

  function formatName(f) { return t("S7.picker." + f); }

  function chooseFormat(screen, f) {
    var diary = dayFor(screen).diary;
    if (f === store.format) { back(); return; }
    screen.scrollTo = "[data-now]";
    store.format = f;
    screen.formatFailed = false;
    screen.lengthNotice = null;
    if (f && FORMATS[f].len !== diary.len) {
      screen.lengthNotice = { from: diary.len, to: FORMATS[f].len };
      diary.len = FORMATS[f].len;
      day(screen.date).diary.len = diary.len;
      screen.index = 0;
    }
    back();
    if (screen.lengthNotice) announce(t("S7.formatLength.notice", { from: lenName(screen.lengthNotice.from), to: lenName(screen.lengthNotice.to) }));
  }

  function viewFmt(l) {
    var screen = nav[nav.indexOf(l) - 1];
    var options = [null, "fullPage", "threeLines", "weekly", "multiYear"];
    var body = options.map(function (f) {
      var name = f ? formatName(f) : t("S7.noFormat.name");
      var chosen = store.format === f;
      return h("button", {
        type: "button", class: "option", "data-fk": "fmt-" + f, "aria-pressed": chosen ? "true" : "false",
        "data-autofocus": chosen ? true : null,
        onclick: function () { chooseFormat(screen, f); }
      },
        h("strong", { text: name }),
        h("span", { text: f ? t("S7.picker." + f + "Desc") : t("S7.picker.noneDesc") }),
        chosen ? h("span", { class: "sr", text: t("S7.picker.selected.a11y", { format: name }) }) : null);
    });
    return sheet(l, t("S7.picker.title"), body, null);
  }

  function viewS7q(l) {
    var diary = day(l.date).diary;
    var count = diary.questions.filter(function (q) { return !q.answer; }).length;
    return dialog(l, t("S7.beforeQuestions.title", { count: count }), p(t("S7.beforeQuestions.body")), [
      btn(t("S7.beforeQuestions.answer"), function () {
        close();
        pendingFocus = null;
        var screen = top();
        screen.scrollTo = "[data-questions]";
        var first = diary.questions.filter(function (q) { return !q.answer; })[0];
        if (first) pendingFocus = "q-" + first.id;
        render();
      }),
      btn(t("S7.beforeQuestions.proceed"), function () {
        var layer = close();
        pendingFocus = layer.opener;
        render();
        openCopy(l.date);
      }, { cls: "primary" })
    ]);
  }

  /* ---------- S8 지난 날 ---------- */

  function pastDates() {
    var out = [];
    if (!store.firstDate) return out;
    var d = toDate(TODAY);
    d.setDate(d.getDate() - 1);
    while (toIso(d) >= store.firstDate) {
      out.push(toIso(d));
      d.setDate(d.getDate() - 1);
    }
    return out;
  }

  function rowStatus(date) {
    var d = day(date);
    var n = textMemos(d).length;
    switch (status(date)) {
      case "generating": return t("S8.generating.status");
      case "regenerating": return t("S8.regenerating.status");
      case "failed": return t("S8.generateFailed.status", { count: n });
      case "diaryOnly": return t("S8.diaryOnly.status");
      case "changed": return t("S8.diaryChanged.status");
      case "hasDiary": return t("S8.hasDiary.status");
      case "noSentence": return t("S8.noSentence.status", { count: n });
      case "memo": return t("S8.memoOnly.status", { count: n });
      case "photo": return t("S8.photoOnly.status", { count: d.memos.reduce(function (a, m) { return a + m.photos.length; }, 0) });
      default: return t("S8.noRecord.status");
    }
  }

  function viewS8(l) {
    var head = header(t("S8.common.title"), { back: true });
    var body;
    var dates = pastDates();
    if (l.load === "loading") body = p(t("S8.loading.status"), "blank");
    else if (l.load === "failed") {
      body = h("div", { class: "blank" },
        h("h2", { text: t("S8.loadFailed.title") }), p(t("S8.loadFailed.body")),
        btn(t("common.any.retry"), function () { l.load = null; render(); }, { cls: "primary" }));
    } else if (!dates.length) body = p(t("S8.first.body"), "blank");
    else {
      body = h("ul", { class: "ruled days" }, dates.map(function (date) {
        var st = status(date);
        var text = rowStatus(date);
        return h("li", {}, h("button", {
          type: "button", "data-fk": "day-" + date, "aria-label": t("S8.common.row.a11y", { date: fmtDate(date), status: text }),
          onclick: function () {
            var toDiary = ["generating", "regenerating", "failed", "diaryOnly", "changed", "hasDiary"].indexOf(st) >= 0;
            push({ n: toDiary ? "s3" : "s1", date: date });
          }
        },
          h("span", { class: "gut", text: fmtDate(date) }),
          h("span", { class: "body" + (st === "noRecord" ? " none" : ""), text: text })));
      }));
    }
    return screenEl(l, head, body, null);
  }

  /* ---------- S9 사진 ---------- */

  function viewS9(l) {
    var content;
    if (l.load === "loading") content = p(t("S9.loading.status"));
    else if (l.load === "failed" || l.photo.broken) {
      content = h("div", { class: "stack" }, p(t("S9.failed.body")),
        btn(t("common.any.retry"), function () { l.load = null; l.photo.broken = false; render(); }, { cls: "primary" }));
    } else content = h("img", { src: l.photo.url, alt: t("S9.common.photo.a11y", { time: l.time }) });
    return h("section", { class: "screen viewer" },
      h("header", { class: "head" },
        h("div", { class: "grow" }, h("h1", { tabindex: "-1", text: t("S9.common.time", { time: l.time }) })),
        btn(t("common.any.close"), back, { cls: "text", aria: t("S9.common.close.a11y") })),
      h("div", { class: "view" }, content));
  }

  /* ---------- D2, D3 ---------- */

  function viewD2(l) {
    var r = lost(day(l.date));
    var body = [
      p(t("D2.common.body")),
      h("ul", {},
        r.edited ? h("li", { text: t("D2.common.lostEdited", { count: r.edited }) }) : null,
        r.removed ? h("li", { text: t("D2.common.lostRemoved", { count: r.removed }) }) : null,
        r.deleted ? h("li", { text: t("D2.common.lostDeletedSource", { count: r.deleted }) }) : null),
      p(t("D2.common.countNote")),
      r.deleted ? p(t("D2.common.deletedSourceGone")) : null,
      p(t("D2.common.answersKept"))
    ];
    return dialog(l, t("D2.common.title"), body, [
      btn(t("common.any.cancel"), back, { fk: "cancel" }),
      btn(t("D2.common.confirm"), function () { close(); startGen(l.date, "regen"); }, { cls: "primary" })
    ]);
  }

  function deleteDiary(date) {
    var d = day(date);
    var fromList = nav.some(function (x) { return x.n === "s8"; });
    d.diary = null;
    d.gen = null;
    d.fail = null;
    d.regenFail = null;
    d.noSentence = false;
    delete store.copyPos[date];
    dropDrafts(date);
    var toast = { text: t(d.memos.length ? "S1.afterDelete.toast" : "S1.afterDelete.toastNoMemo", { date: fmtDate(date) }) };
    nav = [{ n: "s1", date: TODAY }];
    if (date !== TODAY) {
      if (fromList) nav.push({ n: "s8" });
      nav.push({ n: "s1", date: date });
    }
    top().toast = toast;
    top().fresh = true;
    render();
    announce(toast.text);
  }

  function viewD3(l) {
    var d = day(l.date);
    var body = [
      p(t("D3.common.body")),
      p(t("D3.common.irreversible")),
      textMemos(d).length ? null : p(t("D3.common.noTextMemo")),
      d.gen ? p(t("D3.common.stopsRegeneration")) : null
    ];
    return dialog(l, t("D3.common.title", { date: fmtDate(l.date) }), body, [
      btn(t("common.any.cancel"), back, { fk: "cancel" }),
      btn(t("D3.common.confirm"), function () { deleteDiary(l.date); }, { cls: "danger primary" })
    ]);
  }

  var VIEWS = {
    s1: viewS1, s2: viewS2, s3: viewS3, s4: viewS4, s5: viewS5, s6: viewS6,
    s7: viewS7, s7q: viewS7q, fmt: viewFmt, s8: viewS8, s9: viewS9,
    d1: viewD1, d2: viewD2, d3: viewD3
  };

  /* ---------- 검사용 상태 바로 띄우기 ---------- */

  var SCENES = [];
  function scene(id, desc, fn) { SCENES.push({ id: id, desc: desc, fn: fn }); }

  var YESTERDAY = "2026-12-22";
  var PHOTO_DAY = "2026-12-18";

  function go() {
    nav = [{ n: "s1", date: TODAY }].concat(Array.prototype.slice.call(arguments));
  }
  function goPast(date) { go({ n: "s8" }, { n: "s1", date: date }); }
  function today() { return day(TODAY); }
  function made() {
    var d = today();
    d.diary = makeDiary(TODAY, d.memos, null);
    return d.diary;
  }
  function toS3() {
    var layer = { n: "s3", date: TODAY };
    go.apply(null, [layer].concat(Array.prototype.slice.call(arguments)));
    return layer;
  }
  function job(d, kind) { d.gen = { kind: kind, input: clone(textMemos(d)), all: clone(d.memos) }; }
  function photoOn(d, i) { d.memos[i].photos.push({ url: SVG_PHOTO, broken: false }); }
  function removeById(d, id) { d.memos = d.memos.filter(function (m) { return m.id !== id; }); }
  function sent(len, i) { return today().diary.sentences[len][i]; }
  function firstInterpreted(len) {
    var list = today().diary.sentences[len];
    return list.filter(function (s) { return s.interpreted; })[0] || list[0];
  }
  function s2(extra) {
    var layer = { n: "s2", date: TODAY, id: null, key: "new", text: "", photos: [], onClose: keepDraft };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    go(layer);
  }
  function answerFirst() {
    today().diary.questions[0].answer = today().memos[0].text;
  }
  function copy(format, extra) {
    made();
    store.format = format;
    if (format) today().diary.len = FORMATS[format].len;
    var layer = { n: "s7", date: TODAY, index: 1 };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    toS3(layer);
  }
  function longMemo() {
    var m = today().memos;
    m.push({ id: "long", time: "22:30", text: [m[0].text, m[1].text, m[2].text, m[0].text, m[1].text, m[2].text].join(" "), photos: [], late: false });
  }
  function emptyAll() {
    store.days = {};
    store.everHad = false;
    store.firstDate = null;
  }

  scene("s1-memo", "S1 메모 있음(처음 상태)", function () {});
  scene("s1-first", "S1 첫 사용", function () { emptyAll(); });
  scene("s1-today-empty", "S1 오늘 빈 상태", function () { today().memos = []; });
  scene("s1-no-record", "S1 기록 없음", function () { goPast("2026-12-20"); });
  scene("s1-photo-only", "S1 사진만", function () { goPast(PHOTO_DAY); });
  scene("s1-diary", "S1 일기 있음", function () { made(); });
  scene("s1-diary-only", "S1 일기만 남음", function () { made(); today().memos = []; pushPhotoMemo(); photoOn(today(), 0); });
  scene("s1-generating", "S1 만드는 중", function () { job(today(), "first"); });
  scene("s1-regenerating", "S1 다시 만드는 중", function () { made(); job(today(), "regen"); });
  scene("s1-failed", "S1 만들기 실패", function () { today().fail = "error"; });
  scene("s1-no-sentence", "S1 만들 문장 없음", function () { today().noSentence = true; });
  scene("s1-no-sentence-past", "S1 만들 문장 없음(지난 날)", function () { day("2026-12-16").noSentence = true; goPast("2026-12-16"); });
  scene("s1-after-delete", "S1 일기를 지운 직후", function () { nav[0].toast = { text: t("S1.afterDelete.toast", { date: fmtDate(TODAY) }) }; });
  scene("s1-regenerate-failed", "S1 다시 만들기 실패", function () { made(); today().regenFail = "error"; });
  scene("s1-late-edit", "S1 나중에 고친 메모", function () { day(YESTERDAY).memos[0].late = true; goPast(YESTERDAY); });
  scene("s1-loading", "S1 로딩", function () { today().load = "loading"; });
  scene("s1-load-failed", "S1 불러오기 실패", function () { today().load = "failed"; });

  scene("s2-empty", "S2 빈 입력", function () { s2(); });
  scene("s2-writing", "S2 작성 중, 사진 첨부", function () { s2({ text: SAMPLE.today.fourthMemo.text, photos: [{ url: SVG_PHOTO, broken: false }] }); });
  scene("s2-edit", "S2 메모 수정", function () { var m = today().memos[0]; s2({ id: m.id, key: m.id, text: m.text }); });
  scene("s2-draft", "S2 임시 보관 복원", function () { s2({ text: SAMPLE.today.fourthMemo.text, restored: true }); });
  scene("s2-photo-loading", "S2 사진 불러오는 중", function () { s2({ text: SAMPLE.today.fourthMemo.text, loading: "IMG_2041.jpg" }); });
  scene("s2-photo-failed", "S2 사진 첨부 실패", function () { s2({ text: SAMPLE.today.fourthMemo.text, failedName: "IMG_2041.jpg" }); });
  scene("s2-save-failed", "S2 저장 실패", function () { s2({ text: SAMPLE.today.fourthMemo.text, saveFailed: true }); });
  scene("s2-delete-failed", "S2 삭제 실패", function () { var m = today().memos[0]; s2({ id: m.id, key: m.id, text: m.text, deleteFailed: true }); });

  scene("s3-generating", "S3 만드는 중", function () { job(today(), "first"); toS3(); });
  scene("s3-failed", "S3 만들기 실패", function () { today().fail = "error"; toS3(); });
  scene("s3-need-network", "S3 연결 필요", function () { today().fail = "network"; toS3(); });
  scene("s3-no-sentence", "S3 만들 문장 없음", function () { today().noSentence = true; toS3(); });
  scene("s3-delete-failed", "S3 일기 지우기 실패", function () { made(); toS3().deleteFailed = true; });
  scene("s3-diary", "S3 일기 있음(세 줄, 사진 없음)", function () { made(); toS3(); });
  scene("s3-one-line", "S3 한 줄", function () { made().len = "oneLine"; toS3(); });
  scene("s3-page", "S3 한 페이지", function () { made().len = "page"; toS3(); });
  scene("s3-few", "S3 메모 적음", function () { today().memos = today().memos.slice(0, 1); made(); toS3(); });
  scene("s3-same-length", "S3 같은 내용의 길이", function () {
    today().memos = [{ id: "one", time: "22:15", text: today().memos[0].text + " " + today().memos[2].text, photos: [], late: false }];
    made();
    toS3();
  });
  scene("s3-changed", "S3 메모 바뀜", function () {
    made();
    var d = today();
    d.memos[0].text = d.memos[0].text + " " + d.memos[2].text;
    removeById(d, "m2");
    d.memos.push(sampleMemo(TODAY, SAMPLE.today.fourthMemo));
    toS3();
  });
  scene("s3-changed-kept", "S3 메모 바뀜, 그대로 둠", function () {
    made();
    today().memos.push(sampleMemo(TODAY, SAMPLE.today.fourthMemo));
    removeById(today(), "m2");
    today().diary.keptSig = changes(today()).sig;
    toS3();
  });
  scene("s3-diary-only", "S3 일기만 남음", function () { made(); today().memos = []; toS3(); });
  scene("s3-regenerating", "S3 다시 만드는 중", function () { made(); job(today(), "regen"); toS3(); });
  scene("s3-regenerate-failed", "S3 다시 만들기 실패", function () { made(); today().regenFail = "error"; toS3(); });
  scene("s3-regenerate-no-sentence", "S3 다시 만들기 실패(문장 0개)", function () { made(); today().regenFail = "noSentence"; toS3(); });
  scene("s3-empty-body", "S3 본문 비었음", function () {
    made().sentences.threeLines.forEach(function (s) { s.removed = true; });
    toS3();
  });
  scene("s3-after-remove", "S3 뺀 직후", function () {
    made().sentences.threeLines[1].removed = true;
    toS3().toast = { text: t("S3.afterRemove.toast"), undo: function () { setRemoved(top(), sent("threeLines", 1), false); } };
  });
  scene("s3-after-remove-deleted", "S3 뺀 직후(메모 삭제됨)", function () {
    made().sentences.threeLines[1].removed = true;
    removeById(today(), "m2");
    toS3().toast = { text: t("S3.afterRemove.toast"), more: eraseInfo(today()), undo: function () { setRemoved(top(), sent("threeLines", 1), false); } };
  });
  scene("s3-show-sources", "S3 원문 함께 보기", function () { made().showSources = true; showSourcesBelow(toS3()); });
  scene("s3-edited", "S3 직접 고침 문장", function () {
    made();
    var s = sent("threeLines", 0);
    s.text = today().memos[0].text;
    s.edited = true;
    toS3();
  });
  scene("s3-answered", "S3 내 답", function () { made(); answerFirst(); toS3(); });
  scene("s3-save-failed", "S3 저장 실패", function () { made(); toS3().saveFailed = true; });
  scene("s3-photo", "S3 그날 사진", function () { photoOn(today(), 0); made(); toS3(); });
  scene("s3-photo-failed", "S3 사진 불러오기 실패", function () {
    photoOn(today(), 0);
    today().memos[0].photos[0].broken = true;
    made();
    toS3().scrollTo = ".photo-fail";
  });
  scene("s3-source-failed", "S3 원문 불러오기 실패", function () {
    made().showSources = true;
    today().sourceFailed = true;
    toS3().scrollTo = "[data-fk='toggle-sources']";
  });
  scene("s3-copy-disabled", "S3 옮길 문장 없음(버튼 비활성)", function () {
    made().sentences.threeLines.forEach(function (s) { s.removed = true; });
    toS3();
  });

  function s4(len, sid, extra) {
    var layer = { n: "s4", date: TODAY, len: len, sid: sid };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    toS3(layer);
  }
  scene("s4-one", "S4 메모 1개", function () { made(); s4("threeLines", sent("threeLines", 1).id); });
  scene("s4-many", "S4 메모 여러 개", function () { made().len = "oneLine"; s4("oneLine", sent("oneLine", 0).id); });
  scene("s4-interpreted", "S4 해석 문장(시안 A에는 없어 다듬은 문장)", function () { made(); s4("threeLines", firstInterpreted("threeLines").id); });
  scene("s4-edited", "S4 직접 고침", function () {
    made();
    var s = firstInterpreted("threeLines");
    s.text = today().memos[0].text;
    s.edited = true;
    s4("threeLines", s.id);
  });
  scene("s4-answer", "S4 근거가 답", function () { made(); answerFirst(); toS3({ n: "s4", date: TODAY, qid: today().diary.questions[0].id }); });
  scene("s4-photo", "S4 메모에 사진 있음", function () { photoOn(today(), 0); made(); s4("threeLines", sent("threeLines", 0).id); });
  scene("s4-changed", "S4 메모 수정됨", function () { made(); today().memos[1].text = SAMPLE.today.fourthMemo.text; s4("threeLines", sent("threeLines", 1).id); });
  scene("s4-deleted", "S4 메모 삭제됨", function () { made(); removeById(today(), "m2"); s4("threeLines", sent("threeLines", 1).id); });
  scene("s4-late", "S4 나중에 고친 메모의 원문", function () { today().memos[1].late = true; made(); s4("threeLines", sent("threeLines", 1).id); });
  scene("s4-loading", "S4 로딩", function () { made(); s4("threeLines", sent("threeLines", 0).id, { load: "loading" }); });
  scene("s4-failed", "S4 원문 불러오기 실패", function () { made(); s4("threeLines", sent("threeLines", 0).id, { load: "failed" }); });

  function s5(extra) {
    var q = today().diary.questions[0];
    var layer = { n: "s5", date: TODAY, qid: q.id, text: q.answer, editing: !!q.answer, onClose: keepAnswer };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    toS3(layer);
  }
  scene("s5-empty", "S5 빈 입력", function () { made(); s5(); });
  scene("s5-writing", "S5 작성 중", function () { made(); s5({ text: today().memos[0].text }); });
  scene("s5-save-failed", "S5 저장 실패", function () { made(); s5({ text: today().memos[0].text, saveFailed: true }); });
  scene("s5-edit", "S5 저장한 답 고치기", function () { made(); answerFirst(); s5(); });

  function s6(i, extra) {
    var s = sent("threeLines", i);
    var layer = { n: "s6", date: TODAY, len: "threeLines", sid: s.id, text: s.text, onClose: keepSentence };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    toS3(layer);
  }
  scene("s6-unchanged", "S6 변경 없음", function () { made(); s6(1); });
  scene("s6-changed", "S6 변경 있음", function () { made(); s6(1, { text: today().memos[1].text }); });
  scene("s6-empty", "S6 빈 문장", function () { made(); s6(1, { text: "" }); });
  scene("s6-deleted", "S6 메모 삭제됨 문장", function () { made(); removeById(today(), "m2"); s6(1); });
  scene("s6-save-failed", "S6 저장 실패", function () { made(); s6(1, { text: today().memos[1].text, saveFailed: true }); });

  scene("s7-questions", "S7 진입 전 남은 질문", function () { made(); toS3({ n: "s7q", date: TODAY }); });
  scene("s7-no-format", "S7 진행 중, 형식 없음", function () { copy(null); });
  scene("s7-returned", "S7 앱에 복귀(같은 위치)", function () { copy("threeLines", { index: 2 }); });
  scene("s7-reentered", "S7 다시 들어옴(기억한 형식, S3의 길이)", function () { copy("weekly", { index: 2 }); });
  scene("s7-length-switched", "S7 길이를 바꿈(첫 문장)", function () { copy(null, { index: 0 }); today().diary.len = "page"; });
  scene("s7-picker", "S7 형식 선택 중", function () { copy("threeLines"); nav.push({ n: "fmt", date: TODAY }); });
  scene("s7-full-page", "S7 하루 한 쪽", function () { copy("fullPage"); });
  scene("s7-three-lines", "S7 세 줄", function () { copy("threeLines"); });
  scene("s7-weekly", "S7 주간 가로형", function () { copy("weekly"); });
  scene("s7-multi-year", "S7 여러 해 일기", function () { copy("multiYear"); });
  scene("s7-length-changed", "S7 형식 때문에 길이가 바뀜", function () { copy("fullPage", { index: 0, lengthNotice: { from: "threeLines", to: "page" } }); });
  scene("s7-same-length", "S7 형식을 바꿨고 길이는 같음", function () { copy("multiYear"); });
  scene("s7-back-to-none", "S7 '형식 없음'으로 돌아감", function () { copy("fullPage"); store.format = null; });
  scene("s7-nothing", "S7 이 길이에 옮길 것 없음", function () {
    copy(null, { index: 0 });
    today().diary.sentences.threeLines.forEach(function (s) { s.removed = true; });
  });
  scene("s7-end", "S7 끝", function () { copy("threeLines", { index: 3 }); });
  scene("s7-overflow", "S7 글이 칸보다 김, 칸 경계에 걸린 문장", function () { longMemo(); copy("multiYear", { index: 3 }); });
  scene("s7-long-line", "S7 세 줄 형식의 긴 문장", function () { longMemo(); copy("threeLines", { index: 3 }); });
  scene("s7-answer", "S7 내 답이 있음", function () { copy("threeLines", { index: 3 }); answerFirst(); });
  scene("s7-format-failed", "S7 형식 불러오기 실패", function () { copy("weekly", { formatFailed: true }); });

  scene("s8-list", "S8 지난 날 목록", function () { go({ n: "s8" }); });
  scene("s8-statuses", "S8 여러 날짜 상태", function () {
    job(day("2026-12-21"), "first");
    job(day("2026-12-22"), "regen");
    day("2026-12-16").fail = "error";
    day("2026-12-17").memos = [];
    go({ n: "s8" });
  });
  scene("s8-changed", "S8 메모 바뀜, 만들 문장 없음", function () {
    removeById(day(YESTERDAY), "d22m2");
    day("2026-12-21").noSentence = true;
    go({ n: "s8" });
  });
  scene("s8-first", "S8 첫 사용", function () { emptyAll(); go({ n: "s8" }); });
  scene("s8-loading", "S8 로딩", function () { go({ n: "s8", load: "loading" }); });
  scene("s8-load-failed", "S8 불러오기 실패", function () { go({ n: "s8", load: "failed" }); });

  function s9(extra) {
    var m = day(PHOTO_DAY).memos[0];
    var layer = { n: "s9", photo: m.photos[0], time: m.time };
    Object.keys(extra || {}).forEach(function (k) { layer[k] = extra[k]; });
    go({ n: "s8" }, { n: "s1", date: PHOTO_DAY }, layer);
  }
  scene("s9-photo", "S9 사진 크게 보기", function () { s9(); });
  scene("s9-loading", "S9 로딩", function () { s9({ load: "loading" }); });
  scene("s9-failed", "S9 실패", function () { s9({ load: "failed" }); });

  function d1() {
    var m = today().memos[0];
    s2({ id: m.id, key: m.id, text: m.text });
    nav.push({ n: "d1", date: TODAY, id: m.id });
  }
  scene("d1-plain", "D1 메모 삭제 확인", function () { d1(); });
  scene("d1-diary", "D1 일기의 원문에 있는 메모", function () { made(); d1(); });
  scene("d1-generating", "D1 만드는 입력에 있는 메모", function () { job(today(), "first"); d1(); });
  scene("d2", "D2 다시 만들기 확인", function () {
    made();
    sent("threeLines", 0).edited = true;
    sent("threeLines", 2).removed = true;
    removeById(today(), "m2");
    toS3({ n: "d2", date: TODAY });
  });
  scene("d3", "D3 일기 지우기 확인", function () { made(); toS3({ n: "d3", date: TODAY }); });
  scene("d3-no-text", "D3 글 메모 없음", function () { made(); today().memos = []; toS3({ n: "d3", date: TODAY }); });
  scene("d3-regenerating", "D3 다시 만드는 중", function () { made(); job(today(), "regen"); toS3({ n: "d3", date: TODAY }); });

  function pushPhotoMemo() {
    var m = { id: "p1", time: "21:30", text: "", photos: [], late: false };
    today().memos.push(m);
    return m;
  }

  window.PROTO = {
    list: function () {
      return SCENES.map(function (s) { return { id: s.id, desc: s.desc }; });
    },
    show: function (id) {
      var found = SCENES.filter(function (s) { return s.id === id; })[0];
      if (!found) return false;
      releaseWake();
      reset();
      phone.classList.add("no-anim");
      found.fn();
      live.textContent = "";
      stage.textContent = "";
      top().fresh = true;
      render();
      return true;
    }
  };

  phone.addEventListener("pointerdown", function () { phone.classList.remove("no-anim"); });

  reset();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { if (top().n === "s7") render(); });
    document.fonts.addEventListener("loadingdone", function () { if (top().n === "s7") render(); });
  }
  window.addEventListener("resize", function () { if (top().n === "s7") render(); });
})();
