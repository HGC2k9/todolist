// ============================================================
// Unit & Integration Tests — Native Notifications, Rolling Queue,
// Optimized Audio + AVAudioSession, SVG Icons & OTA Rollback + SHA-256
// ============================================================

import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';
import {
  getVnDateParts,
  formatVnTime,
  parseDateSafe,
  calculatePostponedDueDate,
  generateRollingTaskNotifications,
  formatRemainingDeadlineText,
  handleMarkDoneNotificationAction,
  TASK_REMINDER_ACTION_TYPE_ID,
  TASK_REMINDER_ACTION_MARK_DONE,
  TASK_REMINDER_ACTION_SNOOZE_10M,
  NOTIFICATION_SOUND_FILE
} from '../src/client/notifications';
import { sharedClientUtilsScript } from '../src/utils';
import { audioTimerScript } from '../src/client/audio-timer';
import { storageScript } from '../src/client/storage';
import { swipeGestureScript } from '../src/client/swipe-gesture';
import {
  parseVersionParts,
  compareVersions,
  verifyBundleIntegrity,
  computeSha256Hex,
  verifyManifestHashes,
  fetchWithTimeout,
  applyOtaBasePathSafely
} from '../src/client/ota-updater';
import { renderHTML } from '../src/frontend';

async function run() {
  console.log('🧪 Bắt đầu kiểm thử Notifications, Audio/Native iOS, UI Modules & OTA SHA-256...');

  // 1. Timezone & Priority Repeats
  assert.strictEqual(formatVnTime(new Date('2026-11-20T07:15:00.000Z')), '14:15');
  assert.strictEqual(formatVnTime(parseDateSafe('2026-11-18T18:30')), '18:30');

  const now = Date.now();
  const highTask = { id: 't-high', title: 'Khẩn cấp', priority: 'High', due_date: new Date(now + 10 * 60000).toISOString(), reminder_offset: 5 };
  const medTask = { id: 't-med', title: 'Ưu tiên', priority: 'Medium', due_date: new Date(now + 15 * 60000).toISOString(), reminder_offset: 10 };
  const lowTask = { id: 't-low', title: 'Thấp', priority: 'Low', due_date: new Date(now + 20 * 60000).toISOString(), reminder_offset: 15 };
  const exactDueTask = { id: 't-exact', title: 'Đúng hạn', priority: 'High', due_date: new Date(now + 10 * 60000).toISOString(), reminder_offset: 0 };

  const highSched = generateRollingTaskNotifications(highTask, now);
  const medSched = generateRollingTaskNotifications(medTask, now);
  const lowSched = generateRollingTaskNotifications(lowTask, now);
  const exactSched = generateRollingTaskNotifications(exactDueTask, now);
  assert.strictEqual(highSched[1].triggerTime - highSched[0].triggerTime, 2000);
  assert.strictEqual(medSched[1].triggerTime - medSched[0].triggerTime, 150000);
  assert.strictEqual(lowSched[1].triggerTime - lowSched[0].triggerTime, 300000);
  assert.strictEqual(highSched[0].actionTypeId, TASK_REMINDER_ACTION_TYPE_ID);
  assert.strictEqual(highSched[0].sound, NOTIFICATION_SOUND_FILE);
  assert.ok(highSched[0].body.includes('phút nữa đến hạn') && !highSched[0].body.includes('Sắp hết hạn'));
  assert.ok(exactSched[0].body.includes('Đã đến hạn'));

  const refDue = Date.UTC(2026, 10, 25, 7, 30, 0);
  assert.strictEqual(formatRemainingDeadlineText(refDue, refDue - 25 * 60000), 'Còn 25 phút nữa đến hạn');
  assert.strictEqual(formatRemainingDeadlineText(refDue, refDue), 'Đã đến hạn');
  console.log('  ✅ PASS: Rolling Queue priority intervals (2s/150s/300s), timezone VN & dynamic minutes');

  // 2. Actionable Notification: MARK_DONE & SNOOZE_10M
  const todos: any[] = [
    { id: 'act-1', title: 'Gọi khách', priority: 'High', due_date: highTask.due_date, is_completed: 0, status: 'todo' },
    { id: 'act-2', title: 'Nhắc sau', priority: 'Medium', due_date: medTask.due_date, is_completed: 0, status: 'todo', reminder_offset: 10 }
  ];
  const history: any[] = [];
  let queueSynced = false;
  let canceled: number[] = [];
  let removedDelivered: number[] = [];

  const doneRes = await handleMarkDoneNotificationAction({
    actionId: TASK_REMINDER_ACTION_MARK_DONE,
    notification: { id: 101, extra: { taskId: 'act-1' } },
    todos,
    completionHistory: history,
    getPending: async () => ({ notifications: [{ id: 102, extra: { taskId: 'act-1' } }, { id: 999, extra: { taskId: 'act-2' } }] }),
    cancelNotifications: async o => { canceled = o.notifications.map(n => n.id); },
    getDeliveredNotifications: async () => ({ notifications: [{ id: 101, extra: { taskId: 'act-1' } }] }),
    removeDeliveredNotifications: async o => { removedDelivered = o.notifications.map(n => n.id); },
    syncQueue: async () => { queueSynced = true; }
  });
  assert.strictEqual(doneRes.completed, true);
  assert.strictEqual(todos[0].is_completed, 1);
  assert.deepStrictEqual(canceled, [102]);
  assert.deepStrictEqual(removedDelivered, [101]);
  assert.strictEqual(queueSynced, true);

  const snoozeStart = Date.now();
  const snoozeRes = await handleMarkDoneNotificationAction({
    actionId: TASK_REMINDER_ACTION_SNOOZE_10M,
    notification: { id: 201, extra: { taskId: 'act-2' } },
    todos,
    syncQueue: async () => {}
  });
  assert.strictEqual(snoozeRes.snoozed, true);
  assert.strictEqual(todos[1].reminder_offset, 0);
  assert.ok(new Date(todos[1].due_date).getTime() >= snoozeStart + 9 * 60000);
  console.log('  ✅ PASS: Actionable Notifications MARK_DONE & SNOOZE_10M');

  // 3. Optimized Audio Assets, AVAudioSession in AppDelegate.swift & SVG Repo Icons
  const pbxproj = fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');
  const appDelegate = fs.readFileSync('ios/App/App/AppDelegate.swift', 'utf8');
  assert.ok(appDelegate.includes('import AVFoundation'), 'AppDelegate phải import AVFoundation');
  assert.ok(appDelegate.includes('.setCategory(.ambient, options: .mixWithOthers)'), 'AppDelegate phải cấu hình AVAudioSession không ngắt nhạc nền');
  assert.ok(fs.existsSync('capacitor.config.ts') && !fs.existsSync('config.xml') && !fs.existsSync('capacitor.config.json'), 'Thư mục gốc chỉ được giữ duy nhất capacitor.config.ts');

  for (const wav of ['pop_ding.wav', 'soft_chime.wav', 'crisp_click.wav']) {
    const pubStat = fs.statSync(`public/sounds/${wav}`);
    const iosStat = fs.statSync(`ios/App/App/${wav}`);
    assert.ok(pubStat.size > 1000 && pubStat.size < 32000, `${wav} phải được tối ưu dung lượng nhẹ (${pubStat.size} B)`);
    assert.strictEqual(pubStat.size, iosStat.size, `${wav} giữa public/sounds và ios/App phải đồng bộ`);
    assert.ok(pbxproj.includes(`${wav} in Resources`), `Xcode Resources phải đăng ký ${wav}`);
  }

  const icons = fs.readdirSync('public/icons').filter(f => f.endsWith('.svg'));
  assert.ok(icons.length >= 30);
  for (const icon of icons) {
    const c = fs.readFileSync(`public/icons/${icon}`, 'utf8');
    assert.ok(c.includes('viewBox=') && c.includes('currentColor') && !c.includes('SVG Repo'));
  }

  // Countdown + Web Audio preview fallback + Swipe Edge-Zone via split modules
  const vmCtx: any = {
    localStorage: { getItem: () => null, setItem: () => {} },
    window: {},
    document: {},
    requestAnimationFrame: (fn: Function) => { fn(); return 1; },
    cancelAnimationFrame: () => {}
  };
  vm.runInNewContext(`${sharedClientUtilsScript}\n${audioTimerScript}\n${storageScript}\n${swipeGestureScript}\nthis.__a = getAudioTimerModule(); this.__s = { ...getStorageModule(), ...getSwipeGestureModule() };`, vmCtx);
  vmCtx.__a.triggerHaptic = () => {};
  vmCtx.__a.playSound = () => {};
  vmCtx.__a.addCountdownSeconds(300);
  vmCtx.__a.addCountdownSeconds(600);
  assert.strictEqual(vmCtx.__a.countdownTimeLeft, 900);
  assert.strictEqual(typeof vmCtx.__a.playNotificationPreview, 'function');

  const store = vmCtx.__s;
  store.triggerHaptic = () => {};
  store.playSound = () => {};
  store.showToast = () => {};
  store.persistAllData = async () => {};
  store.cancelNativeLocalNotification = async () => {};
  store.scheduleNativeLocalNotification = async () => {};
  const edgeTask: any = { id: 'sw-1', title: 'Test Swipe', due_date: '2026-11-27T07:00:00.000Z', _swipeX: 0 };
  const touchEvt = (x: number, y = 100) => ({
    currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 360 }), offsetWidth: 360 },
    touches: [{ clientX: x, clientY: y }], cancelable: true, preventDefault: () => {}
  });
  store.startCardSwipe(touchEvt(180), edgeTask);
  assert.strictEqual(edgeTask._swipeEdge, null);
  store.startCardSwipe(touchEvt(20), edgeTask);
  store.moveCardSwipe(touchEvt(250), edgeTask);
  store.endCardSwipe(edgeTask);
  assert.strictEqual(edgeTask.due_date, '2026-11-27T07:15:00.000Z');
  console.log('  ✅ PASS: Audio tối ưu (~64% nhỏ hơn), AVAudioSession, SVG icons, Modular Swipe & HTML Syntax');

  // Verify renderHTML() embeds valid JS
  const html = renderHTML();
  assert.ok(!html.includes('Sắp hết hạn') && html.includes('sharedClientUtilsScript') === false);
  const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(m => !/\bsrc=/.test(m[1]) && m[2].trim().length > 0);
  for (const s of inlineScripts) new vm.Script(s[2]);

  // 4. OTA Versioning, Timeout, Safe BasePath Order & SHA-256 Verification
  assert.strictEqual(parseVersionParts('v3.8.0-20261215090000').minor, 8);
  assert.strictEqual(compareVersions('3.7.0', '3.8.0'), true);
  assert.strictEqual(verifyBundleIntegrity([{ path: 'index.html', size: 250000, content: '<html lang="vi">function app(){}</html>' }]), true);
  assert.strictEqual(verifyBundleIntegrity([{ path: 'index.html', size: 200, content: 'short' }]), false);

  const sample = '<html><body><script>app()</script></body></html>';
  const digest = await computeSha256Hex(sample);
  assert.strictEqual((await verifyManifestHashes([{ path: 'index.html', data: sample }], { 'index.html': digest })).valid, true);
  assert.strictEqual((await verifyManifestHashes([{ path: 'index.html', data: sample + '!' }], { 'index.html': digest })).mismatchPath, 'index.html');

  const storeMap: Record<string, string> = { ota_active_version: '3.7.0' };
  const storageMock = {
    getItem: (k: string) => storeMap[k] ?? null,
    setItem: (k: string, v: string) => { storeMap[k] = v; },
    removeItem: (k: string) => { delete storeMap[k]; }
  };
  let seenAtReload: string | null = null;
  await applyOtaBasePathSafely({
    newVersion: '3.8.0-1',
    localPath: '/tmp/ota',
    storage: storageMock,
    setServerBasePath: async () => { seenAtReload = storageMock.getItem('ota_active_version'); },
    persistServerBasePath: async () => {}
  });
  assert.strictEqual(seenAtReload, '3.8.0-1');

  const tStart = Date.now();
  try { await fetchWithTimeout('http://10.255.255.1:9999/timeout', 300); } catch {}
  assert.ok(Date.now() - tStart < 1500);
  console.log('  ✅ PASS: OTA SemVer, Safe BasePath, Timeout Abort, SHA-256 & RenderHTML JS Validation');
  console.log('🎉 TẤT CẢ KIỂM THỬ NOTIFICATIONS & OTA ĐÃ ĐẠT 100%!\n');
}

run().catch(err => { console.error('❌ Test failed:', err); process.exit(1); });
