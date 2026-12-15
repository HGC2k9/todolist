// ============================================================
// Client Module: Pure-Local Storage & Offline Data Management
// (Capacitor Preferences + LocalStorage, 0ms CRUD, Native iOS Share)
// ============================================================

export const storageScript = /*javascript*/ `
function getStorageModule() {
  const U = () => globalThis.__TD_UTILS__;
  const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Study', 'Health', 'Shopping', 'Finance'];
  const normalizeTodos = (v) => Array.isArray(v)
    ? v.filter(t => t && typeof t === 'object' && t.id != null && typeof t.title === 'string')
    : [];
  const normalizeCategories = (v) => (Array.isArray(v) && v.length > 0)
    ? v.filter(c => typeof c === 'string' && c.trim())
    : [...DEFAULT_CATEGORIES];
  const normalizeArray = (v) => Array.isArray(v) ? v.filter(item => item && typeof item === 'object') : [];
  const normalizeObjMap = (v) => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  const safeParse = (raw, fallback, validate) => U().safeJsonParse(raw, fallback, validate);

  return {
    todos: safeParse(localStorage.getItem('local_todos'), [], normalizeTodos),
    categories: safeParse(localStorage.getItem('local_categories'), [...DEFAULT_CATEGORIES], normalizeCategories),
    completionHistory: safeParse(localStorage.getItem('local_completion_history'), [], normalizeArray),
    todoImagesMap: safeParse(localStorage.getItem('local_todo_images'), {}, normalizeObjMap),

    todosLoading: false,
    todoSaving: false,
    searchQuery: '',
    showModal: false,
    showDeleteModal: false,
    showClearCompletedModal: false,
    showTrashModal: false,
    showAnalyticsModal: false,
    draggedTodo: null,
    todoToDelete: null,
    confirmDialog: {
      show: false,
      title: '',
      message: '',
      confirmText: 'Đồng ý',
      cancelText: 'Hủy',
      isDanger: false,
      icon: '⚠️',
      resolve: null
    },
    editingTodo: null,
    editingTodoImages: [],
    customCategoryMode: false,
    newCategoryName: '',
    newSubtaskInput: '',
    newTagInput: '',
    lightboxImage: null,
    showLightbox: false,
    activePhotoTodoId: null,
    compactMode: localStorage.getItem('compactMode') === 'true',
    swipedTodoId: null,
    highlightedTodoId: null,
    _quickAdding: false,
    _lastQuickText: '',
    _isDeletingTodo: false,

    todoForm: {
      title: '',
      description: '',
      category: 'Personal',
      priority: 'Medium',
      repeat_mode: 'none',
      due_datetime: '',
      daily_time: '18:00',
      weekly_day: 1,
      weekly_time: '18:00',
      is_pinned: false,
      pomodoro_mode: false,
      subtasks: [],
      tags: [],
      reminder_offset: 0,
      estimated_minutes: 0,
      actual_minutes: 0
    },

    // ─── LƯU TRỮ CỤC BỘ (CAPACITOR PREFERENCES + LOCALSTORAGE) ───
    async saveToPreferences(key, value) {
      try {
        const str = JSON.stringify(value);
        try {
          localStorage.setItem(key, str);
        } catch (lsErr) {
          console.warn('localStorage quota warning for ' + key + ':', lsErr);
        }
        const Prefs = window.Capacitor?.Plugins?.Preferences;
        if (Prefs?.set) await Prefs.set({ key, value: str });
      } catch (err) {
        console.warn('saveToPreferences error:', err);
      }
    },

    async loadFromPreferences(key, defaultVal, validate) {
      try {
        const Prefs = window.Capacitor?.Plugins?.Preferences;
        if (Prefs?.get) {
          const res = await Prefs.get({ key });
          if (res && typeof res.value === 'string' && res.value.trim()) {
            return safeParse(res.value, defaultVal, validate);
          }
        }
        const local = localStorage.getItem(key);
        if (local) return safeParse(local, defaultVal, validate);
      } catch (err) {
        console.warn('loadFromPreferences error:', err);
      }
      return defaultVal;
    },

    async persistAllData() {
      await Promise.all([
        this.saveToPreferences('local_todos', this.todos),
        this.saveToPreferences('local_categories', this.categories),
        this.saveToPreferences('local_completion_history', this.completionHistory),
        this.saveToPreferences('local_todo_images', this.todoImagesMap)
      ]);
    },

    async initStorage() {
      try {
        const [loadedTodos, loadedCats, loadedHist, loadedImgs] = await Promise.all([
          this.loadFromPreferences('local_todos', this.todos, normalizeTodos),
          this.loadFromPreferences('local_categories', this.categories, normalizeCategories),
          this.loadFromPreferences('local_completion_history', this.completionHistory, normalizeArray),
          this.loadFromPreferences('local_todo_images', this.todoImagesMap, normalizeObjMap)
        ]);
        if (Array.isArray(loadedTodos) && loadedTodos.length > 0) {
          this.todos = loadedTodos;
          if (typeof this.touchListRevision === 'function') this.touchListRevision();
        }
        if (Array.isArray(loadedCats) && loadedCats.length > 0) this.categories = loadedCats;
        if (Array.isArray(loadedHist) && loadedHist.length > 0) this.completionHistory = loadedHist;
        if (loadedImgs && typeof loadedImgs === 'object' && !Array.isArray(loadedImgs)) this.todoImagesMap = loadedImgs;
      } catch (e) {
        console.warn('initStorage error:', e);
      }
    },

    // ─── HELPERS ───
    getSubtasks(todo) {
      if (!todo || !todo.subtasks) return [];
      const list = Array.isArray(todo.subtasks) ? todo.subtasks : safeParse(todo.subtasks, []);
      if (!Array.isArray(list)) return [];
      const seenIds = new Set();
      return list.map((st, idx) => {
        if (!st || typeof st !== 'object') {
          return { id: 'st_' + (todo.id || 't') + '_' + idx, title: String(st || ''), is_completed: 0 };
        }
        let id = st.id;
        if (!id || seenIds.has(id)) {
          id = 'st_' + (todo.id || 't') + '_' + idx + '_' + Math.random().toString(36).slice(2, 6);
          st.id = id;
        }
        seenIds.add(id);
        return st;
      });
    },

    getTags(todo) {
      if (!todo || !todo.tags) return [];
      if (Array.isArray(todo.tags)) return todo.tags;
      const parsed = safeParse(todo.tags, []);
      return Array.isArray(parsed) ? parsed : [];
    },

    generateLocalId(prefix = 'task') {
      return prefix + '_' + Date.now() + '_' + Math.random().toString(36).substring(2, 8);
    },

    toggleCompactMode() {
      this.compactMode = !this.compactMode;
      try { localStorage.setItem('compactMode', String(this.compactMode)); } catch {}
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      if (typeof this.playSound === 'function') this.playSound('click');
      this.showToast(this.compactMode ? 'Đã bật chế độ hiển thị Gọn' : 'Đã bật chế độ hiển thị Chi tiết', 'info');
    },

    parseQuickTaskText(rawText) {
      return U().parseTaskFromText(rawText);
    },

    async quickAddFromText(rawText) {
      const val = String(rawText || '').trim();
      if (!val) return;
      if (this._quickAdding && this._lastQuickText === val) return;
      this._quickAdding = true;
      this._lastQuickText = val;
      try {
        const parsed = this.parseQuickTaskText(val);
        const title = String(parsed?.title || '').trim();
        if (!title) return;
        const nowIso = new Date().toISOString();
        const maxPos = this.todos.reduce((max, t) => Math.max(max, typeof t.position === 'number' ? t.position : 0), 0);
        const newTodo = {
          id: this.generateLocalId('task'),
          title,
          description: '',
          category: parsed.category || 'Personal',
          priority: parsed.priority || 'Medium',
          repeat_mode: 'none',
          due_date: parsed.dueDate,
          is_pinned: 0,
          pomodoro_mode: 0,
          subtasks: [],
          tags: parsed.tags || [],
          reminder_offset: 0,
          estimated_minutes: 0,
          actual_minutes: 0,
          status: 'todo',
          is_completed: 0,
          deleted_at: null,
          position: maxPos + 1,
          created_at: nowIso,
          updated_at: nowIso
        };
        this.searchQuery = '';
        this.todos.unshift(newTodo);
        if (typeof this.touchListRevision === 'function') this.touchListRevision();
        await this.persistAllData();
        if (newTodo.due_date) this.scheduleNativeLocalNotification(newTodo);
        if (typeof this.playSound === 'function') this.playSound('add');
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('success');
        this.showToast('⚡ Đã tạo nhanh: "' + newTodo.title + '"', 'success');
      } finally {
        this._quickAdding = false;
      }
    },

    async postponeTodo15m(todo, e) {
      if (e?.stopPropagation) e.stopPropagation();
      if (!todo) return;
      const nowMs = Date.now();
      todo.due_date = U().calculatePostponedDueDate(todo.due_date, 15, nowMs);
      todo.reminder_offset = 0;
      todo.updated_at = new Date(nowMs).toISOString();
      todo._swipeX = 0;
      todo._swipeFullReady = false;
      if (this.swipedTodoId === todo.id && typeof this.closeOpenedSwipe === 'function') this.closeOpenedSwipe();
      this.swipedTodoId = null;
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      if (typeof this.advanceClockTickIfNeeded === 'function') this.advanceClockTickIfNeeded(nowMs, true);
      await this.persistAllData();
      if (typeof this.cancelNativeLocalNotification === 'function') await this.cancelNativeLocalNotification(todo.id);
      if (typeof this.scheduleNativeLocalNotification === 'function') await this.scheduleNativeLocalNotification(todo);
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      if (typeof this.playSound === 'function') this.playSound('click');
      this.showToast('⏰ Đã hoãn thêm 15 phút', 'info');
    },

    async postponeTodo(todo, mode = '1h', e) {
      if (e?.stopPropagation) e.stopPropagation();
      if (mode === '15m') return this.postponeTodo15m(todo, e);
      const nowMs = Date.now();
      let targetMs = nowMs + 3600000;
      if (mode === 'tomorrow') {
        const base = todo.due_date ? U().parseDateSafe(todo.due_date) : null;
        const vnBase = base ? U().getVnDateParts(base) : U().getVnDateParts(nowMs);
        const vnTomo = U().getVnDateParts(nowMs + 86400000);
        targetMs = Date.UTC(vnTomo.year, vnTomo.month, vnTomo.day, vnBase.hours, vnBase.minutes, 0) - 7 * 3600000;
      } else if (todo.due_date) {
        const cur = U().parseDateSafe(todo.due_date);
        if (cur && cur.getTime() > nowMs) targetMs = cur.getTime() + 3600000;
      }
      todo.due_date = new Date(targetMs).toISOString();
      todo.updated_at = new Date().toISOString();
      todo._swipeX = 0;
      this.swipedTodoId = null;
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      await this.cancelNativeLocalNotification(todo.id);
      this.scheduleNativeLocalNotification(todo);
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      if (typeof this.playSound === 'function') this.playSound('click');
      this.showToast(mode === 'tomorrow' ? '📅 Đã dời hạn sang Ngày mai' : '⏰ Đã dời hạn thêm +1 giờ', 'info');
    },

    focusFirstImminentTodo() {
      const target = (this.imminentTodos && this.imminentTodos[0]) || (this.todos || []).find(t => !t.deleted_at && !t.is_completed && t.due_date);
      if (!target) return;
      if (typeof this.setViewMode === 'function') this.setViewMode('list');
      else this.viewMode = 'list';
      this.filterStatus = 'pending';
      this.filterCategory = 'all';
      this.filterPriority = 'all';
      this.filterTag = 'all';
      this.searchQuery = '';
      this.highlightedTodoId = target.id;
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      if (this._highlightTimer) clearTimeout(this._highlightTimer);
      this._highlightTimer = setTimeout(() => {
        if (this.highlightedTodoId === target.id) this.highlightedTodoId = null;
      }, 1600);
      this.$nextTick(() => {
        setTimeout(() => {
          const el = typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById('todo-card-' + target.id) : null;
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
      });
    },

    // ─── TODOS CRUD (0MS PHẢN HỒI TỨC THÌ + CẬP NHẬT DOM CỤC BỘ) ───
    openCreateModal() {
      if (typeof this.playSound === 'function') this.playSound('sheet');
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      this.editingTodo = null;
      this.customCategoryMode = false;
      this.newSubtaskInput = '';
      this.newTagInput = '';
      const vnNow = U().getVnDateParts(Date.now());
      this.todoForm = {
        title: '',
        description: '',
        category: this.categories[0] || 'Personal',
        priority: 'Medium',
        repeat_mode: 'none',
        due_datetime: vnNow.inputStr,
        daily_time: vnNow.timeStr,
        weekly_day: vnNow.dayOfWeek,
        weekly_time: vnNow.timeStr,
        is_pinned: false,
        pomodoro_mode: false,
        subtasks: [],
        tags: [],
        reminder_offset: 0,
        estimated_minutes: 0,
        actual_minutes: 0
      };
      this.editingTodoImages = [];
      this.showModal = true;
    },

    openEditModal(todo, e) {
      if (e?.currentTarget?.blur) e.currentTarget.blur();
      this.editingTodo = todo;
      this.customCategoryMode = false;
      this.newSubtaskInput = '';
      this.newTagInput = '';
      const vn = todo.due_date ? U().getVnDateParts(todo.due_date) : null;
      const timeStr = vn ? vn.timeStr : '18:00';
      const dayVal = vn ? vn.dayOfWeek : 1;
      this.todoForm = {
        title: todo.title,
        description: todo.description || '',
        category: todo.category || 'Personal',
        priority: todo.priority || 'Medium',
        repeat_mode: todo.repeat_mode || 'none',
        due_datetime: this.toLocalDatetimeInput(todo.due_date),
        daily_time: timeStr,
        weekly_day: dayVal,
        weekly_time: timeStr,
        is_pinned: Boolean(todo.is_pinned),
        pomodoro_mode: Boolean(todo.pomodoro_mode),
        subtasks: this.getSubtasks(todo).map(st => ({ ...st })),
        tags: [...this.getTags(todo)],
        reminder_offset: todo.reminder_offset || 0,
        estimated_minutes: todo.estimated_minutes || 0,
        actual_minutes: todo.actual_minutes || 0
      };
      this.editingTodoImages = (this.todoImagesMap[todo.id] || []).map(img => ({ ...img }));
      this.showModal = true;
    },

    async saveTodo() {
      if (this.todoSaving) return;
      const cleanTitle = String(this.todoForm?.title || '').trim();
      if (!cleanTitle) {
        if (typeof this.showToast === 'function') this.showToast('Vui lòng nhập tiêu đề công việc!', 'warning');
        return;
      }
      this.todoSaving = true;
      try {
        let dueDateISO = null;
        const mode = this.todoForm.repeat_mode || 'none';
        if (mode === 'none') {
          if (this.todoForm.due_datetime) {
            const d = U().parseDateSafe(this.todoForm.due_datetime);
            if (d && !isNaN(d.getTime())) dueDateISO = d.toISOString();
          }
        } else if (mode === 'daily') {
          const [h, m] = (this.todoForm.daily_time || '18:00').split(':').map(Number);
          const vnNow = U().getVnDateParts(Date.now());
          let targetMs = Date.UTC(vnNow.year, vnNow.month, vnNow.day, h || 0, m || 0, 0, 0) - 7 * 3600000;
          if (targetMs <= Date.now()) targetMs += 86400000;
          dueDateISO = new Date(targetMs).toISOString();
        } else if (mode === 'weekly') {
          const [h, m] = (this.todoForm.weekly_time || '18:00').split(':').map(Number);
          const vnNow = U().getVnDateParts(Date.now());
          const targetDay = Number(this.todoForm.weekly_day ?? 1);
          let daysUntil = (targetDay - vnNow.dayOfWeek + 7) % 7;
          let targetMs = Date.UTC(vnNow.year, vnNow.month, vnNow.day, h || 0, m || 0, 0, 0) - 7 * 3600000;
          if (daysUntil === 0 && targetMs <= Date.now()) daysUntil = 7;
          targetMs += daysUntil * 86400000;
          dueDateISO = new Date(targetMs).toISOString();
        }

        const nowIso = new Date().toISOString();
        const payload = {
          title: cleanTitle,
          description: String(this.todoForm.description || '').trim(),
          category: this.todoForm.category,
          priority: this.todoForm.priority,
          repeat_mode: this.todoForm.repeat_mode,
          due_date: dueDateISO,
          is_pinned: this.todoForm.is_pinned ? 1 : 0,
          pomodoro_mode: this.todoForm.pomodoro_mode ? 1 : 0,
          subtasks: this.todoForm.subtasks || [],
          tags: this.todoForm.tags || [],
          reminder_offset: this.todoForm.reminder_offset || 0,
          estimated_minutes: Number(this.todoForm.estimated_minutes) || 0,
          actual_minutes: Number(this.todoForm.actual_minutes) || 0
        };

        if (this.editingTodo) {
          const editId = this.editingTodo.id;
          const idx = this.todos.findIndex(t => t.id === editId);
          if (idx !== -1) {
            Object.assign(this.todos[idx], payload, { updated_at: nowIso });
            if (this.editingTodoImages) this.todoImagesMap[editId] = this.editingTodoImages;
            if (typeof this.touchListRevision === 'function') this.touchListRevision();
            await this.persistAllData();
            this.scheduleNativeLocalNotification(this.todos[idx]);
            this.showToast('Đã cập nhật công việc!');
          }
        } else {
          const newId = this.generateLocalId('task');
          const newTodo = {
            id: newId,
            ...payload,
            status: 'todo',
            is_completed: 0,
            deleted_at: null,
            position: this.todos.length,
            created_at: nowIso,
            updated_at: nowIso
          };
          this.todos.unshift(newTodo);
          if (this.editingTodoImages && this.editingTodoImages.length > 0) this.todoImagesMap[newId] = this.editingTodoImages;
          if (typeof this.touchListRevision === 'function') this.touchListRevision();
          await this.persistAllData();
          this.scheduleNativeLocalNotification(newTodo);
          if (typeof this.playSound === 'function') this.playSound('add');
          this.showToast('Đã thêm công việc mới!');
        }
        this.showModal = false;
        this.editingTodo = null;
        this.editingTodoImages = [];
      } finally {
        this.todoSaving = false;
      }
    },

    async toggleTodo(todo, e) {
      if (e?.stopPropagation) e.stopPropagation();
      if (!todo || todo._isToggling) return;
      todo._isToggling = true;
      const newStatus = todo.is_completed ? 0 : 1;

      if (newStatus === 1) {
        const uncompleted = this.getSubtasks(todo).filter(st => !st.is_completed);
        if (uncompleted.length > 0) {
          delete todo._isToggling;
          if (typeof this.triggerHaptic === 'function') this.triggerHaptic('warning');
          this.showToast('Chưa thể hoàn thành: còn ' + uncompleted.length + ' việc con chưa xong!', 'warning');
          return;
        }
        // Cập nhật hiệu ứng thu gọn trực tiếp lên đúng phần tử DOM của thẻ đó (không re-render cả danh sách)
        const cardEl = typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById('todo-card-' + todo.id) : null;
        if (cardEl) cardEl.classList.add('todo-card-collapsing');
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('success');
        if (typeof this.playSound === 'function') this.playSound('complete');
        setTimeout(async () => {
          if (cardEl) cardEl.classList.remove('todo-card-collapsing');
          await this.executeToggleTodo(todo, newStatus, true);
          delete todo._isToggling;
        }, 280);
        return;
      }

      await this.executeToggleTodo(todo, newStatus, false);
      setTimeout(() => { delete todo._isToggling; }, 220);
    },

    async executeToggleTodo(todo, targetStatus, soundAlreadyPlayed = false) {
      if (this.swipedTodoId === todo.id && typeof this.closeOpenedSwipe === 'function') this.closeOpenedSwipe();
      const prevStatus = todo.is_completed;
      todo.is_completed = targetStatus;
      todo.status = targetStatus === 1 ? 'completed' : 'todo';
      todo.updated_at = new Date().toISOString();

      if (targetStatus === 1) {
        if (!soundAlreadyPlayed) {
          if (typeof this.triggerHaptic === 'function') this.triggerHaptic('success');
          if (typeof this.playSound === 'function') this.playSound('complete');
        }
        this.playChime();
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        this.triggerConfetti();
        this.cancelNativeLocalNotification(todo.id);

        const vn = U().getVnDateParts(Date.now());
        this.completionHistory.push({
          id: this.generateLocalId('hist'),
          todo_id: todo.id,
          task_title: todo.title,
          completed_at: new Date().toISOString(),
          date_str: vn.dateStr,
          category: todo.category,
          priority: todo.priority,
          actual_minutes: todo.actual_minutes || 0,
          created_at: new Date().toISOString()
        });

        if (todo.repeat_mode && todo.repeat_mode !== 'none' && todo.due_date) {
          const d = new Date(todo.due_date);
          if (!isNaN(d.getTime())) {
            const increment = todo.repeat_mode === 'daily' ? 1 : 7;
            d.setDate(d.getDate() + increment);
            while (d.getTime() < Date.now()) d.setDate(d.getDate() + increment);
            todo.due_date = d.toISOString();
          }
        }
      } else {
        if (typeof this.playSound === 'function') this.playSound('uncomplete');
        this.scheduleNativeLocalNotification(todo);
        const histIdx = this.completionHistory.map(h => h.todo_id).lastIndexOf(todo.id);
        if (histIdx !== -1) this.completionHistory.splice(histIdx, 1);
      }

      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      if (targetStatus === 1 && this.stats?.todayTotal > 0 && this.stats?.todayPercent === 100) {
        setTimeout(() => { if (typeof this.playSound === 'function') this.playSound('all_done'); }, 260);
      }
      this.showToast(todo.is_completed ? 'Hoàn thành xuất sắc! 🎉' : 'Đã chuyển sang đang chờ.', 'info', {
        label: 'Hoàn tác',
        onClick: () => this.executeToggleTodo(todo, prevStatus)
      });
    },

    async togglePin(todo, e) {
      if (e?.stopPropagation) e.stopPropagation();
      todo.is_pinned = todo.is_pinned ? 0 : 1;
      todo._swipeX = 0;
      this.swipedTodoId = null;
      todo.updated_at = new Date().toISOString();
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      this.showToast(todo.is_pinned ? 'Đã ghim công việc lên đầu' : 'Đã bỏ ghim');
    },

    async toggleSubtask(todo, subtaskId) {
      const subs = this.getSubtasks(todo);
      const target = subs.find(st => st.id === subtaskId);
      if (target) {
        target.is_completed = target.is_completed ? 0 : 1;
        todo.subtasks = subs;
        todo.updated_at = new Date().toISOString();
        await this.persistAllData();
        if (typeof this.playSound === 'function') this.playSound('click');
      }
    },

    confirmDelete(todo) {
      this.todoToDelete = todo;
      this.showDeleteModal = true;
    },

    async deleteTodo() {
      if (this._isDeletingTodo || !this.todoToDelete) return;
      const targetId = this.todoToDelete.id;
      this._isDeletingTodo = true;
      this.todoToDelete = null;
      this.showDeleteModal = false;
      try {
        const targetItem = this.todos.find(t => t.id === targetId);
        if (targetItem && !targetItem.deleted_at) {
          targetItem.deleted_at = new Date().toISOString();
          targetItem._swipeX = 0;
          this.swipedTodoId = null;
          this.cancelNativeLocalNotification(targetId);
          if (typeof this.touchListRevision === 'function') this.touchListRevision();
          await this.persistAllData();
          if (typeof this.triggerHaptic === 'function') this.triggerHaptic('warning');
          if (typeof this.playSound === 'function') this.playSound('delete');
          this.showToast('Đã chuyển công việc vào thùng rác', 'info', {
            label: 'Hoàn tác',
            onClick: () => this.restoreTodo(targetItem)
          });
        }
      } finally {
        this._isDeletingTodo = false;
      }
    },

    async restoreTodo(todo) {
      todo.deleted_at = null;
      todo.updated_at = new Date().toISOString();
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.scheduleNativeLocalNotification(todo);
      if (typeof this.playSound === 'function') this.playSound('add');
      this.showToast('Đã khôi phục công việc!');
    },

    async clearTrashConfirmed() {
      const deletedIds = this.todos.filter(t => t.deleted_at).map(t => t.id);
      deletedIds.forEach(id => {
        this.cancelNativeLocalNotification(id);
        delete this.todoImagesMap[id];
      });
      this.todos = this.todos.filter(t => !t.deleted_at);
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.showTrashModal = false;
      this.showToast('Đã dọn sạch thùng rác');
    },

    async clearCompleted() {
      const completed = this.todos.filter(t => t.is_completed && !t.deleted_at);
      const nowIso = new Date().toISOString();
      completed.forEach(t => {
        t.deleted_at = nowIso;
        this.cancelNativeLocalNotification(t.id);
      });
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.showClearCompletedModal = false;
      this.showToast('Đã chuyển các việc đã xong vào thùng rác');
    },

    async addCategory() {
      const name = this.newCategoryName.trim();
      if (!name) return;
      if (!this.categories.includes(name)) {
        this.categories.push(name);
        await this.persistAllData();
        this.showToast('Đã thêm danh mục: ' + name);
      }
      this.todoForm.category = name;
      this.customCategoryMode = false;
      this.newCategoryName = '';
    },

    // ─── SAO LƯU & XUẤT/NHẬP DỮ LIỆU ───
    buildBackupPayload() {
      return {
        app: 'ToDoList-Local',
        version: this.appVersion || '3.8.0',
        exported_at: new Date().toISOString(),
        todos: this.todos,
        categories: this.categories,
        completion_history: this.completionHistory
      };
    },

    async exportJsonLocally() {
      try {
        const jsonStr = JSON.stringify(this.buildBackupPayload(), null, 2);
        const fileName = 'todolist-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        if (navigator.share && typeof File !== 'undefined') {
          try {
            const file = new File([jsonStr], fileName, { type: 'application/json' });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              await navigator.share({ title: 'Sao lưu ToDoList', text: 'Bản sao lưu gồm ' + this.todos.length + ' công việc', files: [file] });
              this.showToast('✅ Đã mở bảng chia sẻ/lưu tệp iOS!', 'success');
              return;
            }
          } catch (shareErr) {
            if (shareErr.name === 'AbortError') return;
          }
        }
        try {
          const url = URL.createObjectURL(new Blob([jsonStr], { type: 'application/json' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = fileName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          this.showToast('✅ Đã tải file sao lưu về máy!', 'success');
          return;
        } catch {}
        await this.copyBackupToClipboard();
      } catch (err) {
        console.warn('exportJsonLocally error:', err);
        await this.copyBackupToClipboard();
      }
    },

    async copyBackupToClipboard() {
      try {
        const jsonStr = JSON.stringify(this.buildBackupPayload(), null, 2);
        const copied = await this.copyToClipboard(jsonStr);
        if (copied) this.showToast('✅ Đã chép dữ liệu sao lưu JSON vào Clipboard!', 'success');
        else prompt('Hãy sao chép toàn bộ nội dung JSON bên dưới:', jsonStr);
      } catch (e) {
        this.showToast('Lỗi sao chép: ' + e.message, 'error');
      }
    },

    async handleImportJsonFile(event) {
      const file = event?.target?.files?.[0];
      if (!file) return;
      try {
        const reader = new FileReader();
        reader.onload = async (e) => {
          try {
            const parsed = JSON.parse(e.target.result);
            const incomingTodos = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.todos) ? parsed.todos : null);
            if (!incomingTodos) throw new Error('File sao lưu không chứa danh sách công việc hợp lệ.');
            const existingIds = new Set(this.todos.map(t => t.id));
            let addedCount = 0;
            for (const t of incomingTodos) {
              if (!t || !t.title) continue;
              if (!t.id || existingIds.has(t.id)) t.id = this.generateLocalId('task');
              this.todos.push(t);
              addedCount++;
            }
            if (Array.isArray(parsed.categories)) this.categories = Array.from(new Set([...this.categories, ...parsed.categories]));
            if (Array.isArray(parsed.completion_history)) this.completionHistory.push(...parsed.completion_history);
            if (typeof this.touchListRevision === 'function') this.touchListRevision();
            await this.persistAllData();
            this.syncAllNativeLocalNotifications();
            this.showToast('🎉 Đã nhập thành công ' + addedCount + ' công việc vào máy!', 'success');
          } catch (parseErr) {
            this.showToast('Lỗi đọc file: ' + parseErr.message, 'error');
          }
        };
        reader.readAsText(file);
      } catch (err) {
        this.showToast('Không thể mở file: ' + err.message, 'error');
      }
    },

    exportIcalLocally() {
      try {
        const validTodos = this.todos.filter(t => !t.deleted_at && t.due_date);
        const pad = (n) => String(n).padStart(2, '0');
        const formatIcs = (d) => d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
        const nowStamp = formatIcs(new Date());
        const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ToDoList Local iOS//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:ToDoList', 'X-WR-TIMEZONE:Asia/Ho_Chi_Minh'];
        for (const t of validTodos) {
          const d = U().parseDateSafe(t.due_date);
          if (!d) continue;
          const endD = new Date(d.getTime() + 1800000);
          lines.push('BEGIN:VEVENT', 'UID:task-' + t.id + '@todolist.local', 'DTSTAMP:' + nowStamp, 'DTSTART:' + formatIcs(d), 'DTEND:' + formatIcs(endD), 'SUMMARY:' + (t.title || 'Công việc'));
          if (t.description) lines.push('DESCRIPTION:' + String(t.description).replace(/\\n/g, ' '));
          lines.push('STATUS:' + (t.is_completed ? 'COMPLETED' : 'CONFIRMED'), 'END:VEVENT');
        }
        lines.push('END:VCALENDAR');
        const url = URL.createObjectURL(new Blob([lines.join('\\r\\n')], { type: 'text/calendar;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'todolist-calendar.ics';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        this.showToast('✅ Đã xuất lịch .ics thành công!', 'success');
      } catch (e) {
        this.showToast('Lỗi xuất file lịch: ' + e.message, 'error');
      }
    },

    // ─── MODALS & FORM INTERACTIONS ───
    openAnalytics() { this.showAnalyticsModal = true; },
    openTrashModal() { this.showTrashModal = true; },
    confirmClearCompleted() { this.showClearCompletedModal = true; },

    async restoreAllTrash() {
      const trashed = (this.todos || []).filter(t => Boolean(t.deleted_at));
      if (!trashed.length) return;
      const nowIso = new Date().toISOString();
      trashed.forEach(t => {
        t.deleted_at = null;
        t.updated_at = nowIso;
        this.scheduleNativeLocalNotification(t);
      });
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.showToast('Đã khôi phục ' + trashed.length + ' công việc! 🎉', 'success');
    },

    async emptyTrash() {
      const trashed = (this.todos || []).filter(t => Boolean(t.deleted_at));
      if (!trashed.length) return;
      const ok = await this.askConfirm({
        title: 'Dọn sạch thùng rác?',
        message: 'Bạn có chắc chắn muốn dọn sạch toàn bộ thùng rác? Toàn bộ ' + trashed.length + ' công việc trong thùng rác sẽ bị xóa vĩnh viễn!',
        confirmText: 'Dọn sạch tất cả',
        isDanger: true,
        icon: '🗑️'
      });
      if (ok) await this.clearTrashConfirmed();
    },

    async deletePermanently(todo) {
      if (!todo || !todo.id) return;
      const ok = await this.askConfirm({
        title: 'Xóa vĩnh viễn công việc?',
        message: 'Bạn có chắc chắn muốn xóa vĩnh viễn "' + (todo.title || 'công việc này') + '"? Dữ liệu sẽ không thể khôi phục!',
        confirmText: 'Xóa vĩnh viễn',
        isDanger: true,
        icon: '🗑️'
      });
      if (!ok) return;
      const idx = this.todos.findIndex(t => t.id === todo.id);
      if (idx !== -1) this.todos.splice(idx, 1);
      delete this.todoImagesMap[todo.id];
      this.cancelNativeLocalNotification(todo.id);
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.showToast('Đã xóa vĩnh viễn công việc', 'info');
    },

    askConfirm(opts) {
      return new Promise((resolve) => {
        this.confirmDialog = {
          show: true,
          title: opts.title || 'Xác nhận',
          message: opts.message || '',
          confirmText: opts.confirmText || 'Đồng ý',
          cancelText: opts.cancelText || 'Hủy',
          isDanger: Boolean(opts.isDanger),
          icon: opts.icon || '⚠️',
          resolve
        };
      });
    },

    closeConfirm(result) {
      if (typeof this.confirmDialog?.resolve === 'function') {
        this.confirmDialog.resolve(Boolean(result));
        this.confirmDialog.resolve = null;
      }
      this.confirmDialog.show = false;
    },

    addSubtask() {
      const val = (this.newSubtaskInput || '').trim();
      if (!val) return;
      if (!Array.isArray(this.todoForm.subtasks)) this.todoForm.subtasks = [];
      this.todoForm.subtasks.push({ id: this.generateLocalId('sub'), title: val, is_completed: 0 });
      this.newSubtaskInput = '';
      if (typeof this.playSound === 'function') this.playSound('click');
    },

    removeSubtask(idx) {
      if (Array.isArray(this.todoForm.subtasks)) this.todoForm.subtasks.splice(idx, 1);
    },

    addTag() {
      const val = (this.newTagInput || '').replace(/^#/, '').trim().toLowerCase();
      if (!val) return;
      if (!Array.isArray(this.todoForm.tags)) this.todoForm.tags = [];
      if (!this.todoForm.tags.includes(val)) this.todoForm.tags.push(val);
      this.newTagInput = '';
    },

    removeTag(idx) {
      if (Array.isArray(this.todoForm.tags)) this.todoForm.tags.splice(idx, 1);
    },

    getUncompletedSubtasksCount(todo) {
      return todo ? this.getSubtasks(todo).filter(st => !st.is_completed).length : 0;
    },

    hasUncompletedSubtasks(todo) {
      return todo ? this.getSubtasks(todo).some(st => !st.is_completed) : false;
    },

    onDragStart(todo, e) {
      this.draggedTodo = todo;
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', todo.id); } catch {}
    },

    onDragOver(todo, e) {
      if (this.sortBy === 'custom' && this.draggedTodo && this.draggedTodo.id !== todo.id) e.preventDefault();
    },

    async onDrop(targetTodo, e) {
      if (this.sortBy !== 'custom' || !this.draggedTodo || this.draggedTodo.id === targetTodo.id) return;
      e.preventDefault();
      const fromIdx = this.todos.findIndex(t => t.id === this.draggedTodo.id);
      const toIdx = this.todos.findIndex(t => t.id === targetTodo.id);
      if (fromIdx === -1 || toIdx === -1) return;
      const [moved] = this.todos.splice(fromIdx, 1);
      this.todos.splice(toIdx, 0, moved);
      this.todos.forEach((t, i) => { t.position = i; });
      this.draggedTodo = null;
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
    },

    onDragEnd() { this.draggedTodo = null; },

    async moveTodo(todo, direction) {
      const currentList = this.filteredSortedTodos;
      const idx = currentList.findIndex(t => t.id === todo.id);
      const targetIdx = idx + direction;
      if (idx === -1 || targetIdx < 0 || targetIdx >= currentList.length) return;
      const targetTodo = currentList[targetIdx];
      const fromIdx = this.todos.findIndex(t => t.id === todo.id);
      const toIdx = this.todos.findIndex(t => t.id === targetTodo.id);
      if (fromIdx === -1 || toIdx === -1) return;
      const [moved] = this.todos.splice(fromIdx, 1);
      this.todos.splice(toIdx, 0, moved);
      this.todos.forEach((t, i) => { t.position = i; });
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
    },

    async duplicateTodo(todo, e) {
      if (e?.currentTarget?.blur) e.currentTarget.blur();
      const nowIso = new Date().toISOString();
      const newTodo = { ...todo, id: this.generateLocalId('todo'), title: todo.title + ' (Bản sao)', is_completed: 0, created_at: nowIso, updated_at: nowIso };
      this.todos.unshift(newTodo);
      if (typeof this.touchListRevision === 'function') this.touchListRevision();
      await this.persistAllData();
      this.scheduleNativeLocalNotification(newTodo);
      this.showToast('Đã nhân bản công việc!');
    },

    // ─── PROOF IMAGES & LIGHTBOX ───
    getTodoImages(todoId) {
      const list = todoId && this.todoImagesMap ? this.todoImagesMap[todoId] : null;
      return Array.isArray(list) ? list : [];
    },

    openLightbox(imageData, e) {
      if (e?.stopPropagation) e.stopPropagation();
      if (!imageData) return;
      this.lightboxImage = imageData;
      this.showLightbox = true;
      if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
    },

    closeLightbox() {
      this.showLightbox = false;
      this.lightboxImage = null;
    },

    async compressImageToDataUrl(rawDataUrl) {
      return new Promise((resolve) => {
        if (!rawDataUrl || typeof rawDataUrl !== 'string') return resolve('');
        try {
          const img = new Image();
          img.onload = () => {
            try {
              const maxDim = 960;
              let w = img.naturalWidth || img.width || 800;
              let h = img.naturalHeight || img.height || 800;
              if (w > maxDim || h > maxDim) {
                if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
                else { w = Math.round((w * maxDim) / h); h = maxDim; }
              }
              const canvas = document.createElement('canvas');
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              if (!ctx) return resolve(rawDataUrl);
              ctx.drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.75) || rawDataUrl);
            } catch {
              resolve(rawDataUrl);
            }
          };
          img.onerror = () => resolve(rawDataUrl);
          img.src = rawDataUrl;
        } catch {
          resolve(rawDataUrl);
        }
      });
    },

    async saveProofDataUrl(dataUrl, fileName = '') {
      if (!dataUrl) return;
      const safeName = fileName || ('proof_' + Date.now() + '.jpg');
      const targetId = this.activePhotoTodoId || this.editingTodo?.id;
      this.activePhotoTodoId = null;

      if (targetId) {
        const curMap = this.todoImagesMap || {};
        const prevList = Array.isArray(curMap[targetId]) ? curMap[targetId] : [];
        const newImg = { id: 'img_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), image_data: dataUrl, file_name: safeName, created_at: new Date().toISOString() };
        this.todoImagesMap = { ...curMap, [targetId]: [...prevList, newImg] };
        if (this.editingTodo && this.editingTodo.id === targetId) {
          this.editingTodoImages = [...(this.editingTodoImages || []), { ...newImg }];
        }
        await this.persistAllData();
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('success');
        if (typeof this.playSound === 'function') this.playSound('add');
        this.showToast('📸 Đã lưu ảnh minh chứng!', 'success');
      } else if (this.showModal) {
        this.editingTodoImages = [...(this.editingTodoImages || []), { id: 'temp_img_' + Date.now(), image_data: dataUrl, file_name: safeName }];
      }
    },

    async handleProofImageSelected(event) {
      const inputEl = event?.target;
      const file = inputEl?.files?.[0];
      if (!file) return;
      try {
        const rawDataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Không đọc được tệp ảnh'));
          reader.readAsDataURL(file);
        });
        const optimized = await this.compressImageToDataUrl(rawDataUrl);
        await this.saveProofDataUrl(optimized || rawDataUrl, file.name || ('proof_' + Date.now() + '.jpg'));
      } catch (err) {
        this.showToast('Không thể đọc ảnh: ' + (err?.message || err), 'error');
      } finally {
        if (inputEl) inputEl.value = '';
      }
    },

    async deleteImage(todoId, imageId) {
      this.todoImagesMap = this.todoImagesMap || {};
      this.editingTodoImages = this.editingTodoImages || [];
      if (imageId && imageId.startsWith('temp_img_')) {
        this.editingTodoImages = this.editingTodoImages.filter(img => img.id !== imageId);
        return;
      }
      const confirmed = await this.askConfirm({
        title: 'Xóa ảnh minh chứng?',
        message: 'Bạn có chắc chắn muốn xóa ảnh minh chứng này khỏi công việc không?',
        confirmText: 'Xóa ảnh',
        isDanger: true
      });
      if (!confirmed) return;
      if (this.todoImagesMap[todoId]) {
        this.todoImagesMap = { ...this.todoImagesMap, [todoId]: this.todoImagesMap[todoId].filter(img => img.id !== imageId) };
      }
      this.editingTodoImages = this.editingTodoImages.filter(img => img.id !== imageId);
      await this.persistAllData();
      this.showToast('Đã xóa ảnh minh chứng', 'info');
    },

    async chooseOrCapturePhoto(todoId, preferredSource = 'prompt') {
      this.activePhotoTodoId = todoId;
      const Cam = window.Capacitor?.Plugins?.Camera;
      if (Cam?.getPhoto) {
        try {
          const source = preferredSource === 'camera' ? 'CAMERA' : (preferredSource === 'album' ? 'PHOTOS' : 'PROMPT');
          const photo = await Cam.getPhoto({
            quality: 82, width: 1280, allowEditing: false, correctOrientation: true, resultType: 'dataUrl', source,
            promptLabelHeader: 'Ảnh minh chứng', promptLabelPhoto: 'Chọn từ Thư viện ảnh', promptLabelPicture: 'Chụp ảnh mới', promptLabelCancel: 'Hủy'
          });
          const rawUri = photo?.dataUrl || (photo?.base64String ? ('data:image/' + (photo.format || 'jpeg') + ';base64,' + photo.base64String) : photo?.webPath);
          if (rawUri) {
            const optimized = await this.compressImageToDataUrl(rawUri);
            await this.saveProofDataUrl(optimized || rawUri, 'proof_' + Date.now() + '.jpg');
            return;
          }
        } catch (err) {
          const msg = String(err?.message || err || '').toLowerCase();
          if (msg.includes('cancel') || msg.includes('user')) { this.activePhotoTodoId = null; return; }
        }
      }
      const img = document.getElementById('todo-image-input');
      const cam = document.getElementById('todo-camera-input');
      if (preferredSource === 'camera' && cam) cam.click();
      else if (img) img.click();
      else if (cam) cam.click();
    },

    triggerConfetti() {
      try {
        if (typeof window.confetti === 'function') {
          window.confetti({ particleCount: 80, spread: 60, origin: { y: 0.8 } });
        }
      } catch (e) {
        console.warn('triggerConfetti error:', e);
      }
    }
  };
}
`;
