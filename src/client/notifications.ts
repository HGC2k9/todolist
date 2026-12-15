// ============================================================
// Client Module: Notifications & Rolling 64-Slot Scheduler
// (Re-exports single-source helpers from ../utils & manages native IPC)
// ============================================================

import {
  getVnDateParts,
  formatVnTime,
  parseDateSafe,
  calculatePostponedDueDate,
  getNotificationId,
  getPriorityWarningMinutes,
  formatRemainingDeadlineText,
  isTodoForToday,
  checkAndResetRecurringTasks,
  generateRollingTaskNotifications,
  TASK_REMINDER_ACTION_TYPE_ID,
  TASK_REMINDER_ACTION_MARK_DONE,
  TASK_REMINDER_ACTION_SNOOZE_10M,
  NOTIFICATION_SOUND_FILE
} from '../utils';

export {
  getVnDateParts,
  formatVnTime,
  parseDateSafe,
  calculatePostponedDueDate,
  getNotificationId,
  getPriorityWarningMinutes,
  formatRemainingDeadlineText,
  isTodoForToday,
  checkAndResetRecurringTasks,
  generateRollingTaskNotifications,
  TASK_REMINDER_ACTION_TYPE_ID,
  TASK_REMINDER_ACTION_MARK_DONE,
  TASK_REMINDER_ACTION_SNOOZE_10M,
  NOTIFICATION_SOUND_FILE
};

export async function handleMarkDoneNotificationAction(params: {
  actionId: string;
  notification: { id?: number; extra?: { taskId?: string; todoId?: string } };
  todos: any[];
  completionHistory?: any[];
  persistTodosAndHistory?: (todos: any[], history: any[]) => Promise<void> | void;
  getPending?: () => Promise<{ notifications: any[] }>;
  cancelNotifications?: (opts: { notifications: { id: number }[] }) => Promise<void>;
  getDeliveredNotifications?: () => Promise<{ notifications: any[] }>;
  removeDeliveredNotifications?: (opts: { notifications: any[] }) => Promise<void>;
  syncQueue?: () => Promise<void> | void;
}): Promise<{ completed: boolean; snoozed?: boolean; taskId?: string }> {
  const taskId = params.notification?.extra?.taskId || params.notification?.extra?.todoId;
  const isMarkDone = params.actionId === TASK_REMINDER_ACTION_MARK_DONE;
  const isSnooze = params.actionId === TASK_REMINDER_ACTION_SNOOZE_10M;

  if ((!isMarkDone && !isSnooze) || !taskId) {
    if (params.syncQueue) await params.syncQueue();
    return { completed: false, snoozed: false, taskId };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const vnNow = getVnDateParts(nowMs);
  const history = Array.isArray(params.completionHistory) ? params.completionHistory : [];
  const target = Array.isArray(params.todos) ? params.todos.find(t => t.id === taskId) : null;
  let completed = false;
  let snoozed = false;

  if (target && isMarkDone && !target.is_completed) {
    target.is_completed = 1;
    target.status = 'completed';
    target.updated_at = nowIso;
    completed = true;

    history.push({
      id: 'hist_' + nowMs + '_' + Math.random().toString(36).substring(2, 8),
      todo_id: target.id,
      task_title: target.title,
      completed_at: nowIso,
      date_str: vnNow.dateStr,
      category: target.category,
      priority: target.priority,
      actual_minutes: target.actual_minutes || 0,
      created_at: nowIso
    });

    if (target.repeat_mode && target.repeat_mode !== 'none' && target.due_date) {
      const d = new Date(target.due_date);
      if (!isNaN(d.getTime())) {
        const increment = target.repeat_mode === 'daily' ? 1 : 7;
        d.setDate(d.getDate() + increment);
        while (d.getTime() < nowMs) d.setDate(d.getDate() + increment);
        target.due_date = d.toISOString();
      }
    }

    if (params.persistTodosAndHistory) {
      await params.persistTodosAndHistory(params.todos, history);
    }
  } else if (target && isSnooze) {
    target.due_date = new Date(nowMs + 10 * 60000).toISOString();
    target.reminder_offset = 0;
    target.updated_at = nowIso;
    snoozed = true;
    if (params.persistTodosAndHistory) {
      await params.persistTodosAndHistory(params.todos, history);
    }
  }

  const baseId = ((getNotificationId(taskId) % 80000) + 1000) * 10000;
  const matchTask = (n: any) => n.extra?.taskId === taskId || n.extra?.todoId === taskId || (n.id >= baseId && n.id < baseId + 10000);

  if (params.getPending && params.cancelNotifications) {
    const pending = await params.getPending();
    const toCancel = (pending?.notifications || []).filter(matchTask).map((n: any) => ({ id: n.id }));
    if (toCancel.length > 0) await params.cancelNotifications({ notifications: toCancel });
  }

  if (params.getDeliveredNotifications && params.removeDeliveredNotifications) {
    const delivered = await params.getDeliveredNotifications();
    const toRemove = (delivered?.notifications || []).filter((n: any) =>
      matchTask(n) || (params.notification?.id != null && n.id === params.notification.id)
    );
    if (toRemove.length > 0) {
      await params.removeDeliveredNotifications({ notifications: toRemove });
    } else if (params.notification?.id != null) {
      await params.removeDeliveredNotifications({ notifications: [params.notification] });
    }
  }

  if (params.syncQueue) await params.syncQueue();
  return { completed, snoozed, taskId };
}

export const notificationsScript = /*javascript*/ `
function getNotificationsModule() {
  const U = () => globalThis.__TD_UTILS__;
  return {
    notificationsEnabled: localStorage.getItem('notificationsEnabled') !== 'false',
    currentTimeTick: Date.now(),
    _lastTickMinute: Math.floor(Date.now() / 60000),
    bgWorker: null,
    _nativeNotifInitialized: false,
    _isSyncingLocalNotifications: false,
    _resyncRequested: false,
    _syncTimeout: null,

    advanceClockTickIfNeeded(nowMs = Date.now(), force = false) {
      const minuteBucket = Math.floor(nowMs / 60000);
      if (force || minuteBucket !== this._lastTickMinute) {
        this._lastTickMinute = minuteBucket;
        this.currentTimeTick = nowMs;
        return true;
      }
      return false;
    },

    getVnDateParts(v) { return U().getVnDateParts(v); },
    formatVnTime(v) { return U().formatVnTime(v); },
    parseDateSafe(v) { return U().parseDateSafe(v); },
    getCurrentLocalDatetime() { return U().getVnDateParts(Date.now()).inputStr; },
    toLocalDatetimeInput(dateStr) { return dateStr ? U().getVnDateParts(dateStr).inputStr : ''; },
    formatDateDisplay(dateStr) { return U().formatSmartReminderDate(dateStr, Date.now()); },
    formatTodoDueDate(todo) { return U().formatTodoDueDateLabel(todo, Date.now()); },
    formatDateShort(dateStr) { return U().formatDateShort(dateStr); },
    getNotificationId(idStr) { return U().getNotificationId(idStr); },
    getPriorityWarningMinutes(priority) { return U().getPriorityWarningMinutes(priority); },
    formatRemainingDeadlineText(todoOrDue, customNowMs) {
      const nowMs = typeof customNowMs === 'number' ? customNowMs : (this.currentTimeTick || Date.now());
      return U().formatRemainingDeadlineText(todoOrDue, nowMs);
    },
    isTodoForToday(todo, customNowMs) {
      const nowMs = typeof customNowMs === 'number' ? customNowMs : (this.currentTimeTick || Date.now());
      return U().isTodoForToday(todo, nowMs);
    },
    generateRollingTaskNotifications(todo, nowMs, maxPerTask = 100, soundFile = 'pop_ding.wav') {
      return U().generateRollingTaskNotifications(todo, nowMs, maxPerTask, soundFile);
    },

    setQuickDate(type) {
      const vnNow = U().getVnDateParts(Date.now());
      let val = '';
      if (type === 'today-12') val = vnNow.dateStr + 'T12:00';
      else if (type === 'today-21') val = vnNow.dateStr + 'T21:00';
      else if (type === 'tomorrow-06') val = U().getVnDateParts(Date.now() + 86400000).dateStr + 'T06:00';
      else if (type === 'weekend') {
        const diff = (0 - vnNow.dayOfWeek + 7) % 7 || 7;
        val = U().getVnDateParts(Date.now() + diff * 86400000).dateStr + 'T08:00';
      }
      this.todoForm.due_datetime = val;
    },

    isOverdue(todo) {
      if (!todo || !todo.due_date || todo.is_completed || todo.deleted_at) return false;
      const d = U().parseDateSafe(todo.due_date);
      if (!d) return false;
      const nowMs = this.currentTimeTick || Date.now();
      const dueMs = d.getTime();
      const minuteEndMs = (d.getSeconds() === 0) ? (dueMs + 60000) : dueMs;
      return nowMs >= minuteEndMs;
    },

    isImminent(todo) {
      if (!todo || !todo.due_date || todo.is_completed || todo.deleted_at) return false;
      const d = U().parseDateSafe(todo.due_date);
      if (!d) return false;
      const nowMs = this.currentTimeTick || Date.now();
      const dueMs = d.getTime();
      const minuteEndMs = (d.getSeconds() === 0) ? (dueMs + 60000) : dueMs;
      if (nowMs >= minuteEndMs) return false;
      return (dueMs - nowMs) <= U().getPriorityWarningMinutes(todo.priority) * 60000;
    },

    isWithin30Minutes(todo) { return this.isImminent(todo); },

    getMinutesRemaining(todo) {
      if (!todo || !todo.due_date) return null;
      const d = U().parseDateSafe(todo.due_date);
      if (!d) return null;
      const diffMs = d.getTime() - (this.currentTimeTick || Date.now());
      return diffMs <= 0 ? 0 : Math.ceil(diffMs / 60000);
    },

    checkAndResetRecurringTasksLocally(customNowMs) {
      const nowMs = typeof customNowMs === 'number' ? customNowMs : Date.now();
      if (U().checkAndResetRecurringTasks(this.todos, nowMs)) {
        if (typeof this.touchListRevision === 'function') this.touchListRevision();
        if (typeof this.persistAllData === 'function') this.persistAllData();
        this.syncAllNativeLocalNotifications();
      }
    },

    startBackgroundTimerWorker() {
      try {
        if (typeof Worker !== 'undefined' && !this.bgWorker) {
          const blob = new Blob(
            ['let t=null;self.onmessage=function(e){if(e.data==="START"){if(t)clearInterval(t);t=setInterval(()=>self.postMessage("TICK"),1000);}else if(e.data==="STOP"&&t)clearInterval(t);};'],
            { type: 'application/javascript' }
          );
          this.bgWorker = new Worker(URL.createObjectURL(blob));
          this.bgWorker.onmessage = (e) => {
            if (e.data === 'TICK' && this.advanceClockTickIfNeeded()) {
              this.checkAndResetRecurringTasksLocally();
            }
          };
          this.bgWorker.postMessage('START');
        }
      } catch (e) {
        console.warn('Dedicated Web Worker timer not available:', e);
      }
    },

    getDailyBriefingPayloads() {
      const now = Date.now();
      const vnNow = U().getVnDateParts(now);
      let morningMs = Date.UTC(vnNow.year, vnNow.month, vnNow.day, 6, 0, 0, 0) - 7 * 3600000;
      if (morningMs <= now) morningMs += 86400000;
      let eveningMs = Date.UTC(vnNow.year, vnNow.month, vnNow.day, 18, 0, 0, 0) - 7 * 3600000;
      if (eveningMs <= now) eveningMs += 86400000;

      const pendingTodos = Array.isArray(this.todos) ? this.todos.filter(t => !t.is_completed && !t.deleted_at) : [];
      const pendingCount = pendingTodos.length;
      const highCount = pendingTodos.filter(t => t.priority === 'High').length;
      const soundFile = this.notificationSound || 'pop_ding.wav';

      const urgentSuffix = highCount > 0 ? (' (' + highCount + ' việc khẩn cấp)') : '';
      const morningBody = pendingCount > 0
        ? ('Bạn có ' + pendingCount + ' việc cần làm hôm nay' + urgentSuffix + '. Chúc bạn ngày mới hiệu quả!')
        : 'Bạn chưa có việc nào hôm nay. Hãy bắt đầu lên kế hoạch ngay!';
      const eveningBody = pendingCount > 0
        ? ('Còn ' + pendingCount + ' việc chưa hoàn thành' + urgentSuffix + '. Hãy kiểm tra và hoàn thành nhé!')
        : 'Tuyệt vời! Bạn đã hoàn thành toàn bộ mục tiêu hôm nay. Nghỉ ngơi thôi nào! 🎉';

      return [
        { id: 999006, title: '☀️ Chào buổi sáng! Kế hoạch hôm nay', body: morningBody, schedule: { at: new Date(morningMs), every: 'day', allowWhileIdle: true }, sound: soundFile, extra: { type: 'daily_briefing_morning' } },
        { id: 999018, title: '🌙 Chào buổi tối! Tổng kết & việc tối nay', body: eveningBody, schedule: { at: new Date(eveningMs), every: 'day', allowWhileIdle: true }, sound: soundFile, extra: { type: 'daily_briefing_evening' } }
      ];
    },

    async handleLocalNotificationAction(actionPerformed) {
      const actionId = actionPerformed?.actionId;
      const extra = actionPerformed?.notification?.extra || {};
      const taskId = extra.taskId || extra.todoId;

      if ((actionId === 'MARK_DONE' || actionId === 'SNOOZE_10M') && taskId) {
        try {
          const Prefs = window.Capacitor?.Plugins?.Preferences;
          const LN = window.Capacitor?.Plugins?.LocalNotifications;
          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          const vnNow = U().getVnDateParts(nowMs);

          const readArray = async (key) => {
            try {
              let raw = null;
              if (Prefs?.get) {
                const r = await Prefs.get({ key });
                if (r && typeof r.value === 'string' && r.value.trim()) raw = r.value;
              }
              if (!raw) raw = localStorage.getItem(key);
              const parsed = raw ? JSON.parse(raw) : null;
              return Array.isArray(parsed) ? parsed : null;
            } catch {
              return null;
            }
          };

          if (!Array.isArray(this.todos) || !this.todos.find(t => t.id === taskId)) {
            const loaded = await readArray('local_todos');
            if (loaded) this.todos = loaded;
          }

          const targetTodo = Array.isArray(this.todos) ? this.todos.find(t => t.id === taskId) : null;
          if (targetTodo && actionId === 'MARK_DONE' && !targetTodo.is_completed) {
            targetTodo.is_completed = 1;
            targetTodo.status = 'completed';
            targetTodo.updated_at = nowIso;

            if (!Array.isArray(this.completionHistory) || this.completionHistory.length === 0) {
              const loadedHist = await readArray('local_completion_history');
              if (loadedHist) this.completionHistory = loadedHist;
            }
            if (!Array.isArray(this.completionHistory)) this.completionHistory = [];
            this.completionHistory.push({
              id: 'hist_' + nowMs + '_' + Math.random().toString(36).substring(2, 8),
              todo_id: targetTodo.id,
              task_title: targetTodo.title,
              completed_at: nowIso,
              date_str: vnNow.dateStr,
              category: targetTodo.category,
              priority: targetTodo.priority,
              actual_minutes: targetTodo.actual_minutes || 0,
              created_at: nowIso
            });

            if (targetTodo.repeat_mode && targetTodo.repeat_mode !== 'none' && targetTodo.due_date) {
              const d = new Date(targetTodo.due_date);
              if (!isNaN(d.getTime())) {
                const increment = targetTodo.repeat_mode === 'daily' ? 1 : 7;
                d.setDate(d.getDate() + increment);
                while (d.getTime() < nowMs) d.setDate(d.getDate() + increment);
                targetTodo.due_date = d.toISOString();
              }
            }
            if (typeof this.touchListRevision === 'function') this.touchListRevision();
          } else if (targetTodo && actionId === 'SNOOZE_10M') {
            targetTodo.due_date = new Date(nowMs + 10 * 60000).toISOString();
            targetTodo.reminder_offset = 0;
            targetTodo.updated_at = nowIso;
            if (typeof this.touchListRevision === 'function') this.touchListRevision();
          }

          if (targetTodo) {
            if (typeof this.persistAllData === 'function') {
              await this.persistAllData();
            } else {
              const todosStr = JSON.stringify(this.todos || []);
              const histStr = JSON.stringify(this.completionHistory || []);
              localStorage.setItem('local_todos', todosStr);
              localStorage.setItem('local_completion_history', histStr);
              if (Prefs?.set) {
                await Promise.all([
                  Prefs.set({ key: 'local_todos', value: todosStr }),
                  Prefs.set({ key: 'local_completion_history', value: histStr })
                ]);
              }
            }
          }

          if (LN) {
            const baseId = ((U().getNotificationId(taskId) % 80000) + 1000) * 10000;
            const matchTask = (n) => n.extra?.taskId === taskId || n.extra?.todoId === taskId || (n.id >= baseId && n.id < baseId + 10000);
            try {
              const pending = await LN.getPending();
              const toCancel = (pending?.notifications || []).filter(matchTask).map(n => ({ id: n.id }));
              if (toCancel.length > 0) await LN.cancel({ notifications: toCancel }).catch(() => {});
            } catch {}
            try {
              const delivered = await LN.getDeliveredNotifications();
              const toRemove = (delivered?.notifications || []).filter(n =>
                matchTask(n) || (actionPerformed?.notification?.id != null && n.id === actionPerformed.notification.id)
              );
              if (toRemove.length > 0) await LN.removeDeliveredNotifications({ notifications: toRemove }).catch(() => {});
              else if (actionPerformed?.notification?.id != null) await LN.removeDeliveredNotifications({ notifications: [actionPerformed.notification] }).catch(() => {});
            } catch {}
          }

          await this._doSyncAllNativeLocalNotifications();
          return;
        } catch (err) {
          console.warn('handleLocalNotificationAction error:', err);
        }
      }
      this.syncAllNativeLocalNotifications();
    },

    async initNativeLocalNotifications() {
      if (!window.Capacitor?.isPluginAvailable?.('LocalNotifications')) return;
      if (this._nativeNotifInitialized) return;
      this._nativeNotifInitialized = true;
      try {
        const LN = window.Capacitor.Plugins.LocalNotifications;
        const perm = await LN.checkPermissions();
        if (perm.display !== 'granted') await LN.requestPermissions();

        try {
          await LN.registerActionTypes({
            types: [{
              id: 'TASK_REMINDER_ACTIONS',
              actions: [
                { id: 'MARK_DONE', title: 'Đã xong', foreground: false },
                { id: 'SNOOZE_10M', title: 'Nhắc lại sau 10 phút', foreground: false }
              ]
            }]
          });
        } catch (regErr) {
          console.warn('registerActionTypes error:', regErr);
        }

        LN.addListener('localNotificationReceived', () => this.syncAllNativeLocalNotifications());
        LN.addListener('localNotificationActionPerformed', (a) => this.handleLocalNotificationAction(a));
        await this.syncAllNativeLocalNotifications();
      } catch (e) {
        console.warn('Native LocalNotifications init error:', e);
      }
    },

    async scheduleNativeLocalNotification() {
      if (!window.Capacitor?.isPluginAvailable?.('LocalNotifications')) return;
      this.syncAllNativeLocalNotifications();
    },

    async cancelNativeLocalNotification(todoId) {
      if (!window.Capacitor?.isPluginAvailable?.('LocalNotifications') || !todoId) return;
      try {
        const LN = window.Capacitor.Plugins.LocalNotifications;
        const baseId = ((U().getNotificationId(todoId) % 80000) + 1000) * 10000;
        const matchTask = (n) => n.extra?.taskId === todoId || n.extra?.todoId === todoId || (n.id >= baseId && n.id < baseId + 10000);
        const pending = await LN.getPending();
        const toCancel = (pending?.notifications || []).filter(matchTask).map(n => ({ id: n.id }));
        if (toCancel.length > 0) await LN.cancel({ notifications: toCancel }).catch(() => {});
        try {
          const delivered = await LN.getDeliveredNotifications();
          const toRemove = (delivered?.notifications || []).filter(matchTask);
          if (toRemove.length > 0) await LN.removeDeliveredNotifications({ notifications: toRemove }).catch(() => {});
        } catch {}
        this.syncAllNativeLocalNotifications();
      } catch (e) {
        console.warn('cancelNativeLocalNotification error:', e);
      }
    },

    syncAllNativeLocalNotifications() {
      if (!window.Capacitor?.isPluginAvailable?.('LocalNotifications')) return;
      if (this._syncTimeout) clearTimeout(this._syncTimeout);
      this._syncTimeout = setTimeout(() => {
        this._doSyncAllNativeLocalNotifications();
      }, 50);
    },

    async _doSyncAllNativeLocalNotifications() {
      if (!window.Capacitor?.isPluginAvailable?.('LocalNotifications')) return;
      if (this._isSyncingLocalNotifications) {
        this._resyncRequested = true;
        return;
      }
      this._isSyncingLocalNotifications = true;
      try {
        const LN = window.Capacitor.Plugins.LocalNotifications;
        const pending = await LN.getPending();
        if (pending?.notifications?.length > 0) {
          await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) }).catch(() => {});
        }
        if (this.notificationsEnabled === false) return;

        const now = Date.now();
        const allToSchedule = [...this.getDailyBriefingPayloads()];

        if (Array.isArray(this.todos)) {
          const validTodos = this.todos.filter(t => !t.is_completed && !t.deleted_at && t.due_date);
          const candidateNotifications = [];
          const soundFile = this.notificationSound || 'pop_ding.wav';
          for (const t of validTodos) {
            candidateNotifications.push(...U().generateRollingTaskNotifications(t, now, 100, soundFile));
          }
          candidateNotifications.sort((a, b) => a.triggerTime - b.triggerTime);
          for (const n of candidateNotifications.slice(0, 60)) {
            allToSchedule.push({
              id: n.id, title: n.title, body: n.body, schedule: n.schedule,
              sound: n.sound, actionTypeId: n.actionTypeId, extra: n.extra
            });
          }
        }

        if (allToSchedule.length > 0) {
          await LN.schedule({ notifications: allToSchedule });
        }
      } catch (e) {
        console.warn('syncAllNativeLocalNotifications error:', e);
      } finally {
        this._isSyncingLocalNotifications = false;
        if (this._resyncRequested) {
          this._resyncRequested = false;
          this.syncAllNativeLocalNotifications();
        }
      }
    }
  };
}
`;
