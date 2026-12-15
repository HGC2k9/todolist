// ============================================================
// Client State Controller: Alpine App Composition,
// Instant 0ms First Paint, Memoized 200+ Sort & SW Guard
// ============================================================

import { APP_VERSION } from '../version';
import { svgIcon } from '../icons';

export const stateScript = /*javascript*/ `
function app() {
  const U = () => globalThis.__TD_UTILS__;
  return {
    darkMode: localStorage.getItem('darkMode') === 'true',
    searchQuery: '',
    filterStatus: 'pending',
    filterCategory: 'all',
    filterPriority: 'all',
    sortBy: 'due_date-asc',
    statusFilters: [
      { value: 'today', label: 'Hôm nay', icon: '${svgIcon('sun', 'w-3.5 h-3.5 text-amber-500')}' },
      { value: 'all', label: 'Tất cả', icon: '${svgIcon('list', 'w-3.5 h-3.5 text-blue-500')}' },
      { value: 'pending', label: 'Đang chờ', icon: '${svgIcon('clock', 'w-3.5 h-3.5 text-amber-500')}' },
      { value: 'recurring', label: 'Lặp lại', icon: '${svgIcon('repeat', 'w-3.5 h-3.5 text-indigo-500')}' },
      { value: 'completed', label: 'Đã xong', icon: '${svgIcon('check-circle', 'w-3.5 h-3.5 text-emerald-500')}' },
      { value: 'overdue', label: 'Quá hạn', icon: '${svgIcon('warning', 'w-3.5 h-3.5 text-rose-500')}' }
    ],

    viewMode: (localStorage.getItem('viewMode') === 'calendar' ? 'calendar' : 'list'),
    filterTag: 'all',
    showBackupModal: false,
    calendarDate: new Date(),
    selectedCalendarDate: null,
    modalDragY: 0,
    isDraggingModal: false,
    modalStartY: 0,
    toasts: [],
    toastId: 0,
    showAboutModal: false,
    appVersion: '${APP_VERSION}',
    isRefreshing: false,
    listRevision: 0,
    _sortedCacheKey: '',
    _sortedCacheList: [],

    touchListRevision() {
      this.listRevision = (this.listRevision || 0) + 1;
    },

    ...getStorageModule(),
    ...getSwipeGestureModule(),
    ...getNotificationsModule(),
    ...getAudioTimerModule(),
    ...getOtaUpdaterModule(),

    checkAppVersion(manual) {
      return this.checkOtaUpdate(manual);
    },

    // ── COMPUTED / GETTERS ──
    get trashTodos() {
      return (this.todos || []).filter(t => Boolean(t.deleted_at));
    },

    get analyticsData() {
      const activeTodos = (this.todos || []).filter(t => !t.deleted_at);
      const total = activeTodos.length;
      const completedList = activeTodos.filter(t => t.is_completed);
      const completed = completedList.length;
      const pending = activeTodos.filter(t => !t.is_completed).length;
      const completion_rate = total > 0 ? Math.round((completed / total) * 100) : 0;

      const on_time = completedList.filter(t => {
        if (!t.due_date) return true;
        const due = U().parseDateSafe(t.due_date);
        const comp = U().parseDateSafe(t.updated_at || t.created_at);
        return (!due || !comp) ? true : comp.getTime() <= due.getTime();
      }).length;

      const total_actual_minutes = activeTodos.reduce((sum, t) => sum + (Number(t.actual_minutes) || 0), 0);
      const catMap = {};
      activeTodos.forEach(t => {
        const cat = t.category || 'Personal';
        catMap[cat] = (catMap[cat] || 0) + 1;
      });
      const category_distribution = Object.entries(catMap).map(([category, count]) => ({ category, count }));

      const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
      const week_stats = days.map(d => ({ day: d, count: 0 }));
      const vnNow = U().getVnDateParts(Date.now());
      const diffToMonday = vnNow.dayOfWeek === 0 ? 6 : vnNow.dayOfWeek - 1;
      const mondayDateStr = U().getVnDateParts(Date.now() - diffToMonday * 86400000).dateStr;

      (this.completionHistory || []).forEach(hist => {
        if (!hist.date_str || hist.date_str < mondayDateStr) return;
        const histD = U().parseDateSafe(hist.completed_at || hist.date_str);
        if (histD) {
          const histVn = U().getVnDateParts(histD);
          const dayIdx = histVn.dayOfWeek === 0 ? 6 : histVn.dayOfWeek - 1;
          if (week_stats[dayIdx]) week_stats[dayIdx].count++;
        }
      });

      return { total, completed, pending, completion_rate, on_time, total_actual_minutes, category_distribution, week_stats, streak: this.streak || 1 };
    },

    get stats() {
      const activeTodos = (this.todos || []).filter(t => !t.deleted_at);
      const total = activeTodos.length;
      const completed = activeTodos.filter(t => t.is_completed).length;
      const pending = activeTodos.filter(t => !t.is_completed).length;
      const overdue = activeTodos.filter(t => this.isOverdue(t)).length;
      const recurring = activeTodos.filter(t => t.repeat_mode && t.repeat_mode !== 'none' && !t.is_completed).length;
      const todayTodos = activeTodos.filter(t => U().isTodoForToday(t, this.currentTimeTick || Date.now()));
      const todayTotal = todayTodos.length;
      const todayCompleted = todayTodos.filter(t => t.is_completed).length;
      const todayPending = todayTodos.filter(t => !t.is_completed).length;
      const todayPercent = todayTotal > 0 ? Math.round((todayCompleted / todayTotal) * 100) : (todayCompleted > 0 ? 100 : 0);
      return { total, completed, pending, overdue, recurring, percent: todayPercent, todayTotal, todayCompleted, todayPending, todayPercent };
    },

    getFilterCount(value) {
      if (value === 'today') return (this.todos || []).filter(t => !t.deleted_at && !t.is_completed && (this.isTodoForToday(t) || this.isOverdue(t))).length;
      if (value === 'all') return this.stats.total;
      if (value === 'pending') return this.stats.pending;
      if (value === 'recurring') return this.stats.recurring;
      if (value === 'completed') return this.stats.completed;
      if (value === 'overdue') return this.stats.overdue;
      return 0;
    },

    get sortedTodos() {
      if (!this.todos || this.todos.length === 0) return [];
      const sortBy = this.sortBy || 'due_date-asc';
      const cacheKey = this.listRevision + '|' + this.todos.length + '|' + sortBy + '|' + (this._lastTickMinute || 0);
      if (this._sortedCacheKey === cacheKey) return this._sortedCacheList;

      const activeList = this.todos.filter(t => !t.deleted_at);
      if (activeList.length > 1) {
        const meta = new Map();
        for (let i = 0; i < activeList.length; i++) {
          const t = activeList[i];
          const comp = t.is_completed ? 1 : 0;
          const over = (!comp && this.isOverdue(t)) ? 1 : 0;
          const dueT = t.due_date ? new Date(t.due_date).getTime() : NaN;
          meta.set(t, {
            group: comp ? 2 : (over ? 1 : 0),
            pin: t.is_pinned ? 1 : 0,
            dueMs: isNaN(dueT) ? null : dueT,
            createdMs: new Date(t.created_at).getTime() || 0,
            pos: typeof t.position === 'number' ? t.position : 0
          });
        }
        activeList.sort((a, b) => {
          const mA = meta.get(a);
          const mB = meta.get(b);
          if (mA.group !== mB.group) return mA.group - mB.group;
          if (mA.pin !== mB.pin) return mB.pin - mA.pin;
          if (sortBy === 'custom') {
            if (mA.pos !== mB.pos) return mA.pos - mB.pos;
          } else if (sortBy === 'due_date-desc') {
            if (mA.dueMs !== null && mB.dueMs !== null && mA.dueMs !== mB.dueMs) return mB.dueMs - mA.dueMs;
            if (mA.dueMs !== null && mB.dueMs === null) return -1;
            if (mA.dueMs === null && mB.dueMs !== null) return 1;
          } else if (sortBy === 'created_at-desc') {
            if (mA.createdMs !== mB.createdMs) return mB.createdMs - mA.createdMs;
          } else if (sortBy === 'created_at-asc') {
            if (mA.createdMs !== mB.createdMs) return mA.createdMs - mB.createdMs;
          } else {
            if (mA.dueMs !== null && mB.dueMs !== null && mA.dueMs !== mB.dueMs) return mA.dueMs - mB.dueMs;
            if (mA.dueMs !== null && mB.dueMs === null) return -1;
            if (mA.dueMs === null && mB.dueMs !== null) return 1;
          }
          return mB.createdMs - mA.createdMs;
        });
      }
      this._sortedCacheKey = cacheKey;
      this._sortedCacheList = activeList;
      return activeList;
    },

    get imminentTodos() {
      return (this.todos || []).filter(t => !t.deleted_at && this.isWithin30Minutes(t));
    },

    get imminentSummary() {
      return this.imminentTodos.map(t => '«' + t.title + '» (' + this.formatRemainingDeadlineText(t) + ')').join(', ');
    },

    get allTags() {
      const set = new Set();
      for (const t of (this.todos || [])) {
        if (!t.deleted_at) this.getTags(t).forEach(tg => set.add(tg));
      }
      return Array.from(set).sort();
    },

    get filteredSortedTodos() {
      let list = this.sortedTodos;
      if (this.filterStatus === 'today') list = list.filter(t => !t.is_completed && (this.isTodoForToday(t) || this.isOverdue(t)));
      else if (this.filterStatus === 'pending') list = list.filter(t => !t.is_completed);
      else if (this.filterStatus === 'completed') list = list.filter(t => t.is_completed);
      else if (this.filterStatus === 'overdue') list = list.filter(t => this.isOverdue(t));
      else if (this.filterStatus === 'recurring') list = list.filter(t => t.repeat_mode && t.repeat_mode !== 'none');

      if (this.filterCategory && this.filterCategory !== 'all') list = list.filter(t => t.category === this.filterCategory);
      if (this.filterPriority && this.filterPriority !== 'all') list = list.filter(t => t.priority === this.filterPriority);
      if (this.searchQuery && this.searchQuery.trim()) {
        const q = this.searchQuery.toLowerCase().trim();
        list = list.filter(t => (t.title && t.title.toLowerCase().includes(q)) || (t.description && t.description.toLowerCase().includes(q)));
      }
      if (this.filterTag && this.filterTag !== 'all') {
        list = this.filterTag === 'pomodoro'
          ? list.filter(t => Boolean(t.pomodoro_mode))
          : list.filter(t => this.getTags(t).includes(this.filterTag));
      }
      return list;
    },

    get streak() {
      return U().calculateStreakFromTodos(this.todos, this.historicalStreak || 0);
    },

    get calendarTitle() {
      return 'Tháng ' + (this.calendarDate.getMonth() + 1) + ' / ' + this.calendarDate.getFullYear();
    },

    get calendarDays() {
      const year = this.calendarDate.getFullYear();
      const month = this.calendarDate.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      let startDay = firstDay.getDay();
      startDay = startDay === 0 ? 6 : startDay - 1;

      const pad = n => String(n).padStart(2, '0');
      const days = [];
      const prevMonthLast = new Date(year, month, 0).getDate();
      for (let i = startDay - 1; i >= 0; i--) {
        const prevM = month === 0 ? 12 : month;
        const prevY = month === 0 ? year - 1 : year;
        days.push({ dayNum: prevMonthLast - i, dateStr: prevY + '-' + pad(prevM) + '-' + pad(prevMonthLast - i), isCurrentMonth: false, isToday: false, tasksCount: 0 });
      }

      const todayStr = U().getVnDateParts(Date.now()).dateStr;
      const countByDate = new Map();
      for (const t of (this.todos || [])) {
        if (!t.due_date || t.deleted_at) continue;
        const parts = U().getVnDateParts(t.due_date);
        countByDate.set(parts.dateStr, (countByDate.get(parts.dateStr) || 0) + 1);
      }

      for (let d = 1; d <= lastDay.getDate(); d++) {
        const dateStr = year + '-' + pad(month + 1) + '-' + pad(d);
        days.push({ dayNum: d, dateStr, isCurrentMonth: true, isToday: dateStr === todayStr, tasksCount: countByDate.get(dateStr) || 0 });
      }

      const remaining = (7 - (days.length % 7)) % 7;
      for (let d = 1; d <= remaining; d++) {
        const nextM = month === 11 ? 1 : month + 2;
        const nextY = month === 11 ? year + 1 : year;
        days.push({ dayNum: d, dateStr: nextY + '-' + pad(nextM) + '-' + pad(d), isCurrentMonth: false, isToday: false, tasksCount: 0 });
      }
      return days;
    },

    get selectedDateTodos() {
      if (!this.selectedCalendarDate) return [];
      return (this.todos || []).filter(t => {
        if (!t.due_date || t.deleted_at) return false;
        return U().getVnDateParts(t.due_date).dateStr === this.selectedCalendarDate;
      });
    },

    // ── LIFECYCLE (0MS FIRST PAINT + NON-BLOCKING BACKGROUND INIT) ──
    async init() {
      const unlockAudio = () => {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx && !this.audioCtx) this.audioCtx = new AudioCtx();
          if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
          this.startBackgroundAudioKeepAlive();
        } catch {}
      };
      window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
      window.addEventListener('click', unlockAudio, { once: true, passive: true });

      window.__APP_BOOTED__ = true;
      if (window.__OTA_BOOT_TIMER__) {
        clearTimeout(window.__OTA_BOOT_TIMER__);
        window.__OTA_BOOT_TIMER__ = null;
      }

      this.advanceClockTickIfNeeded(Date.now(), true);
      setTimeout(() => {
        document.querySelectorAll('[x-cloak]').forEach(el => el.removeAttribute('x-cloak'));
      }, 300);

      setInterval(() => {
        if (this.advanceClockTickIfNeeded(Date.now())) this.checkAndResetRecurringTasksLocally();
      }, 1000);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this.advanceClockTickIfNeeded(Date.now(), true);
          this.checkAndResetRecurringTasksLocally();
          this.syncAllNativeLocalNotifications();
        }
      });
      window.addEventListener('focus', () => {
        this.advanceClockTickIfNeeded(Date.now(), true);
        this.checkAndResetRecurringTasksLocally();
        this.syncAllNativeLocalNotifications();
      });

      window.addEventListener('keydown', (e) => {
        const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
        if (e.key === 'Escape') this.closeAllModals();
        if (!isInput) {
          const anyModalOpen = this.showModal || this.showDeleteModal || this.showClearCompletedModal || this.showAboutModal || this.showTrashModal || this.showPomodoroModal || this.showAnalyticsModal || this.showLightbox;
          if (!anyModalOpen) {
            if (e.key === 'n' || e.key === 'N') { e.preventDefault(); this.openCreateModal(); }
            else if (e.key === '/') {
              e.preventDefault();
              document.querySelector('input[x-model="searchQuery"]')?.focus?.();
            }
          }
        }
      });

      const runDeferredStartup = async () => {
        window.Capacitor?.Plugins?.SplashScreen?.hide?.().catch(() => {});
        try {
          const { StatusBar, Style } = window.Capacitor?.Plugins || {};
          if (StatusBar) StatusBar.setStyle({ style: this.darkMode ? Style.Dark : Style.Light }).catch(() => {});
        } catch {}

        try {
          window.Capacitor?.Plugins?.App?.addListener?.('appStateChange', (state) => {
            if (state && state.isActive) {
              this.advanceClockTickIfNeeded(Date.now(), true);
              this.checkAndResetRecurringTasksLocally();
              this.syncAllNativeLocalNotifications();
            }
          });
        } catch {}

        // Tách Service Worker & OTA: chỉ chạy SW trên Web Browser; Capacitor Native tắt SW hoàn toàn
        if (U().shouldRegisterServiceWorker(window)) {
          navigator.serviceWorker.register('/sw.js').catch(() => {});
        } else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistrations().then(regs => regs.forEach(r => r.unregister())).catch(() => {});
        }

        await this.initStorage();
        this.checkAndResetRecurringTasksLocally();
        this.startBackgroundTimerWorker();
        this.initNativeLocalNotifications().catch(() => {});
        this.syncAllNativeLocalNotifications();
        this.initOtaCheck();
      };

      const scheduleAfterPaint = () => {
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(() => { runDeferredStartup().catch(() => {}); }, { timeout: 250 });
        } else {
          setTimeout(() => { runDeferredStartup().catch(() => {}); }, 0);
        }
      };
      if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(() => scheduleAfterPaint());
      else scheduleAfterPaint();
    },

    refreshDataManual(e) {
      if (e?.currentTarget?.blur) e.currentTarget.blur();
      this.isRefreshing = true;
      this.checkAndResetRecurringTasksLocally();
      this.syncAllNativeLocalNotifications();
      setTimeout(() => {
        this.isRefreshing = false;
        this.showToast('Đã làm mới dữ liệu cục bộ!', 'success');
      }, 400);
    },

    closeAllModals() {
      this.showModal = false;
      this.modalDragY = 0;
      this.isDraggingModal = false;
      this.showDeleteModal = false;
      this.showClearCompletedModal = false;
      this.showAboutModal = false;
      this.showTrashModal = false;
      this.showPomodoroModal = false;
      this.showAnalyticsModal = false;
      this.showLightbox = false;
    },

    toggleDarkMode(e) {
      if (e?.currentTarget?.blur) e.currentTarget.blur();
      document.activeElement?.blur?.();
      this.darkMode = !this.darkMode;
      localStorage.setItem('darkMode', this.darkMode);
    },

    showToast(message, type = 'success', action = null) {
      const duration = action ? 5000 : 3000;
      if (!action) {
        const existing = this.toasts.find(t => t.type === type && !t.action);
        if (existing) {
          existing.message = message;
          existing.count = (existing.count || 1) + 1;
          if (existing.timer) clearTimeout(existing.timer);
          existing.timer = setTimeout(() => this.removeToast(existing.id), duration);
          return;
        }
      }
      const id = ++this.toastId;
      const toast = { id, message, type, action, count: 1, offset: false, offsetX: 0, offsetY: 0, touchStartX: 0, touchStartY: 0 };
      toast.timer = setTimeout(() => this.removeToast(id), duration);
      this.toasts.push(toast);
      if (this.toasts.length > 3) this.toasts.shift();
    },

    removeToast(id) {
      this.toasts = this.toasts.filter(t => t.id !== id);
    },

    openAboutModal() { this.showAboutModal = true; },

    async copyToClipboard(text) {
      try {
        if (navigator?.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
      } catch {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        return true;
      } catch {
        return false;
      }
    },

    setViewMode(mode) {
      this.viewMode = mode;
      try { localStorage.setItem('viewMode', mode); } catch {}
    },

    prevCalendarMonth() {
      const d = new Date(this.calendarDate);
      d.setMonth(d.getMonth() - 1);
      this.calendarDate = d;
    },

    nextCalendarMonth() {
      const d = new Date(this.calendarDate);
      d.setMonth(d.getMonth() + 1);
      this.calendarDate = d;
    },

    selectCalendarDay(dateStr) {
      this.selectedCalendarDate = (this.selectedCalendarDate === dateStr ? null : dateStr);
    },

    formatSelectedCalendarDate() {
      if (!this.selectedCalendarDate) return '';
      const parts = this.selectedCalendarDate.split('-');
      return parts.length === 3 ? (parts[2] + '/' + parts[1] + '/' + parts[0]) : this.selectedCalendarDate;
    }
  };
}
window.app = app;
document.addEventListener('alpine:init', () => {
  if (window.Alpine && window.Alpine.data) window.Alpine.data('app', app);
});
`;
