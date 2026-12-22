#!/usr/bin/env node
/**
 * Smoke E2E — Pokédex / Gym / CardFlow
 * Użycie:
 *   node tests/smoke-e2e.mjs
 *   SITE_DIR=~/docker/karty/pages-repo node tests/smoke-e2e.mjs
 *   BASE_URL=http://127.0.0.1:10005 node tests/smoke-e2e.mjs
 *   SAVE_SCREENSHOTS=1 node tests/smoke-e2e.mjs
 *   CHECK_NO_PRIVATE=1 SITE_DIR=./pages-repo node tests/smoke-e2e.mjs
 */

import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { chromium } from 'playwright';

const BASE_URL_ENV = process.env.BASE_URL?.trim() || '';
const SITE_DIR = path.resolve(
  (process.env.SITE_DIR || '.').replace(/^~(?=$|\/|\\)/, os.homedir())
);
const ARTIFACTS_DIR = path.resolve(process.env.ARTIFACTS_DIR || 'test-artifacts');
const SAVE_SCREENSHOTS = process.env.SAVE_SCREENSHOTS === '1';
const ALLOW_WORKER_MUTATIONS = process.env.ALLOW_WORKER_MUTATIONS === '1';
const CHECK_NO_PRIVATE = process.env.CHECK_NO_PRIVATE === '1';
const SETTLE_MS = Number(process.env.SETTLE_MS || 900);
const NAV_TIMEOUT_MS = Number(process.env.NAV_TIMEOUT_MS || 20000);

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile-s23', width: 360, height: 740 },
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const results = [];
function record(status, scope, name, detail = '') {
  results.push({ status, scope, name, detail });
  const icon =
    status === 'PASS' ? '[PASS]' :
    status === 'WARN' ? '[WARN]' :
    status === 'FAIL' ? '[FAIL]' :
    '[UNV ]';
  console.log(`${icon} ${scope} :: ${name}${detail ? ` — ${detail}` : ''}`);
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function startStaticServer(rootDir) {
  const server = http.createServer(async (req, res) => {
    try {
      const rawUrl = (req.url || '/').split('?')[0];
      let decoded;
      try {
        decoded = decodeURIComponent(rawUrl);
      } catch {
        res.writeHead(400).end('Bad Request');
        return;
      }

      const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
      let filePath = path.resolve(rootDir, rel);

      if (filePath !== rootDir && !filePath.startsWith(rootDir + path.sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }

      let stat;
      try {
        stat = await fs.stat(filePath);
        if (stat.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          stat = await fs.stat(filePath);
        }
      } catch {
        res.writeHead(404).end('Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const body = await fs.readFile(filePath);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(body);
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const addr = server.address();
  return { server, url: `http://127.0.0.1:${addr.port}/` };
}

async function checkLocalAssets(rootDir) {
  const scope = 'assets';
  if (CHECK_NO_PRIVATE) {
    const privateMarkers = ['bot-taktyki', 'bot-taktyki.json', '.env', 'wrangler.toml'];
    const found = [];
    for (const marker of privateMarkers) {
      if (await exists(path.join(rootDir, marker))) found.push(marker);
    }
    if (found.length) {
      record('FAIL', scope, 'brak plików prywatnych w buildzie Pages', `znaleziono: ${found.join(', ')}`);
    } else {
      record('PASS', scope, 'brak plików prywatnych w buildzie Pages');
    }
  }

  for (const jsonRel of ['data/battle-academy.json', 'data/campaign.json', 'data/campaign-talie.json']) {
    const full = path.join(rootDir, jsonRel);
    if (!(await exists(full))) {
      record('NIEZWERYFIKOWANE', scope, jsonRel, 'plik nie istnieje w SITE_DIR (może być osadzony w DATA)');
      continue;
    }
    try {
      const raw = await fs.readFile(full, 'utf8');
      JSON.parse(raw);
      const imgRefs = [...new Set(raw.match(/img\/[A-Za-z0-9._\-\/]+\.(?:webp|png|jpg|jpeg)/g) || [])];
      const missing = [];
      for (const ref of imgRefs) {
        if (!(await exists(path.join(rootDir, ref)))) missing.push(ref);
      }
      if (missing.length) {
        record('FAIL', scope, `${jsonRel} (referencje obrazków)`, `brak: ${missing.join(', ')}`);
      } else {
        record('PASS', scope, `${jsonRel}`, `JSON poprawny, sprawdzono obrazków: ${imgRefs.length}`);
      }
    } catch (err) {
      record('FAIL', scope, `${jsonRel}`, `błąd parsowania: ${err.message}`);
    }
  }

  const trainersDir = path.join(rootDir, 'img/trainers');
  if (await exists(trainersDir)) {
    const files = (await fs.readdir(trainersDir)).filter((f) => /\.(webp|png|jpg|jpeg)$/i.test(f));
    if (files.length >= 15) {
      record('PASS', scope, 'img/trainers/', `znaleziono ${files.length} plików`);
    } else {
      record('WARN', scope, 'img/trainers/', `znaleziono ${files.length} plików (oczekiwano ~15 portretów)`);
    }
  } else {
    record('NIEZWERYFIKOWANE', scope, 'img/trainers/', 'katalog nieobecny w SITE_DIR');
  }
}

async function clickFirstVisibleByText(page, selector, regex, timeout = 2500) {
  const handles = await page.locator(selector).all();
  for (const loc of handles) {
    try {
      if (!(await loc.isVisible())) continue;
      const text = ((await loc.textContent()) || '').replace(/\s+/g, ' ').trim();
      const aria = ((await loc.getAttribute('aria-label')) || '').trim();
      const title = ((await loc.getAttribute('title')) || '').trim();
      if (regex.test(text) || regex.test(aria) || regex.test(title)) {
        await loc.click({ timeout });
        return { clicked: true, label: text || aria || title };
      }
    } catch {
      // Spróbuj następnego kandydata
    }
  }
  return { clicked: false, label: null };
}

async function inspectOverflow(page) {
  return page.evaluate(() => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > innerWidth + 2) {
        offenders.push({
          tag: el.tagName.toLowerCase(),
          id: el.id || null,
          cls: typeof el.className === 'string' ? el.className.trim().slice(0, 60) : null,
          right: Math.round(r.right),
        });
        if (offenders.length >= 6) break;
      }
    }
    return { scrollWidth, innerWidth, hasOverflow: scrollWidth > innerWidth + 1, offenders };
  });
}

async function getThemeSnapshot(page) {
  return page.evaluate(() => ({
    htmlClass: document.documentElement.className,
    bodyClass: document.body.className,
    htmlTheme: document.documentElement.getAttribute('data-theme'),
    bodyTheme: document.body.getAttribute('data-theme'),
    bg: getComputedStyle(document.body).backgroundColor,
    color: getComputedStyle(document.body).color,
  }));
}

async function checkVisibleDuplicates(page, labelRegex) {
  return page.evaluate((src) => {
    const rx = new RegExp(src, 'i');
    const nodes = [...document.querySelectorAll('button, a, [role="tab"], [role="button"]')];
    let inDom = 0;
    let visible = 0;
    for (const el of nodes) {
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!rx.test(txt)) continue;
      inDom++;
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      if (r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden') {
        visible++;
      }
    }
    return { inDom, visible };
  }, labelRegex.source);
}

async function runViewportSuite(browser, baseUrl, vp) {
  const scope = vp.name;
  const origin = new URL(baseUrl).origin;

  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    isMobile: vp.width <= 500,
    hasTouch: vp.width <= 500,
  });

  const page = await context.newPage();
  page.setDefaultTimeout(NAV_TIMEOUT_MS);

  const consoleErrors = [];
  const pageErrors = [];
  const sameOriginHttpErrors = [];
  const externalHttpErrors = [];
  const requestFailures = [];
  const blockedWorkerMutations = [];
  const workerGetRequests = [];
  const mockedWorkerRequests = [];

  await page.route('**/*', async (route) => {
    const req = route.request();
    const u = req.url();
    if (/workers\.dev/i.test(u)) {
      if (!ALLOW_WORKER_MUTATIONS) {
        if (req.method() !== 'GET' && req.method() !== 'HEAD') {
          blockedWorkerMutations.push(`${req.method()} ${u}`);
          await route.abort('blockedbyclient');
          return;
        }
        const pathname = new URL(u).pathname;
        const body = /\/rooms(?:\/|$)/i.test(pathname) ? '{"rooms":[]}' : '{}';
        mockedWorkerRequests.push(`${req.method()} ${u}`);
        await route.fulfill({
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'access-control-allow-origin': '*',
          },
          body,
        });
        return;
      }
      workerGetRequests.push(`${req.method()} ${u}`);
    }
    await route.continue();
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 260));
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message.slice(0, 260));
  });
  page.on('requestfailed', (req) => {
    const reason = req.failure()?.errorText || 'unknown';
    if (reason === 'net::ERR_BLOCKED_BY_CLIENT' && /workers\.dev/i.test(req.url())) return;
    requestFailures.push(`${req.url()} (${reason})`);
  });
  page.on('response', (res) => {
    const status = res.status();
    if (status < 400) return;
    const u = res.url();
    const entry = `${status} ${u}`;
    if (u.startsWith(origin)) {
      sameOriginHttpErrors.push(entry);
    } else {
      externalHttpErrors.push(entry);
    }
  });

  const maybeShot = async (name) => {
    if (!SAVE_SCREENSHOTS) return;
    await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
    const file = path.join(ARTIFACTS_DIR, `${vp.name}__${name}.png`);
    await page.screenshot({ path: file, fullPage: false });
  };

  try {
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: NAV_TIMEOUT_MS });
    await page.waitForTimeout(SETTLE_MS + 600);

    const title = await page.title();
    if (title) {
      record('PASS', scope, 'ładowanie strony głównej', `title="${title}"`);
    } else {
      record('WARN', scope, 'ładowanie strony głównej', 'pusty <title>');
    }

    // Przełącznik języka PL + EN (rzeczywisty DOM: select#langSel + ukryty div#langSeg)
    const langInfo = await page.evaluate(() => {
      const isVis = (el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        const st = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && st.display !== 'none' && st.visibility !== 'hidden' && Number(st.opacity) > 0;
      };
      const sel = document.querySelector('select#langSel');
      const selHasPlEn = !!sel && [...sel.options].some((o) => /^PL\s*\+\s*EN$/i.test((o.textContent || '').trim()));
      const selVis = isVis(sel) && selHasPlEn;
      const segButtons = [...document.querySelectorAll('#langSeg button, button')].filter((b) =>
        /^PL\s*\+\s*EN$/i.test((b.textContent || '').replace(/\s+/g, ' ').trim())
      );
      const segBtnVis = segButtons.filter(isVis).length;
      const visibleControls = (selVis ? 1 : 0) + segBtnVis;
      return {
        visibleControls,
        selPresent: !!sel,
        selHasPlEn,
        selVis,
        segBtnTotal: segButtons.length,
        segBtnVis,
      };
    });
    if (langInfo.visibleControls > 1) {
      record(
        'WARN',
        scope,
        'przełącznik języka PL + EN',
        `widocznych naraz: ${langInfo.visibleControls} (select#langSel=${langInfo.selVis}, button=${langInfo.segBtnVis}/${langInfo.segBtnTotal})`
      );
    } else if (langInfo.visibleControls === 1) {
      const kind = langInfo.selVis ? 'select#langSel' : 'button';
      record(
        'PASS',
        scope,
        'przełącznik języka PL + EN',
        `widoczny 1 (${kind}; ukryte przyciski #langSeg: ${langInfo.segBtnTotal - langInfo.segBtnVis})`
      );
    } else {
      record(
        'NIEZWERYFIKOWANE',
        scope,
        'przełącznik języka PL + EN',
        `widocznych: 0 (select#langSel=${langInfo.selPresent}, button=${langInfo.segBtnTotal})`
      );
    }

    // 1. Przeklikanie głównych modułów (rzeczywisty DOM: nav#modeNav a[data-mn="..."])
    const tabs = [
      { key: 'pokedex', selector: 'nav#modeNav a[data-mn="dex"]', rx: /Pok[eé]dex/i },
      { key: 'gym', selector: 'nav#modeNav a[data-mn="gym"]', rx: /\bGym\b/i },
      { key: 'deck-lab', selector: 'nav#modeNav a[data-mn="lab"]', rx: /Deck\s*Lab/i, optionalHiddenInPages: true },
      { key: 'karty', selector: 'nav#modeNav a[data-mn="flow"]', rx: /^.*Karty.*$/i },
    ];

    for (const tab of tabs) {
      const direct = page.locator(tab.selector).first();
      const directCount = await direct.count();
      let clicked = false;
      let label = null;
      let hiddenReason = null;

      if (directCount > 0) {
        const state = await direct.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const st = getComputedStyle(el);
          return {
            display: st.display,
            visibility: st.visibility,
            pointerEvents: st.pointerEvents,
            ariaCurrent: el.getAttribute('aria-current'),
            w: r.width,
            h: r.height,
            text: (el.textContent || '').replace(/\s+/g, ' ').trim(),
          };
        });
        if (state.w > 0 && state.h > 0 && state.display !== 'none' && state.visibility !== 'hidden') {
          if (state.ariaCurrent === 'page' && state.pointerEvents === 'none') {
            clicked = true;
            label = `${state.text} (aktywna)`;
          } else {
            try {
              await direct.click({ timeout: 3500 });
              clicked = true;
              label = state.text;
            } catch (err) {
              hiddenReason = `click error: ${err.message.split('\n')[0]}`;
            }
          }
        } else {
          hiddenReason = `ukryta w DOM (display: ${state.display})`;
        }
      }

      if (!clicked && !hiddenReason) {
        const fallback = await clickFirstVisibleByText(
          page,
          'nav a, nav button, header a, header button, [role="tab"]',
          tab.rx
        );
        clicked = fallback.clicked;
        label = fallback.label;
      }

      if (!clicked) {
        if (tab.optionalHiddenInPages && hiddenReason && hiddenReason.startsWith('ukryta w DOM')) {
          record('PASS', scope, `zakładka ${tab.key}`, `celowo ${hiddenReason} w buildzie Pages`);
        } else {
          record(
            'NIEZWERYFIKOWANE',
            scope,
            `zakładka ${tab.key}`,
            hiddenReason || 'nie znaleziono widocznego przycisku w nawigacji'
          );
        }
        continue;
      }
      await page.waitForTimeout(SETTLE_MS);
      await maybeShot(`tab-${tab.key}`);

      if (vp.width <= 500) {
        const ov = await inspectOverflow(page);
        if (ov.hasOverflow) {
          record(
            'FAIL',
            scope,
            `overflow ${tab.key}`,
            `scrollWidth=${ov.scrollWidth} > innerWidth=${ov.innerWidth}; przykłady=${JSON.stringify(ov.offenders)}`
          );
        } else {
          record('PASS', scope, `overflow ${tab.key}`, `${ov.scrollWidth}/${ov.innerWidth}`);
        }
      } else {
        record('PASS', scope, `otwarcie zakładki ${tab.key}`, `kliknięto "${label}"`);
      }

      // Dodatkowe sprawdzenie podzakładek w Gym
      if (tab.key === 'gym') {
        for (const sub of [
          { key: 'graj', rx: /\bGraj\b/i },
          { key: 'battle-academy', rx: /Battle\s*Academy/i },
          { key: 'multiplayer', rx: /Multiplayer/i },
          { key: 'przygoda', rx: /Przygoda|Droga po odznak/i },
        ]) {
          const subRes = await clickFirstVisibleByText(page, 'button, a, [role="tab"]', sub.rx);
          if (!subRes.clicked) {
            record('NIEZWERYFIKOWANE', scope, `gym:${sub.key}`, 'nie znaleziono widocznego przycisku');
            continue;
          }
          await page.waitForTimeout(SETTLE_MS);
          await maybeShot(`gym-${sub.key}`);
          if (sub.key === 'przygoda') {
            const brokenImgs = await page.evaluate(() =>
              [...document.querySelectorAll('img')]
                .filter((img) => {
                  const r = img.getBoundingClientRect();
                  return r.width > 0 && r.height > 0 && (!img.complete || img.naturalWidth === 0);
                })
                .map((img) => img.getAttribute('src'))
                .slice(0, 10)
            );
            if (brokenImgs.length) {
              record('FAIL', scope, 'gym:przygoda (obrazki)', `niedoładowane: ${brokenImgs.join(', ')}`);
            } else {
              record('PASS', scope, 'gym:przygoda (obrazki)', 'widoczne <img> załadowane poprawnie');
            }
          } else {
            record('PASS', scope, `gym:${sub.key}`, `kliknięto "${subRes.label}"`);
          }
        }
      }
    }

    // 2. Test przełączania 3 skórek (wróć na Pokédex)
    await clickFirstVisibleByText(page, 'nav a, nav button, header a, header button, [role="tab"]', /Pok[eé]dex/i);
    await page.waitForTimeout(400);

    const beforeTheme = await getThemeSnapshot(page);
    const ldRes = await clickFirstVisibleByText(
      page,
      'button',
      /☀|☾|🌙|motyw|theme|jasn|ciemn/i
    );
    if (ldRes.clicked) {
      await page.waitForTimeout(350);
      const afterLD = await getThemeSnapshot(page);
      const changed = JSON.stringify(beforeTheme) !== JSON.stringify(afterLD);
      record(
        changed ? 'PASS' : 'NIEZWERYFIKOWANE',
        scope,
        'skórka jasna/ciemna',
        changed ? `bg: ${beforeTheme.bg} -> ${afterLD.bg}` : `kliknięto "${ldRes.label}", brak wykrytej zmiany stylu`
      );
      await maybeShot('theme-toggled-ld');
      if (vp.width <= 500) {
        const ov = await inspectOverflow(page);
        record(
          ov.hasOverflow ? 'FAIL' : 'PASS',
          scope,
          'overflow skórka jasna/ciemna',
          `${ov.scrollWidth}/${ov.innerWidth}`
        );
      }
    } else {
      record('NIEZWERYFIKOWANE', scope, 'skórka jasna/ciemna', 'nie znaleziono przycisku motywu');
    }

    // Przełącznik Retro (wykluczamy przycisk "🎮 Graj")
    const beforeRetro = await getThemeSnapshot(page);
    const retroRes = await clickFirstVisibleByText(
      page,
      'button',
      /^\s*🎮\s*$|retro|sk[óo]rk/i
    );
    if (retroRes.clicked && !/graj/i.test(retroRes.label || '')) {
      await page.waitForTimeout(350);
      const afterRetro = await getThemeSnapshot(page);
      const changed = JSON.stringify(beforeRetro) !== JSON.stringify(afterRetro);
      record(
        changed ? 'PASS' : 'NIEZWERYFIKOWANE',
        scope,
        'skórka Retro',
        changed ? `bg: ${beforeRetro.bg} -> ${afterRetro.bg}` : `kliknięto "${retroRes.label}", brak wykrytej zmiany stylu`
      );
      await maybeShot('theme-retro');
      if (vp.width <= 500) {
        const ov = await inspectOverflow(page);
        record(
          ov.hasOverflow ? 'FAIL' : 'PASS',
          scope,
          'overflow skórka Retro',
          `${ov.scrollWidth}/${ov.innerWidth}`
        );
      }
    } else {
      record('NIEZWERYFIKOWANE', scope, 'skórka Retro', 'nie znaleziono jednoznacznego przycisku Retro');
    }

    // 3. Zbiorczy raport błędów środowiska przeglądarki
    if (pageErrors.length) {
      record('FAIL', scope, 'pageerror', pageErrors.join(' | '));
    } else {
      record('PASS', scope, 'pageerror', '0 wyjątków nieobsłużonych');
    }

    if (consoleErrors.length) {
      record('FAIL', scope, 'console.error', consoleErrors.slice(0, 5).join(' | '));
    } else {
      record('PASS', scope, 'console.error', '0 błędów konsoli');
    }

    const nonFaviconSameOrigin = sameOriginHttpErrors.filter((e) => !/\/favicon\.ico$/i.test(e));
    const faviconErrors = sameOriginHttpErrors.filter((e) => /\/favicon\.ico$/i.test(e));
    if (nonFaviconSameOrigin.length) {
      record('FAIL', scope, 'HTTP >= 400 (same-origin)', nonFaviconSameOrigin.slice(0, 8).join(' | '));
    } else {
      record('PASS', scope, 'HTTP >= 400 (same-origin)', '0 błędów');
    }
    if (faviconErrors.length) {
      record('WARN', scope, 'favicon.ico', faviconErrors.join(' | '));
    }
    if (externalHttpErrors.length) {
      record('WARN', scope, 'HTTP >= 400 (zewnętrzne)', externalHttpErrors.slice(0, 6).join(' | '));
    }
    if (requestFailures.length) {
      record('WARN', scope, 'requestfailed', requestFailures.slice(0, 6).join(' | '));
    }
    if (blockedWorkerMutations.length) {
      record('WARN', scope, 'zablokowane zapisy do Worker', blockedWorkerMutations.join(' | '));
    }
    if (mockedWorkerRequests.length) {
      record('PASS', scope, 'zmockowane GET do Worker', `${mockedWorkerRequests.length} req (${mockedWorkerRequests.join(', ')})`);
    }
    if (workerGetRequests.length) {
      record('PASS', scope, 'wywołania GET do Worker', `${workerGetRequests.length} req w trakcie testu`);
    }
  } finally {
    await context.close();
  }
}

async function main() {
  let staticServer = null;
  let browser = null;
  const startUrl = BASE_URL_ENV || null;

  try {
    if (!startUrl) {
      await checkLocalAssets(SITE_DIR);
      staticServer = await startStaticServer(SITE_DIR);
    } else {
      record('NIEZWERYFIKOWANE', 'assets', 'lokalna inspekcja plików', 'pominięto (użyto BASE_URL)');
    }

    const targetUrl = startUrl || staticServer.url;
    console.log(`\nUruchamiam smoke E2E na: ${targetUrl} (SAVE_SCREENSHOTS=${SAVE_SCREENSHOTS ? 1 : 0})\n`);

    browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    for (const vp of VIEWPORTS) {
      await runViewportSuite(browser, targetUrl, vp);
    }
  } finally {
    if (browser) await browser.close();
    if (staticServer) await new Promise((resolve) => staticServer.server.close(resolve));
  }

  const summary = {
    timestamp: new Date().toISOString(),
    target: BASE_URL_ENV || SITE_DIR,
    counts: {
      PASS: results.filter((r) => r.status === 'PASS').length,
      WARN: results.filter((r) => r.status === 'WARN').length,
      FAIL: results.filter((r) => r.status === 'FAIL').length,
      NIEZWERYFIKOWANE: results.filter((r) => r.status === 'NIEZWERYFIKOWANE').length,
    },
    results,
  };

  await fs.mkdir(ARTIFACTS_DIR, { recursive: true });
  await fs.writeFile(path.join(ARTIFACTS_DIR, 'smoke-report.json'), JSON.stringify(summary, null, 2), 'utf8');

  console.log('\nPodsumowanie:', JSON.stringify(summary.counts));
  if (summary.counts.FAIL > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
