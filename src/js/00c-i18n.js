/* src/js/00c-i18n.js — Full English UI layer (active ONLY when S.lang === "en"; 100% no-op in PL/both/learn) */
(function (root) {
  "use strict";
  const EXACT = new Map();
  const PATTERNS = [];
  const ORIG_TXT = new WeakMap();
  const ORIG_ATTR = new WeakMap();
  const ATTRS = ["placeholder", "title", "aria-label"];
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "PRE", "CODE", "TEXTAREA", "NOSCRIPT"]);
  let observer = null;
  let applying = false;
  let rafId = 0;
  let lastLang = null;

  function isEn() {
    try { return typeof S !== "undefined" && S && S.lang === "en"; } catch (e) { return false; }
  }

  function I18N_ADD(exactObj, patternArr) {
    if (exactObj && typeof exactObj === "object") {
      for (const [k, v] of Object.entries(exactObj)) {
        if (k && typeof v === "string") EXACT.set(k.trim(), v);
      }
    }
    if (Array.isArray(patternArr)) {
      for (const item of patternArr) {
        if (Array.isArray(item) && item.length >= 2 && (item[0] instanceof RegExp || Object.prototype.toString.call(item[0]) === "[object RegExp]")) {
          PATTERNS.push(item);
        }
      }
    }
  }

  function translateStr(raw) {
    if (!raw || typeof raw !== "string") return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    let out = EXACT.get(trimmed);
    if (out === undefined) {
      let cur = trimmed;
      let changed = false;
      for (let i = 0; i < PATTERNS.length; i++) {
        const [re, rep] = PATTERNS[i];
        if (re.test(cur)) {
          cur = cur.replace(re, rep);
          changed = true;
        }
      }
      if (!changed) return raw;
      out = cur;
    }
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    return lead + out + trail;
  }

  function T(pl, en, vars) {
    let s = isEn() ? (en != null ? en : translateStr(pl)) : pl;
    if (vars && typeof s === "string") {
      for (const [k, v] of Object.entries(vars)) {
        s = s.replaceAll("{" + k + "}", String(v));
      }
    }
    return s;
  }

  function processTextNode(node, en) {
    const cur = node.nodeValue;
    if (!cur || !cur.trim()) return;
    if (en) {
      if (!ORIG_TXT.has(node)) ORIG_TXT.set(node, cur);
      const src = ORIG_TXT.get(node);
      const tr = translateStr(src);
      if (tr !== cur) node.nodeValue = tr;
    } else if (ORIG_TXT.has(node)) {
      const orig = ORIG_TXT.get(node);
      if (cur !== orig) node.nodeValue = orig;
      ORIG_TXT.delete(node);
    }
  }

  function processAttrs(el, en) {
    if (!el || el.nodeType !== 1) return;
    if (en) {
      let map = ORIG_ATTR.get(el);
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (!v) continue;
        if (!map) { map = {}; ORIG_ATTR.set(el, map); }
        if (!(a in map)) map[a] = v;
        const tr = translateStr(map[a]);
        if (tr !== v) el.setAttribute(a, tr);
      }
    } else if (ORIG_ATTR.has(el)) {
      const map = ORIG_ATTR.get(el);
      for (const [a, orig] of Object.entries(map)) {
        if (el.getAttribute(a) !== orig) el.setAttribute(a, orig);
      }
      ORIG_ATTR.delete(el);
    }
  }

  function walk(node, en) {
    if (!node) return;
    if (node.nodeType === 3) {
      const p = node.parentElement;
      if (p && !SKIP_TAGS.has(p.tagName) && p.getAttribute("lang") !== "en" && !p.closest("[data-no-i18n]")) {
        processTextNode(node, en);
      }
      return;
    }
    if (node.nodeType !== 1) return;
    if (SKIP_TAGS.has(node.tagName) || node.hasAttribute("data-no-i18n")) return;
    processAttrs(node, en);
    for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
      walk(ch, en);
    }
  }

  function stopObserver() {
    if (observer) { observer.disconnect(); observer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function startObserver() {
    if (observer || typeof MutationObserver === "undefined" || !document.body) return;
    const pending = new Set();
    const flush = () => {
      rafId = 0;
      if (!isEn()) { pending.clear(); return; }
      applying = true;
      try {
        for (const n of pending) {
          if (n.isConnected) walk(n, true);
        }
      } finally {
        pending.clear();
        applying = false;
      }
    };
    observer = new MutationObserver(muts => {
      if (applying || !isEn()) return;
      for (const m of muts) {
        if (m.type === "childList") {
          for (const n of m.addedNodes) pending.add(n);
        } else if (m.type === "characterData") {
          pending.add(m.target);
        } else if (m.type === "attributes" && ATTRS.includes(m.attributeName)) {
          pending.add(m.target);
        }
      }
      if (pending.size && !rafId) rafId = requestAnimationFrame(flush);
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function applyI18n(target) {
    if (typeof document === "undefined" || !document.body) return;
    const en = isEn();
    if (!en && lastLang !== "en" && !target) return;
    lastLang = en ? "en" : "pl";
    try { document.documentElement.lang = en ? "en" : "pl"; } catch (e) {}
    applying = true;
    try {
      walk(target || document.body, en);
      if (document.title) {
        if (en) {
          if (!applyI18n._origTitle) applyI18n._origTitle = document.title;
          document.title = translateStr(applyI18n._origTitle);
        } else if (applyI18n._origTitle) {
          document.title = applyI18n._origTitle;
        }
      }
    } finally {
      applying = false;
    }
    if (en) startObserver();
    else stopObserver();
  }

  root.I18N_ADD = I18N_ADD;
  root.I18N_TR = translateStr;
  root.I18N_IS_EN = isEn;
  root.I18N_T = T;
  root.applyI18n = applyI18n;
  root.I18N_STATS = () => ({ exact: EXACT.size, patterns: PATTERNS.length });
})(typeof window !== "undefined" ? window : globalThis);
