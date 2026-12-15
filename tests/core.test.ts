// ============================================================
// Unit & Integration Tests — Core Utils, Recurring, Export (0 & 200+), SW Guard
// ============================================================

import assert from 'node:assert';
import {
  getVnDateParts,
  checkAndResetRecurringTasks,
  isTodoForToday,
  calculateStreak,
  calculateStreakFromTodos,
  parseTaskFromText,
  safeJsonParse
} from '../src/utils';
import { shouldRegisterServiceWorker, renderServiceWorker } from '../src/sw';
import { generateIcs, exportTodosJson, validateAndParseImportJson, escapeIcs, formatIcsDate } from '../src/export';
import type { Todo } from '../src/types';

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}`);
    throw err;
  }
}

console.log('🧪 Bắt đầu kiểm thử Core Utils, Recurring, Export & SW Isolation...');

// 1. Timezone & Recurring Reset
test('getVnDateParts tính đúng VN UTC+7 và Chủ nhật (dayOfWeek = 0)', () => {
  const fri = getVnDateParts(new Date('2026-11-13T05:00:00Z')); // 12:00 VN
  assert.strictEqual(fri.dateStr, '2026-11-13');
  assert.strictEqual(fri.timeStr, '12:00');
  assert.strictEqual(fri.dayOfWeek, 5);
  const sun = getVnDateParts(new Date('2026-11-15T15:00:00Z'));
  assert.strictEqual(sun.dayOfWeek, 0);
  assert.strictEqual(sun.dateStr, '2026-11-15');
});

test('checkAndResetRecurringTasks: Daily chỉ reset sau 00:01 VN & uncheck subtasks', () => {
  const todos = [{
    id: 'd-001', title: 'Uống nước sáng', repeat_mode: 'daily', is_completed: 1, status: 'completed',
    updated_at: new Date(Date.UTC(2026, 10, 25, 10, 0, 0)).toISOString(),
    due_date: new Date(Date.UTC(2026, 10, 25, 1, 0, 0)).toISOString(),
    subtasks: [{ id: 's1', title: '500ml', is_completed: 1 }]
  }];
  assert.strictEqual(checkAndResetRecurringTasks(todos, Date.UTC(2026, 10, 25, 17, 0, 30)), false);
  assert.strictEqual(todos[0].is_completed, 1);

  assert.strictEqual(checkAndResetRecurringTasks(todos, Date.UTC(2026, 10, 25, 17, 1, 10)), true);
  assert.strictEqual(todos[0].is_completed, 0);
  assert.strictEqual(todos[0].status, 'todo');
  assert.strictEqual(todos[0].subtasks[0].is_completed, 0);
  assert.strictEqual(getVnDateParts(todos[0].due_date).dateStr, '2026-11-26');
  assert.strictEqual(getVnDateParts(todos[0].due_date).timeStr, '08:00');
});

test('checkAndResetRecurringTasks: Weekly chỉ reset sau 00:01 Thứ 2 VN', () => {
  const todos = [{
    id: 'w-001', title: 'Họp thứ 4', repeat_mode: 'weekly', is_completed: 1, status: 'completed',
    updated_at: new Date(Date.UTC(2026, 10, 22, 8, 0, 0)).toISOString(), // Chủ nhật 15:00 VN
    due_date: new Date(Date.UTC(2026, 10, 18, 2, 0, 0)).toISOString(),   // Thứ 4 tuần trước 09:00 VN
    subtasks: [{ id: 'ws1', title: 'Slide', is_completed: 1 }]
  }];
  assert.strictEqual(checkAndResetRecurringTasks(todos, Date.UTC(2026, 10, 22, 17, 0, 40)), false);
  assert.strictEqual(checkAndResetRecurringTasks(todos, Date.UTC(2026, 10, 22, 17, 1, 5)), true);
  assert.strictEqual(todos[0].is_completed, 0);
  assert.strictEqual(todos[0].subtasks[0].is_completed, 0);
  assert.strictEqual(getVnDateParts(todos[0].due_date).dateStr, '2026-11-25');
});

test('isTodoForToday chỉ lọc đúng việc hôm nay (UTC+7), loại bỏ việc xóa/khác ngày/không hạn', () => {
  const nowMs = Date.UTC(2026, 10, 26, 7, 0, 0); // Thứ 5 26/11 14:00 VN
  const todayIso = new Date(nowMs).toISOString();
  assert.strictEqual(isTodoForToday({ id: '1', repeat_mode: 'none', due_date: '2026-11-26T18:00' }, nowMs), true);
  assert.strictEqual(isTodoForToday({ id: '2', repeat_mode: 'daily', due_date: '2026-11-25T09:00' }, nowMs), true);
  assert.strictEqual(isTodoForToday({ id: '3', repeat_mode: 'weekly', due_date: '2026-12-03T09:00' }, nowMs), true);
  assert.strictEqual(isTodoForToday({ id: '4', repeat_mode: 'weekly', due_date: '2026-11-27T09:00' }, nowMs), false);
  assert.strictEqual(isTodoForToday({ id: '5', repeat_mode: 'daily', deleted_at: todayIso }, nowMs), false);
  assert.strictEqual(isTodoForToday({ id: '6', repeat_mode: 'none', due_date: '2026-11-27T09:00', is_completed: 1, updated_at: todayIso }, nowMs), false);
  assert.strictEqual(isTodoForToday({ id: '7', repeat_mode: 'none', due_date: null, created_at: todayIso }, nowMs), false);
});

// 2. Service Worker Isolation (Web vs Capacitor Native)
test('Service Worker chỉ bật trên Web, tắt hoàn toàn trên Capacitor Native & scheme capacitor/ionic', () => {
  assert.strictEqual(shouldRegisterServiceWorker({
    Capacitor: { isNativePlatform: () => true },
    location: { protocol: 'capacitor:' },
    navigator: { serviceWorker: {} }
  }), false);
  assert.strictEqual(shouldRegisterServiceWorker({
    Capacitor: { isNativePlatform: () => false },
    location: { protocol: 'ionic:' },
    navigator: { serviceWorker: {} }
  }), false);
  assert.strictEqual(shouldRegisterServiceWorker({
    location: { protocol: 'https:' },
    navigator: { serviceWorker: {} }
  }), true);
  const swCode = renderServiceWorker();
  assert.ok(swCode.includes("url.protocol !== 'http:' && url.protocol !== 'https:'"), 'SW fetch phải chặn scheme Capacitor');
});

// 3. Export (.ics & .json) on 0 items & 220 items
test('Export/Import hoạt động chuẩn từ danh sách rỗng (0 item) đến danh sách lớn (220 items)', () => {
  assert.strictEqual(escapeIcs('Họp; dự án, quan trọng\nChi tiết'), 'Họp\\; dự án\\, quan trọng\\nChi tiết');
  assert.strictEqual(formatIcsDate(new Date('2026-11-14T10:30:00Z')), '20261114T103000Z');

  // 0 item list
  const emptyIcs = generateIcs([]);
  assert.ok(emptyIcs.includes('BEGIN:VCALENDAR') && !emptyIcs.includes('BEGIN:VEVENT'));
  const emptyJson = exportTodosJson([]);
  assert.strictEqual(validateAndParseImportJson(emptyJson).length, 0);

  // 220 items stress export/import
  const bulk: Todo[] = Array.from({ length: 220 }, (_, i) => ({
    id: `bulk-${i}`,
    title: `Công việc #${i} 🚀`,
    description: 'Chi tiết ' + i,
    category: i % 2 === 0 ? 'Work' : 'Personal',
    priority: i % 3 === 0 ? 'High' : 'Medium',
    due_date: i % 4 === 0 ? null : '2026-12-20T09:00:00Z',
    is_completed: i >= 200 ? 1 : 0,
    reminder_offset: 15,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z'
  }));
  const bulkIcs = generateIcs(bulk);
  assert.strictEqual((bulkIcs.match(/BEGIN:VEVENT/g) || []).length, 165);
  assert.ok(bulkIcs.includes('TRIGGER:-PT15M'));
  const importedBulk = validateAndParseImportJson(exportTodosJson(bulk));
  assert.strictEqual(importedBulk.length, 220);
  assert.strictEqual(importedBulk[0].title, 'Công việc #0 🚀');
});

// 4. Streak, Safe JSON & NLP
test('calculateStreak, safeJsonParse & parseTaskFromText xử lý chuẩn tiếng Việt, #tags & JSON hỏng', () => {
  const now = Date.now();
  const DAY = 86400000;
  assert.strictEqual(calculateStreak([now, now - DAY, now - 2 * DAY], now), 3);
  assert.strictEqual(calculateStreak([now - 10 * DAY], now), 0);
  assert.strictEqual(calculateStreakFromTodos([{ is_completed: 1, updated_at: new Date(now).toISOString() }], 0, now), 1);

  assert.deepStrictEqual(safeJsonParse('{{{broken', []), []);
  assert.strictEqual(safeJsonParse<string[]>('["a"]', [], v => (Array.isArray(v) ? v : [])).length, 1);

  const p1 = parseTaskFromText('Họp team 15h mai #work !high');
  assert.strictEqual(p1.title, 'Họp team');
  assert.strictEqual(p1.priority, 'High');
  assert.strictEqual(p1.category, 'Work');
  assert.deepStrictEqual(p1.tags, ['work']);
  assert.ok(p1.dueDate !== null);

  const p2 = parseTaskFromText('họp dự án 7h kém 15 tối');
  assert.strictEqual(p2.title, 'Họp dự án');
  assert.strictEqual(new Date(p2.dueDate!).getUTCHours(), 11);
  assert.strictEqual(new Date(p2.dueDate!).getUTCMinutes(), 45);
});

console.log('🎉 TẤT CẢ KIỂM THỬ CORE UTILS, EXPORT & SW ĐÃ ĐẠT 100%!\n');
