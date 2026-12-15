// ============================================================
// Shared Single-Source Utilities — DateTime (UTC+7), Local NLP,
// Streak, Recurring Reset, Rolling Notification Queue & Safe JSON
// ============================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

// <SHARED_CLIENT_START>
export interface ParsedTask {
  title: string;
  dueDate: string | null;
  priority: 'Low' | 'Medium' | 'High';
  tags: string[];
  category: string;
}

export const TASK_REMINDER_ACTION_TYPE_ID = 'TASK_REMINDER_ACTIONS';
export const TASK_REMINDER_ACTION_MARK_DONE = 'MARK_DONE';
export const TASK_REMINDER_ACTION_SNOOZE_10M = 'SNOOZE_10M';
export const NOTIFICATION_SOUND_FILE = 'pop_ding.wav';

export function safeJsonParse<T>(raw: unknown, fallback: T, validate?: (parsed: any) => T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return typeof validate === 'function' ? validate(parsed) : ((parsed ?? fallback) as T);
  } catch {
    return fallback;
  }
}

export function shouldRegisterServiceWorker(win: any): boolean {
  if (!win) return false;
  if (win.Capacitor?.isNativePlatform?.()) return false;
  const proto = String(win.location?.protocol || '').toLowerCase();
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') return false;
  return Boolean(win.navigator && 'serviceWorker' in win.navigator && (proto === 'https:' || proto === 'http:'));
}

export function getVnDateParts(dateOrMsOrStr?: any) {
  let ms: number;
  if (dateOrMsOrStr === undefined || dateOrMsOrStr === null || dateOrMsOrStr === '') {
    ms = Date.now();
  } else if (typeof dateOrMsOrStr === 'number') {
    ms = dateOrMsOrStr;
  } else if (dateOrMsOrStr instanceof Date) {
    ms = dateOrMsOrStr.getTime();
  } else {
    const s = String(dateOrMsOrStr).trim();
    const match = s.match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})[T ]([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?/);
    if (match && !s.endsWith('Z') && !/[+-][0-9]{2}:[0-9]{2}$/.test(s)) {
      const year = parseInt(match[1], 10);
      const month = parseInt(match[2], 10) - 1;
      const day = parseInt(match[3], 10);
      const hours = parseInt(match[4], 10);
      const minutes = parseInt(match[5], 10);
      const seconds = match[6] ? parseInt(match[6], 10) : 0;
      const pad = (n: number) => String(n).padStart(2, '0');
      return {
        year, month, day, hours, minutes, seconds,
        timeStr: `${pad(hours)}:${pad(minutes)}`,
        dateStr: `${year}-${pad(month + 1)}-${pad(day)}`,
        inputStr: `${year}-${pad(month + 1)}-${pad(day)}T${pad(hours)}:${pad(minutes)}`,
        dayOfWeek: new Date(Date.UTC(year, month, day)).getUTCDay()
      };
    }
    const d = new Date(s);
    ms = isNaN(d.getTime()) ? Date.now() : d.getTime();
  }

  const vnTime = new Date(ms + 7 * 3600 * 1000);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth();
  const day = vnTime.getUTCDate();
  const dayOfWeek = vnTime.getUTCDay();
  const hours = vnTime.getUTCHours();
  const minutes = vnTime.getUTCMinutes();
  const seconds = vnTime.getUTCSeconds();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timeStr = `${pad(hours)}:${pad(minutes)}`;
  const dateStr = `${year}-${pad(month + 1)}-${pad(day)}`;
  const inputStr = `${year}-${pad(month + 1)}-${pad(day)}T${pad(hours)}:${pad(minutes)}`;
  return { year, month, day, dayOfWeek, hours, minutes, seconds, timeStr, dateStr, inputStr };
}

export function formatVnTime(dateOrMsOrStr: any): string {
  if (!dateOrMsOrStr) return '';
  return getVnDateParts(dateOrMsOrStr).timeStr;
}

export function formatVnDateTime(dateInput: string | Date | number): string {
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput);
    const vn = getVnDateParts(d.getTime());
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${vn.timeStr} (${pad(vn.day)}/${pad(vn.month + 1)}/${vn.year})`;
  } catch {
    return String(dateInput);
  }
}

export function parseDateSafe(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;
  const s = String(dateStr).trim();
  if (!s) return null;

  if (s.endsWith('Z') || /[+-][0-9]{2}:[0-9]{2}$/.test(s)) {
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    d.setSeconds(0, 0);
    return d;
  }

  const match = s.match(/^([0-9]{4})-([0-9]{2})-([0-9]{2})[T ]([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?/);
  if (match) {
    const year = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const day = parseInt(match[3], 10);
    const hour = parseInt(match[4], 10);
    const minute = parseInt(match[5], 10);
    const d = new Date(Date.UTC(year, month, day, hour, minute, 0, 0) - 7 * 3600 * 1000);
    if (!isNaN(d.getTime())) return d;
  }

  const fallback = new Date(s);
  if (isNaN(fallback.getTime())) return null;
  fallback.setSeconds(0, 0);
  return fallback;
}

export function calculatePostponedDueDate(
  currentDueDate: string | null | undefined,
  addMinutes: number = 15,
  nowMs: number = Date.now()
): string {
  const cur = parseDateSafe(currentDueDate);
  const baseMs = cur && !isNaN(cur.getTime()) ? cur.getTime() : Math.round(nowMs / 60000) * 60000;
  return new Date(baseMs + addMinutes * 60 * 1000).toISOString();
}

export function getNotificationId(idStr: string): number {
  if (!idStr) return 1;
  let hash = 0;
  const s = String(idStr);
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash) + s.charCodeAt(i);
    hash |= 0;
  }
  return (Math.abs(hash) % 2147483647) || 1;
}

export function getPriorityWarningMinutes(priority: string): number {
  const p = String(priority || '').toLowerCase();
  if (p === 'low') return 5;
  if (p === 'medium') return 15;
  if (p === 'high') return 30;
  return 15;
}

export function formatRemainingDeadlineText(dueDateOrMs: any, nowMs: number = Date.now()): string {
  if (dueDateOrMs === null || dueDateOrMs === undefined || dueDateOrMs === '') return '';
  let dueMs: number | null = null;
  if (typeof dueDateOrMs === 'number') {
    dueMs = dueDateOrMs;
  } else if (dueDateOrMs instanceof Date) {
    dueMs = dueDateOrMs.getTime();
  } else if (typeof dueDateOrMs === 'object') {
    const parsed = parseDateSafe(dueDateOrMs.due_date);
    dueMs = parsed ? parsed.getTime() : null;
  } else {
    const parsed = parseDateSafe(String(dueDateOrMs));
    dueMs = parsed ? parsed.getTime() : null;
  }
  if (dueMs === null || isNaN(dueMs)) return '';

  const diffMs = dueMs - nowMs;
  if (diffMs <= 0) return 'Đã đến hạn';
  const mins = Math.ceil(diffMs / 60000);
  return mins <= 0 ? 'Đã đến hạn' : `Còn ${mins} phút nữa đến hạn`;
}

export function formatSmartReminderDate(dateStr: string, nowMs: number = Date.now()): string {
  if (!dateStr) return '';
  const d = parseDateSafe(dateStr);
  if (!d) return '';
  const vn = getVnDateParts(d);
  const nowVn = getVnDateParts(nowMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  if (vn.dateStr === nowVn.dateStr) return `Hôm nay, ${vn.timeStr}`;
  if (vn.dateStr === getVnDateParts(nowMs + 86400000).dateStr) return `Ngày mai, ${vn.timeStr}`;
  if (vn.dateStr === getVnDateParts(nowMs - 86400000).dateStr) return `Hôm qua, ${vn.timeStr}`;
  return `${pad(vn.day)}/${pad(vn.month + 1)}/${vn.year} ${vn.timeStr}`;
}

export function formatTodoDueDateLabel(todo: any, nowMs: number = Date.now()): string {
  if (!todo || !todo.due_date) return '';
  const d = parseDateSafe(todo.due_date);
  if (!d) return '';
  const vn = getVnDateParts(d);
  const pad = (n: number) => String(n).padStart(2, '0');
  const mode = todo.repeat_mode || 'none';
  if (mode === 'daily') return `Hàng ngày, ${vn.timeStr}`;
  if (mode === 'weekly') {
    const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
    return `Hàng tuần (${dayNames[vn.dayOfWeek]}), ${vn.timeStr}`;
  }
  const vnNow = getVnDateParts(nowMs);
  if (vn.dateStr === vnNow.dateStr) return `Hôm nay, ${vn.timeStr}`;
  if (vn.dateStr === getVnDateParts(nowMs - 86400000).dateStr) return `Hôm qua, ${vn.timeStr}`;
  if (vn.dateStr === getVnDateParts(nowMs + 86400000).dateStr) return `Ngày mai, ${vn.timeStr}`;
  const day = pad(vn.day);
  const month = pad(vn.month + 1);
  const datePrefix = vn.year === vnNow.year ? `${day}/${month}` : `${day}/${month}/${vn.year}`;
  return `${datePrefix}, ${vn.timeStr}`;
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return '';
  const vn = getVnDateParts(dateStr);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(vn.day)}/${pad(vn.month + 1)} ${vn.timeStr}`;
}

export function isTodoForToday(todo: any, nowMs: number = Date.now()): boolean {
  if (!todo || todo.deleted_at) return false;
  const vnNow = getVnDateParts(nowMs);
  const mode = todo.repeat_mode || 'none';

  if (mode === 'daily') return true;
  if (!todo.due_date) return false;
  const d = parseDateSafe(todo.due_date);
  if (!d) return false;
  if (mode === 'weekly') return getVnDateParts(d).dayOfWeek === vnNow.dayOfWeek;
  return getVnDateParts(d).dateStr === vnNow.dateStr;
}

export function checkAndResetRecurringTasks(todos: any[], nowMs: number = Date.now()): boolean {
  if (!Array.isArray(todos) || todos.length === 0) return false;
  const vnNow = getVnDateParts(nowMs);
  const todayStr = vnNow.dateStr;
  const isAfter0001Today = vnNow.hours > 0 || vnNow.minutes >= 1;

  const currentDay = vnNow.dayOfWeek;
  const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;
  const mondayTime = nowMs - diffToMonday * 86400000;
  const currentWeekMondayStr = getVnDateParts(mondayTime).dateStr;
  const isAfterMonday0001 = currentDay !== 1 || vnNow.hours > 0 || vnNow.minutes >= 1;
  const nowIso = new Date(nowMs).toISOString();

  const resetSubs = (t: any) => {
    t.is_completed = 0;
    t.status = 'todo';
    t.updated_at = nowIso;
    if (!t.subtasks) return;
    let subs = Array.isArray(t.subtasks) ? t.subtasks : safeJsonParse(t.subtasks, [] as any[]);
    if (Array.isArray(subs)) {
      subs.forEach((st: any) => { if (st && typeof st === 'object') st.is_completed = 0; });
      t.subtasks = subs;
    }
  };

  let hasChanges = false;
  for (const t of todos) {
    if (!t || t.deleted_at || !t.repeat_mode || t.repeat_mode === 'none' || !t.is_completed) continue;
    const lastUpdated = parseDateSafe(t.updated_at || t.created_at);
    if (!lastUpdated) continue;
    const lastUpdatedVn = getVnDateParts(lastUpdated);

    if (t.repeat_mode === 'daily') {
      if (isAfter0001Today && lastUpdatedVn.dateStr < todayStr) {
        resetSubs(t);
        if (t.due_date) {
          const dueVn = getVnDateParts(t.due_date);
          t.due_date = new Date(Date.UTC(vnNow.year, vnNow.month, vnNow.day, dueVn.hours, dueVn.minutes, 0) - 7 * 3600 * 1000).toISOString();
        }
        hasChanges = true;
      }
    } else if (t.repeat_mode === 'weekly') {
      const upDay = lastUpdatedVn.dayOfWeek;
      const upMonTime = lastUpdated.getTime() - (upDay === 0 ? 6 : upDay - 1) * 86400000;
      if (isAfterMonday0001 && getVnDateParts(upMonTime).dateStr < currentWeekMondayStr) {
        resetSubs(t);
        if (t.due_date) {
          const dueVn = getVnDateParts(t.due_date);
          const targetDayMs = mondayTime + (dueVn.dayOfWeek === 0 ? 6 : dueVn.dayOfWeek - 1) * 86400000;
          const targetVn = getVnDateParts(targetDayMs);
          t.due_date = new Date(Date.UTC(targetVn.year, targetVn.month, targetVn.day, dueVn.hours, dueVn.minutes, 0) - 7 * 3600 * 1000).toISOString();
        }
        hasChanges = true;
      }
    }
  }
  return hasChanges;
}

export function generateRollingTaskNotifications(
  todo: { id: string; title: string; category?: string; priority?: string; due_date?: string; reminder_offset?: number; is_completed?: number; deleted_at?: string | null },
  nowMs: number,
  maxPerTask: number = 200,
  soundFile: string = NOTIFICATION_SOUND_FILE
): any[] {
  if (!todo || !todo.due_date || todo.is_completed || todo.deleted_at) return [];
  const d = parseDateSafe(todo.due_date);
  if (!d) return [];

  const dueTime = d.getTime();
  const minuteEndMs = (d.getSeconds() === 0) ? (dueTime + 60000) : dueTime;
  if (nowMs >= minuteEndMs) return [];

  const offsetMinutes = Number(todo.reminder_offset) || 0;
  const startAt = dueTime - offsetMinutes * 60000;
  const priority = todo.priority || 'Medium';
  const intervalMs = priority === 'High' ? 2000 : (priority === 'Medium' ? 150000 : 300000);
  const baseId = ((getNotificationId(todo.id) % 80000) + 1000) * 10000;

  const notifications: any[] = [];
  const priorityPrefix = priority === 'High' ? '🚨 [KHẨN CẤP] ' : (priority === 'Medium' ? '⚡ [ƯU TIÊN] ' : '⏰ Nhắc việc: ');
  const dueTimeStr = formatVnTime(d);
  const startIndex = nowMs > startAt ? Math.max(0, Math.floor((nowMs - startAt) / intervalMs)) : 0;

  let count = 0;
  for (let i = startIndex; count < maxPerTask; i++) {
    const triggerTime = startAt + i * intervalMs;
    if (triggerTime >= minuteEndMs) break;
    if (triggerTime > nowMs) {
      const remainingText = formatRemainingDeadlineText(dueTime, triggerTime);
      const repeatSuffix = i > 0 ? ` (Nhắc lặp lần ${i + 1})` : '';
      notifications.push({
        id: baseId + (i % 10000),
        title: priorityPrefix + (todo.title || 'Công việc cần làm'),
        body: remainingText + ' • Hạn: ' + dueTimeStr + (todo.category ? (' • ' + todo.category) : '') + repeatSuffix,
        schedule: { at: new Date(triggerTime), allowWhileIdle: true },
        sound: soundFile || NOTIFICATION_SOUND_FILE,
        actionTypeId: TASK_REMINDER_ACTION_TYPE_ID,
        extra: { taskId: todo.id, todoId: todo.id, baseId, iteration: i + 1 },
        triggerTime
      });
      count++;
    }
  }
  return notifications;
}

export function parseTaskFromText(rawText: string): ParsedTask {
  let text = String(rawText || '').trim();
  if (text.startsWith('/add')) text = text.substring(4).trim();

  const tags: string[] = [];
  const tagRegex = /#([a-zA-Z0-9_\u00C0-\u024F\u1E00-\u1EFF]+)/g;
  let tagMatch;
  while ((tagMatch = tagRegex.exec(text)) !== null) {
    tags.push(tagMatch[1].toLowerCase());
  }
  let cleanText = text.replace(tagRegex, '').trim();

  let priority: 'Low' | 'Medium' | 'High' = 'Medium';
  if (/!high\b/i.test(cleanText)) {
    priority = 'High';
    cleanText = cleanText.replace(/!high\b/gi, '').trim();
  } else if (/!low\b/i.test(cleanText)) {
    priority = 'Low';
    cleanText = cleanText.replace(/!low\b/gi, '').trim();
  } else if (/!medium\b/i.test(cleanText)) {
    priority = 'Medium';
    cleanText = cleanText.replace(/!medium\b/gi, '').trim();
  } else {
    const lower = cleanText.toLowerCase();
    if (lower.includes('gấp') || lower.includes('khẩn cấp') || lower.includes('quan trọng') || lower.includes('urgent') || lower.includes('high') || tags.includes('gap')) {
      priority = 'High';
    } else if (lower.includes('thấp') || lower.includes('thong thả') || lower.includes('rảnh') || lower.includes('low')) {
      priority = 'Low';
    }
  }

  let category = 'Personal';
  if (tags.includes('work') || /họp|báo\s*cáo|dự\s*án|khách|hợp\s*đồng|công\s*việc|task|code|deadline|email|mail|sếp|công\s*ty|văn\s*phòng/i.test(cleanText)) {
    category = 'Work';
  } else if (tags.includes('study') || /học|bài\s*tập|thi|ôn\s*tập|đọc\s*sách|sách|khóa\s*học|nghiên\s*cứu|tiếng\s*anh/i.test(cleanText)) {
    category = 'Study';
  } else if (tags.includes('health') || /thuốc|khám|bác\s*sĩ|bệnh|chạy\s*bộ|gym|thể\s*dục|yoga|sức\s*khỏe|uống\s*nước/i.test(cleanText)) {
    category = 'Health';
  } else if (tags.includes('shopping') || /mua|sắm|chợ|siêu\s*thị|order|đặt\s*hàng|shopping/i.test(cleanText)) {
    category = 'Shopping';
  } else if (tags.includes('finance') || /tiền|lương|hóa\s*đơn|thanh\s*toán|chuyển\s*khoản|ngân\s*hàng|nợ/i.test(cleanText)) {
    category = 'Finance';
  }

  let dueDate: string | null = null;
  const vnNow = getVnDateParts(Date.now());
  const targetYear = vnNow.year;
  const targetMonth = vnNow.month;
  let targetDate = vnNow.day;
  let targetHour: number | null = null;
  let targetMinute = 0;

  if (/\b(ngày mai|mai)\b/i.test(cleanText)) {
    targetDate += 1;
    cleanText = cleanText.replace(/\b(ngày mai|mai)\b/gi, '').trim();
  } else if (/\b(ngày kia|mốt)\b/i.test(cleanText)) {
    targetDate += 2;
    cleanText = cleanText.replace(/\b(ngày kia|mốt)\b/gi, '').trim();
  } else if (/\b(hôm nay|nay)\b/i.test(cleanText)) {
    cleanText = cleanText.replace(/\b(hôm nay|nay)\b/gi, '').trim();
  }

  const isAfternoonOrEvening = /\b(tối|chiều)\b/i.test(cleanText);
  cleanText = cleanText.replace(/\b(tối nay|chiều nay|sáng nay|tối|chiều|sáng)\b/gi, '').trim();

  const kemMatch = cleanText.match(/(\d{1,2})\s*(?:h|:|giờ)\s*kém\s*(\d{1,2})/i);
  const ruoiMatch = cleanText.match(/(\d{1,2})\s*(?:h|:|giờ)?\s*rưỡi/i);
  const timeMatch = cleanText.match(/(\d{1,2})(?:h|:)(\d{2})?/i) || cleanText.match(/(\d{1,2})\s*(?:giờ|g)/i);

  if (kemMatch) {
    let h = parseInt(kemMatch[1], 10) - 1;
    const m = 60 - parseInt(kemMatch[2], 10);
    if (h < 0) h = 23;
    if (isAfternoonOrEvening && h < 12) h += 12;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      targetHour = h;
      targetMinute = m;
      cleanText = cleanText.replace(kemMatch[0], '').trim();
    }
  } else if (ruoiMatch) {
    let h = parseInt(ruoiMatch[1], 10);
    if (isAfternoonOrEvening && h < 12) h += 12;
    if (h >= 0 && h <= 23) {
      targetHour = h;
      targetMinute = 30;
      cleanText = cleanText.replace(ruoiMatch[0], '').trim();
    }
  } else if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    if (isAfternoonOrEvening && h < 12) h += 12;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      targetHour = h;
      targetMinute = m;
      cleanText = cleanText.replace(timeMatch[0], '').trim();
    }
  }

  cleanText = cleanText
    .replace(/\b(vào\s*lúc|lúc|vào)\b/gi, ' ')
    .replace(/^(?:hãy|tạo\s*việc|thêm\s*việc|nhắc\s*tôi|nhắc)\s+/gi, ' ')
    .replace(/\b(?:rưỡi|kém)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (targetHour !== null) {
    dueDate = new Date(Date.UTC(targetYear, targetMonth, targetDate, targetHour - 7, targetMinute, 0, 0)).toISOString();
  }

  let title = cleanText || text || 'Công việc mới';
  if (title) title = title.charAt(0).toUpperCase() + title.slice(1);
  return { title, dueDate, priority, tags, category };
}

export function calculateStreak(completedTimestamps: number[], nowMs: number = Date.now()): number {
  if (!completedTimestamps || completedTimestamps.length === 0) return 0;

  const dateSet = new Set<string>();
  for (const ts of completedTimestamps) {
    if (!ts || isNaN(ts)) continue;
    dateSet.add(getVnDateParts(ts).dateStr);
  }

  const todayStr = getVnDateParts(nowMs).dateStr;
  const yesterdayStr = getVnDateParts(nowMs - 86400000).dateStr;
  let cursorMs = dateSet.has(todayStr) ? nowMs : (dateSet.has(yesterdayStr) ? nowMs - 86400000 : 0);
  if (!cursorMs) return 0;

  let streak = 0;
  while (dateSet.has(getVnDateParts(cursorMs).dateStr)) {
    streak++;
    cursorMs -= 86400000;
  }
  return streak;
}

export function calculateStreakFromTodos(todos: any[], baseStreak: number = 0, nowMs: number = Date.now()): number {
  const completed = Array.isArray(todos) ? todos.filter(t => t && t.is_completed) : [];
  if (!completed.length) return baseStreak;
  const timestamps = completed
    .map(t => new Date(t.updated_at || t.created_at).getTime())
    .filter(ts => !isNaN(ts));
  return Math.max(calculateStreak(timestamps, nowMs), baseStreak);
}
// <SHARED_CLIENT_END>

function compileSharedClientUtilsScript(): string {
  const selfPath = fileURLToPath(import.meta.url);
  const srcPath = fs.existsSync(selfPath) ? selfPath : path.resolve(process.cwd(), 'src/utils.ts');
  const raw = fs.readFileSync(srcPath, 'utf8');
  const start = raw.indexOf('// <SHARED_CLIENT_START>');
  const end = raw.indexOf('// <SHARED_CLIENT_END>');
  const body = raw.slice(start + '// <SHARED_CLIENT_START>'.length, end).replace(/^\s*export\s+/gm, '');
  const js = transformSync(body, { loader: 'ts', target: 'es2020' }).code;
  return `${js}\nglobalThis.__TD_UTILS__ = {\n  safeJsonParse, shouldRegisterServiceWorker, getVnDateParts, formatVnTime, formatVnDateTime,\n  parseDateSafe, calculatePostponedDueDate, getNotificationId, getPriorityWarningMinutes,\n  formatRemainingDeadlineText, formatSmartReminderDate, formatTodoDueDateLabel, formatDateShort,\n  isTodoForToday, checkAndResetRecurringTasks, generateRollingTaskNotifications,\n  parseTaskFromText, calculateStreak, calculateStreakFromTodos,\n  TASK_REMINDER_ACTION_TYPE_ID, TASK_REMINDER_ACTION_MARK_DONE, TASK_REMINDER_ACTION_SNOOZE_10M, NOTIFICATION_SOUND_FILE\n};`;
}

export const sharedClientUtilsScript: string = compileSharedClientUtilsScript();
