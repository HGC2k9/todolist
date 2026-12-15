// ============================================================
// Headless Playwright E2E & Multi-Viewport UI Audit
// Tests built production dist/ on iPhone SE (375x812) & Pro Max (430x932)
// in BOTH Light & Dark Modes
// ============================================================

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(path.resolve(process.cwd(), 'package.json'));
const { chromium } = require('@playwright/test');

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.css': 'text/css; charset=utf-8'
};

function startDistServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function launchBrowser() {
  for (const channel of ['chrome', 'msedge', undefined]) {
    try { return await chromium.launch({ headless: true, ...(channel ? { channel } : {}) }); } catch {}
  }
  throw new Error('Không tìm thấy Chrome/Edge/Chromium để chạy E2E');
}

async function runAudit() {
  const { server, baseUrl } = await startDistServer();
  const browser = await launchBrowser();

  try {
    console.log('🌐 E2E Audit Server running at ' + baseUrl);

    // ─── Scenario 1: Corrupt localStorage JSON Recovery, Offline/4s Timeout & SW Guard ───
    {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', e => pageErrors.push(e.message));
      page.on('console', msg => {
        if (msg.type() === 'error') {
          const text = msg.text();
          if (!text.includes('ERR_INTERNET_DISCONNECTED') && !text.includes('net::ERR_FAILED')) pageErrors.push(text);
        }
      });

      await page.addInitScript(() => {
        localStorage.setItem('local_todos', '{{{CORRUPT');
        localStorage.setItem('local_categories', '{"bad":1}');
        localStorage.setItem('local_completion_history', '123');
        localStorage.setItem('local_todo_images', '[]');
      });
      await page.route('https://hgc2k9.github.io/**', route => route.abort('failed'));
      await page.route('https://fonts.googleapis.com/**', route => route.abort('failed'));

      await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => Boolean(window.__APP_BOOTED__ && document.querySelector('#search-input')));
      await page.waitForTimeout(300);

      const state = await page.evaluate(() => {
        const d = window.Alpine.$data(document.documentElement);
        return {
          booted: window.__APP_BOOTED__,
          todosLen: d.todos.length,
          catsLen: d.categories.length,
          swOnWeb: globalThis.__TD_UTILS__.shouldRegisterServiceWorker(window),
          swOnNative: globalThis.__TD_UTILS__.shouldRegisterServiceWorker({
            Capacitor: { isNativePlatform: () => true }, location: { protocol: 'capacitor:' }, navigator: { serviceWorker: {} }
          })
        };
      });
      assert.strictEqual(state.booted, true);
      assert.strictEqual(state.todosLen, 0);
      assert.ok(state.catsLen >= 6);
      assert.strictEqual(state.swOnWeb, true);
      assert.strictEqual(state.swOnNative, false);
      assert.strictEqual(pageErrors.length, 0, 'Scenario 1 console/page errors: ' + pageErrors.join('; '));
      console.log('  ✅ PASS E2E #1: Khôi phục JSON lỗi, Offline không treo & SW chỉ bật trên Web');
      await context.close();
    }

    // ─── Scenario 2: Empty/550-char/XSS/Race Guard + Proof Lightbox + Single-Card DOM Identity ───
    {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', e => pageErrors.push(e.message));
      page.on('console', msg => { if (msg.type() === 'error') pageErrors.push(msg.text()); });

      await page.route('https://hgc2k9.github.io/**', route =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: '3.0.0' }) })
      );
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => Boolean(window.__APP_BOOTED__ && window.Alpine));

      await page.fill('#search-input', '    ');
      await page.press('#search-input', 'Enter');
      await page.waitForTimeout(80);
      assert.strictEqual(await page.evaluate(() => window.Alpine.$data(document.documentElement).todos.length), 0);

      await page.fill('#search-input', '<script>window.__xssFired=true</script><img src=x onerror="window.__xssFired=true">🚀🔥 Việc Xss');
      await page.press('#search-input', 'Enter');
      await page.waitForTimeout(100);
      await page.fill('#search-input', 'X'.repeat(550));
      await page.press('#search-input', 'Enter');
      await page.waitForTimeout(100);

      // Verify rapid double save & single-card DOM node identity on pin/postpone (sibling card DOM is NOT recreated!)
      const res = await page.evaluate(async () => {
        const d = window.Alpine.$data(document.documentElement);
        d.filterStatus = 'all';
        d.todoForm.title = 'Race Save Card';
        await Promise.all([d.saveTodo(), d.saveTodo(), d.saveTodo()]);
        await Promise.resolve();
        const cards = d.filteredSortedTodos;
        const siblingElBefore = document.getElementById('todo-card-' + cards[1].id);
        await d.postponeTodo15m(cards[0]);
        await new Promise(r => setTimeout(r, 30));
        const siblingElAfter = document.getElementById('todo-card-' + cards[1].id);
        return {
          xssFired: window.__xssFired,
          rapidCount: d.todos.filter(t => t.title === 'Race Save Card').length,
          siblingSameDomNode: siblingElBefore !== null && siblingElBefore === siblingElAfter,
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth
        };
      });
      assert.strictEqual(res.xssFired, undefined);
      assert.strictEqual(res.rapidCount, 1);
      assert.strictEqual(res.siblingSameDomNode, true, 'Hoãn 15p thẻ khác không được hủy/vẽ lại DOM node thẻ anh em');
      assert.ok(res.scrollW <= res.clientW, `Tràn ngang chuỗi 550 ký tự: ${res.scrollW} > ${res.clientW}`);

      // Proof Image & Lightbox
      const pngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';
      await page.evaluate(async (url) => {
        const d = window.Alpine.$data(document.documentElement);
        d.activePhotoTodoId = d.todos[0].id;
        await d.saveProofDataUrl(url, 'proof.png');
        d.openLightbox(d.getTodoImages(d.todos[0].id)[0].image_data);
      }, pngBase64);
      await page.waitForTimeout(120);
      const lbW = await page.evaluate(() => document.querySelector('img[alt="Phóng to ảnh"]')?.naturalWidth || 0);
      assert.ok(lbW > 0, 'Ảnh trong Lightbox phải hiển thị');
      await page.keyboard.press('Escape');
      assert.strictEqual(pageErrors.length, 0, 'Scenario 2 console/page errors: ' + pageErrors.join('; '));
      console.log('  ✅ PASS E2E #2: XSS an toàn, 550 ký tự 0 tràn ngang, giữ nguyên DOM thẻ anh em & Lightbox OK');
      await context.close();
    }

    // ─── Scenario 3: 210+ Items, Swipe Edge-Zone & 4 Viewports (375x812 & 430x932, Light & Dark) ───
    const viewports = [
      { width: 375, height: 812, name: '375x812' },
      { width: 430, height: 932, name: '430x932' }
    ];
    for (const vp of viewports) {
      for (const dark of [false, true]) {
        const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true });
        const page = await context.newPage();
        const pageErrors = [];
        page.on('pageerror', e => pageErrors.push(e.message));
        page.on('console', msg => { if (msg.type() === 'error') pageErrors.push(msg.text()); });
        await page.route('https://hgc2k9.github.io/**', route =>
          route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: '3.0.0' }) })
        );

        await page.addInitScript((isDark) => {
          localStorage.setItem('darkMode', String(isDark));
          const now = Date.now();
          const todos = [];
          for (let i = 0; i < 210; i++) {
            todos.push({
              id: 'item_' + i,
              title: i === 0 ? ('Stress dài ' + 'Z'.repeat(120)) : ('Việc #' + i),
              description: i === 0 ? 'Mô tả '.repeat(25) : '',
              category: ['Work', 'Personal', 'Study', 'Health'][i % 4],
              priority: ['High', 'Medium', 'Low'][i % 3],
              repeat_mode: i % 10 === 0 ? 'daily' : 'none',
              due_date: i % 3 === 0 ? new Date(now + (i + 5) * 60000).toISOString() : null,
              is_pinned: i === 1 ? 1 : 0,
              is_completed: i >= 190 ? 1 : 0,
              status: i >= 190 ? 'completed' : 'todo',
              deleted_at: null,
              position: i,
              created_at: new Date(now - i * 1000).toISOString(),
              updated_at: new Date(now - i * 1000).toISOString()
            });
          }
          localStorage.setItem('local_todos', JSON.stringify(todos));
        }, dark);

        await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => Boolean(window.__APP_BOOTED__ && window.Alpine?.$data(document.documentElement)?.todos?.length === 210));
        await page.waitForTimeout(250);

        const audit = await page.evaluate(() => {
          const d = window.Alpine.$data(document.documentElement);
          d.filterStatus = 'all';
          const swList = document.documentElement.scrollWidth;
          const cw = document.documentElement.clientWidth;

          // Kiểm tra FAB & Bottom Tab Bar không chồng lấn; Header không đè Main
          const fab = document.querySelector('button[aria-label="Thêm công việc mới"]');
          const nav = document.querySelector('nav[aria-label="Điều hướng chính"]');
          let fabOverlap = false;
          if (fab && nav) {
            const r1 = fab.getBoundingClientRect();
            const r2 = nav.getBoundingClientRect();
            if (r1.width > 0 && r2.width > 0) {
              fabOverlap = (r1.left < r2.right && r1.right > r2.left) && (r1.top < r2.bottom && r1.bottom > r2.top);
            }
          }

          const s0 = performance.now();
          d.searchQuery = 'Việc #19';
          const found = d.filteredSortedTodos.length;
          const searchMs = performance.now() - s0;
          d.searchQuery = '';

          d.setViewMode('calendar');
          const swCal = document.documentElement.scrollWidth;
          d.setViewMode('list');
          return { noOverflow: swList <= cw && swCal <= cw, fabOverlap, found, searchMs };
        });

        assert.strictEqual(audit.noOverflow, true, `Overflow tại ${vp.name} dark=${dark}`);
        assert.strictEqual(audit.fabOverlap, false, `FAB đè Bottom Tab Bar tại ${vp.name} dark=${dark}`);
        assert.ok(audit.found > 0 && audit.searchMs < 150, `Search 210 items chậm: ${audit.searchMs}ms`);

        if (vp.width === 375 && !dark) {
          const swipe = await page.evaluate(async () => {
            const d = window.Alpine.$data(document.documentElement);
            const t1 = d.filteredSortedTodos[0];
            const t2 = d.filteredSortedTodos[1];
            const cardEl = document.getElementById('todo-card-' + t1.id);
            const rect = cardEl.getBoundingClientRect();
            const evt = (el, cx, cy = rect.top + 25) => ({
              currentTarget: el, touches: [{ clientX: cx, clientY: cy }], cancelable: true, preventDefault: () => {}
            });

            // 1. Vùng giữa khóa cứng + nhỏ hơn ngưỡng phải nhả về 0 không kẹt
            d.startCardSwipe(evt(cardEl, rect.left + rect.width * 0.5), t1);
            d.moveCardSwipe(evt(cardEl, rect.left + rect.width * 0.8), t1);
            const centerX = t1._swipeX || 0;
            d.endCardSwipe(t1);

            d.startCardSwipe(evt(cardEl, rect.left + 15), t1);
            d.moveCardSwipe(evt(cardEl, rect.left + 40), t1);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            d.endCardSwipe(t1);
            const microResetTransform = cardEl.style.transform;

            // 2. Mở mép trái thẻ 1 rồi kéo thẻ 2 tự đóng thẻ 1
            d.startCardSwipe(evt(cardEl, rect.left + 20), t1);
            d.moveCardSwipe(evt(cardEl, rect.left + 115), t1);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            d.endCardSwipe(t1);
            const t1Open = t1._swipeX;

            const card2 = document.getElementById('todo-card-' + t2.id);
            d.startCardSwipe(evt(card2, rect.left + rect.width - 20), t2);
            const t1Closed = t1._swipeX;
            d.moveCardSwipe(evt(card2, rect.left + 30), t2);
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            d.endCardSwipe(t2);
            return { centerX, microResetTransform, t1Open, t1Closed };
          });
          assert.strictEqual(swipe.centerX, 0);
          assert.strictEqual(swipe.microResetTransform, 'translate3d(0px, 0px, 0px)');
          assert.ok(swipe.t1Open > 0);
          assert.strictEqual(swipe.t1Closed, 0);
        }

        assert.strictEqual(pageErrors.length, 0, `Errors tại ${vp.name} dark=${dark}: ${pageErrors.join('; ')}`);
        console.log(`  ✅ PASS E2E #3 [${vp.name} | ${dark ? 'Dark' : 'Light'}]: 210 items search=${audit.searchMs.toFixed(1)}ms, overflow=0px, overlap=false, 0 errors`);
        await context.close();
      }
    }

    console.log('🎉 TẤT CẢ KIỂM THỬ HEADLESS E2E MULTI-VIEWPORT ĐẠT 100%!');
  } finally {
    await browser.close();
    server.close();
  }
}

runAudit().catch(err => { console.error('❌ E2E FAILED:', err); process.exit(1); });
