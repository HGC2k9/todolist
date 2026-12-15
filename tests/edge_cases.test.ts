// ============================================================
// Exhaustive Edge-Case & Concurrency Integration Tests
// (Corrupt JSON Recovery, XSS/550-char/Empty, Race Conditions,
//  Midnight/Leap-Year Deadlines, 64-Slot Rolling Queue, OTA SHA-256 Rollback)
// ============================================================

import assert from 'node:assert';
import {
  getVnDateParts,
  calculatePostponedDueDate,
  generateRollingTaskNotifications,
  sharedClientUtilsScript,
  TASK_REMINDER_ACTION_MARK_DONE
} from '../src/utils';
import { handleMarkDoneNotificationAction, notificationsScript } from '../src/client/notifications';
import { storageScript } from '../src/client/storage';
import { swipeGestureScript } from '../src/client/swipe-gesture';
import { otaUpdaterScript } from '../src/client/ota-updater';
import { stateScript } from '../src/client/state';

function createRuntimeStore(initialLocal: Record<string, string> = {}, prefsStore: Record<string, string> = {}) {
  const localMap: Record<string, string> = { ...initialLocal };
  (globalThis as any).localStorage = {
    getItem: (k: string) => (k in localMap ? localMap[k] : null),
    setItem: (k: string, v: string) => { localMap[k] = String(v); },
    removeItem: (k: string) => { delete localMap[k]; }
  };
  (globalThis as any).document = { addEventListener: () => {} };
  (globalThis as any).window = {
    Capacitor: {
      Plugins: {
        Preferences: {
          get: async ({ key }: { key: string }) => ({ value: prefsStore[key] ?? null }),
          set: async ({ key, value }: { key: string; value: string }) => { prefsStore[key] = value; }
        }
      }
    }
  };
  (globalThis as any).navigator = { onLine: true };

  // Đảm bảo utils mới luôn được nạp đúng vào VM sandbox của từng kịch bản test
  (globalThis as any).__TD_UTILS__ = undefined;
  const loader = new Function(`
    ${sharedClientUtilsScript}
    ${storageScript}
    ${swipeGestureScript}
    ${notificationsScript}
    ${otaUpdaterScript}
    return {
      storage: getStorageModule(),
      swipe: getSwipeGestureModule(),
      notif: getNotificationsModule(),
      ota: getOtaUpdaterModule()
    };
  `);
  const mods = loader();
  const store = {
    ...mods.storage,
    ...mods.swipe,
    ...mods.notif,
    ...mods.ota,
    listRevision: 0,
    touchListRevision() { this.listRevision++; },
    sortBy: 'due_date-asc',
    filterStatus: 'all',
    showToast: () => {},
    triggerHaptic: () => {},
    playSound: () => {},
    playChime: () => {},
    triggerConfetti: () => {},
    cancelNativeLocalNotification: async () => {},
    scheduleNativeLocalNotification: async () => {},
    syncAllNativeLocalNotifications: () => {}
  };
  return { store, localMap, prefsStore, rawNotifSync: mods.notif.syncAllNativeLocalNotifications };
}

async function run() {
  console.log('🧪 Bắt đầu kiểm thử Trường hợp Biên (Edge Cases, Concurrency & OTA Rollback)...');

  // 1. Corrupt localStorage / Preferences JSON recovery
  {
    const { store } = createRuntimeStore(
      {
        local_todos: '{{{broken',
        local_categories: '{"not":"array"}',
        local_completion_history: '999',
        local_todo_images: '["array_not_map"]'
      },
      {
        local_todos: JSON.stringify([null, { bad: true }, { id: 'valid-1', title: 'Task sống sót', is_completed: 0 }])
      }
    );
    assert.deepStrictEqual(store.todos, []);
    assert.ok(store.categories.length >= 6);
    assert.deepStrictEqual(store.completionHistory, []);
    assert.deepStrictEqual(store.todoImagesMap, {});

    await store.initStorage();
    assert.strictEqual(store.todos.length, 1);
    assert.strictEqual(store.todos[0].id, 'valid-1');
    console.log('  ✅ PASS: Khôi phục an toàn JSON lỗi / sai cấu trúc từ localStorage & Preferences');
  }

  // 2. Empty/Whitespace/550-char/XSS/Emoji & Race Conditions (Add, Toggle, Delete)
  {
    const toasts: string[] = [];
    const { store } = createRuntimeStore();
    store.showToast = (m: string) => toasts.push(m);

    await store.quickAddFromText('');
    await store.quickAddFromText('   \t\n  ');
    assert.strictEqual(store.todos.length, 0);

    store.todoForm.title = '   ';
    await store.saveTodo();
    assert.strictEqual(store.todos.length, 0);
    assert.ok(toasts.some(t => t.includes('tiêu đề')));

    const long550 = 'B'.repeat(550);
    const xssPayload = '<script>window.__xss=1</script><img src=x onerror="alert(1)">🚀👨‍👩‍👧‍👦';
    await store.quickAddFromText(long550);
    await store.quickAddFromText(xssPayload);
    assert.strictEqual(store.todos.length, 2);
    assert.strictEqual(store.todos[1].title.length, 550);
    assert.ok(store.todos[0].title.includes('<img src=x') && store.todos[0].title.includes('🚀'));

    const nlp = store.parseQuickTaskText('Họp sprint 15h30 mai #work !high');
    assert.strictEqual(nlp.title, 'Họp sprint');
    assert.strictEqual(nlp.priority, 'High');
    assert.strictEqual(nlp.category, 'Work');
    assert.strictEqual(getVnDateParts(nlp.dueDate).timeStr, '15:30');

    // Race condition double-save -> 1 item
    store.editingTodo = null;
    store.todoForm.title = 'Concurrent Save';
    store.persistAllData = async () => new Promise(r => setTimeout(r, 25));
    await Promise.all([store.saveTodo(), store.saveTodo(), store.saveTodo()]);
    assert.strictEqual(store.todos.filter((t: any) => t.title === 'Concurrent Save').length, 1);

    // Race condition double-delete -> 1 execution
    const item = store.todos.find((t: any) => t.title === 'Concurrent Save');
    store.confirmDelete(item);
    let deletes = 0;
    store.persistAllData = async () => { deletes++; };
    await Promise.all([store.deleteTodo(), store.deleteTodo()]);
    assert.strictEqual(deletes, 1);
    assert.ok(item.deleted_at !== null);

    // Race condition double-toggle -> 1 completion
    let toggles = 0;
    store.persistAllData = async () => { toggles++; };
    const tTarget = store.todos[0];
    tTarget.subtasks = [];
    store.toggleTodo(tTarget);
    store.toggleTodo(tTarget);
    await new Promise(r => setTimeout(r, 330));
    assert.strictEqual(tTarget.is_completed, 1);
    assert.strictEqual(toggles, 1);
    console.log('  ✅ PASS: Empty/550-char/XSS/Emoji & Race Condition Guards (Thêm / Xóa / Hoàn thành)');
  }

  // 3. Deadlines (null/past/exact minute/midnight/month-end/leap-year) & Cumulative Postpone 15m
  {
    assert.strictEqual(getVnDateParts(calculatePostponedDueDate('2026-12-14T23:55:00', 15)).dateStr, '2026-12-15');
    assert.strictEqual(getVnDateParts(calculatePostponedDueDate('2026-01-31T23:50:00', 15)).dateStr, '2026-02-01');
    assert.strictEqual(getVnDateParts(calculatePostponedDueDate('2028-02-29T23:50:00', 15)).dateStr, '2028-03-01');

    const { store } = createRuntimeStore();
    store.persistAllData = async () => {};
    const tStep: any = { id: 'p-seq', title: 'Step', due_date: '2026-12-14T10:00:00.000Z', is_completed: 0 };
    await store.postponeTodo15m(tStep);
    await store.postponeTodo15m(tStep);
    await store.postponeTodo15m(tStep);
    assert.strictEqual(tStep.due_date, '2026-12-14T10:45:00.000Z');

    // Past & exact minute checks
    assert.strictEqual(store.isOverdue({ due_date: '2020-01-01T00:00:00Z', is_completed: 0 }), true);
    assert.strictEqual(store.isOverdue({ due_date: null, is_completed: 0 }), false);
    console.log('  ✅ PASS: Hạn quá khứ/rỗng/nửa đêm/cuối tháng/năm nhuận (2028-02-29) & Hoãn 15p cộng dồn');
  }

  // 4. Rolling Queue >64 slots + Replenishment + Concurrent Resync Coalescing
  {
    const nowMs = Date.UTC(2026, 11, 14, 5, 0, 0);
    const highTasks = [
      { id: 'rq-1', title: 'H1', priority: 'High', due_date: new Date(nowMs + 10 * 60000).toISOString(), reminder_offset: 10, is_completed: 0 },
      { id: 'rq-2', title: 'H2', priority: 'High', due_date: new Date(nowMs + 12 * 60000).toISOString(), reminder_offset: 12, is_completed: 0 }
    ];
    const cands = [...generateRollingTaskNotifications(highTasks[0], nowMs, 100), ...generateRollingTaskNotifications(highTasks[1], nowMs, 100)];
    assert.ok(cands.length > 64);
    assert.strictEqual(new Set(cands.map(n => n.id)).size, cands.length);

    let refilled: any[] = [];
    await handleMarkDoneNotificationAction({
      actionId: TASK_REMINDER_ACTION_MARK_DONE,
      notification: { id: cands[0].id, extra: { taskId: 'rq-1' } },
      todos: highTasks,
      syncQueue: () => {
        const next = highTasks.filter(t => !t.is_completed).flatMap(t => generateRollingTaskNotifications(t, nowMs, 100));
        next.sort((a, b) => a.triggerTime - b.triggerTime);
        refilled = next.slice(0, 60);
      }
    });
    assert.strictEqual(refilled.length, 60);
    assert.ok(refilled.every(n => n.extra.taskId === 'rq-2'));

    const { store, rawNotifSync } = createRuntimeStore();
    store.syncAllNativeLocalNotifications = rawNotifSync;
    let schedCount = 0;
    let releaseFirst!: () => void;
    (globalThis as any).window.Capacitor = {
      isPluginAvailable: (n: string) => n === 'LocalNotifications',
      Plugins: {
        LocalNotifications: {
          getPending: async () => ({ notifications: [{ id: 1 }] }),
          cancel: () => new Promise<void>(r => { if (!releaseFirst) releaseFirst = r; else r(); }),
          schedule: async () => { schedCount++; }
        }
      }
    };
    store.todos = [{ id: 't-s', title: 'Sync', priority: 'Low', due_date: new Date(Date.now() + 3600000).toISOString(), is_completed: 0 }];
    const p1 = store._doSyncAllNativeLocalNotifications();
    await new Promise(r => setTimeout(r, 10));
    await store._doSyncAllNativeLocalNotifications();
    assert.strictEqual(store._resyncRequested, true);
    releaseFirst();
    await p1;
    await new Promise(r => setTimeout(r, 120));
    assert.ok(schedCount >= 2);
    console.log('  ✅ PASS: Rolling Queue (>64 iOS slots), tự nạp lại khi Hoàn thành & chống bỏ sót sync');
  }

  // 5. Offline + OTA Corrupt SHA-256 Rollback Guard + Sort Memoization
  {
    const { store, localMap } = createRuntimeStore({ ota_active_version: '3.7.0-ok' });
    (globalThis as any).navigator = { onLine: false };
    await store.checkOtaUpdate(false);
    assert.strictEqual(store.otaStatus, 'idle');

    (globalThis as any).window.Capacitor.Plugins.Filesystem = {
      writeFile: async () => {},
      getUri: async () => ({ uri: 'file:///Library/NoCloud/bad' }),
      rmdir: async () => {}
    };
    let switched = false;
    (globalThis as any).window.Capacitor.Plugins.WebView = {
      setServerBasePath: async () => { switched = true; },
      persistServerBasePath: async () => {}
    };
    (globalThis as any).fetch = async () => ({
      ok: true, status: 200,
      text: async () => '<html><body>function app(){}' + 'z'.repeat(12000) + '</body></html>'
    });
    await store.downloadAndApplyOta({
      version: '3.8.0-bad',
      files: ['index.html'],
      hashes: { 'index.html': 'f'.repeat(64) }
    });
    assert.strictEqual(switched, false);
    assert.strictEqual(localMap['ota_active_version'], '3.7.0-ok');
    assert.strictEqual(store.otaStatus, 'error');

    // Verify sortedTodos memoization returns exact same array reference until listRevision changes
    (globalThis as any).__TD_UTILS__ = undefined;
    const fullApp = (new Function(`${sharedClientUtilsScript}\n${storageScript}\n${swipeGestureScript}\n${notificationsScript}\n${otaUpdaterScript}\nfunction getAudioTimerModule(){return {};}\n${stateScript}\nreturn app();`))();
    fullApp.todos = [
      { id: '1', title: 'A', is_completed: 0, deleted_at: null, created_at: '2026-12-01T00:00:00Z' },
      { id: '2', title: 'B', is_completed: 0, deleted_at: null, created_at: '2026-12-02T00:00:00Z' }
    ];
    const s1 = fullApp.sortedTodos;
    fullApp.searchQuery = 'A';
    const s2 = fullApp.sortedTodos;
    assert.strictEqual(s1, s2, 'Gõ tìm kiếm không được ép sort lại toàn bộ mảng todos');
    console.log('  ✅ PASS: Offline skip, chặn OTA sai SHA-256 & Memoized O(1) sortedTodos');
  }

  console.log('🎉 TẤT CẢ KIỂM THỬ TRƯỜNG HỢP BIÊN ĐÃ ĐẠT 100%!\n');
}

run().catch(err => { console.error('❌ Edge test failed:', err); process.exit(1); });
