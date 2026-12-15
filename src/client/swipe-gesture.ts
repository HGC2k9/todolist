// ============================================================
// Client Module: Touch Gestures & 60fps GPU Animations
// (Edge-Zone Card Swipe, Pull-to-Refresh Spring, Modal & Toast Drag)
// ============================================================

export const swipeGestureScript = /*javascript*/ `
function getSwipeGestureModule() {
  function syncSwipePillDom(wrap, side, xAbs, isSwiping, isFull, isCompleted) {
    if (!wrap || typeof wrap.querySelector !== 'function') return;
    const isLeft = side === 'left';
    const box = wrap.querySelector(isLeft ? '.swipe-lead-box' : '.swipe-trail-box');
    const fill = wrap.querySelector(isLeft ? '.swipe-lead-fill' : '.swipe-trail-fill');
    const group = wrap.querySelector(isLeft ? '.swipe-lead-group' : '.swipe-trail-group');
    const pill = wrap.querySelector(isLeft ? '.swipe-lead-pill' : '.swipe-trail-pill');
    const label = wrap.querySelector(isLeft ? '.swipe-lead-label' : '.swipe-trail-label');
    if (box) box.style.display = xAbs > 2 ? '' : 'none';
    if (fill) fill.style.width = (xAbs > 2 ? Math.round(xAbs) : 0) + 'px';
    if (group) {
      const opacity = Math.min(1, Math.max(0.08, (xAbs - 8) / 52));
      const scale = Math.min(1, Math.max(0.45, (xAbs + 12) / 88));
      group.style.opacity = String(opacity);
      group.style.transform = 'scale(' + scale + ')';
      group.style.transition = isSwiping ? 'none' : 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease';
    }
    if (pill) {
      const threshold = isLeft ? 96 : 108;
      const w = xAbs > threshold ? Math.max(40, Math.min(176, Math.round(40 + (xAbs - threshold) * 0.85))) : 40;
      pill.style.width = w + 'px';
      pill.style.transition = isSwiping ? 'width 0.08s cubic-bezier(0.22, 1, 0.36, 1)' : 'width 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
    }
    if (label) {
      label.textContent = isLeft
        ? (isFull ? 'Thả để hoãn 15p' : 'Hoãn 15p')
        : (isFull ? (isCompleted ? 'Thả: Hoàn tác' : 'Thả: Hoàn thành') : (isCompleted ? 'Hoàn tác' : 'Hoàn thành'));
    }
  }

  return {
    pullRefreshY: 0,
    pullRefreshing: false,
    _pullStartX: 0,
    _pullStartY: 0,
    _pullTouchAxis: '',
    _isPullingRefresh: false,

    // ─── CARD EDGE-ZONE SWIPE ACTIONS ───
    closeOpenedSwipe(e) {
      if (!this.swipedTodoId) return;
      if (e?.target?.closest) {
        const openedEl = e.target.closest('.swipe-card-wrap[data-swipe-id="' + this.swipedTodoId + '"]');
        if (openedEl) return;
      }
      const prev = this.todos.find(t => t.id === this.swipedTodoId);
      if (prev) {
        prev._swipeX = 0;
        prev._swipeFullReady = false;
        const wrap = typeof document !== 'undefined' && typeof document.querySelector === 'function'
          ? document.querySelector('.swipe-card-wrap[data-swipe-id="' + prev.id + '"]')
          : null;
        const card = wrap?.querySelector('.todo-card');
        if (card?.style) { card.style.transition = ''; card.style.transform = 'translate3d(0, 0, 0)'; }
        syncSwipePillDom(wrap, 'left', 0, false, false, Boolean(prev.is_completed));
        syncSwipePillDom(wrap, 'right', 0, false, false, Boolean(prev.is_completed));
      }
      this.swipedTodoId = null;
    },

    startCardSwipe(e, todo) {
      if (!e.touches || !e.touches[0]) return;
      if (this.swipedTodoId && this.swipedTodoId !== todo.id) {
        this.closeOpenedSwipe();
      }
      if (todo._swipeRaf) {
        cancelAnimationFrame(todo._swipeRaf);
        todo._swipeRaf = null;
      }

      const cardEl = e.currentTarget;
      const rect = cardEl?.getBoundingClientRect ? cardEl.getBoundingClientRect() : null;
      const width = rect?.width || cardEl?.offsetWidth || (typeof window !== 'undefined' ? window.innerWidth : 360) || 360;
      const touchX = e.touches[0].clientX;
      const touchY = e.touches[0].clientY;
      const baseSwipeX = todo._swipeX || 0;
      const edgeZone = Math.max(56, Math.min(68, Math.round(width * 0.2)));
      const relX = rect ? (touchX - rect.left) : touchX;

      let swipeEdge = null;
      if (baseSwipeX > 0) swipeEdge = 'left';
      else if (baseSwipeX < 0) swipeEdge = 'right';
      else if (relX <= edgeZone) swipeEdge = 'left';
      else if (relX >= width - edgeZone) swipeEdge = 'right';

      if (!swipeEdge) {
        todo._swipeEdge = null;
        todo._isSwiping = false;
        todo._swipeLocked = null;
        return;
      }

      todo._swipeEdge = swipeEdge;
      todo._swipeStartX = touchX;
      todo._swipeStartY = touchY;
      todo._baseSwipeX = baseSwipeX;
      todo._cardWidth = width;
      todo._cardEl = cardEl;
      todo._wrapEl = cardEl?.closest ? cardEl.closest('.swipe-card-wrap') : null;
      todo._swipeLocked = null;
      todo._isSwiping = true;
      todo._swipeFullReady = false;
      todo._swipeHapticFired = false;
    },

    moveCardSwipe(e, todo) {
      if (!todo._isSwiping || !e.touches || !e.touches[0]) return;
      const dx = e.touches[0].clientX - (todo._swipeStartX || 0);
      const dy = e.touches[0].clientY - (todo._swipeStartY || 0);

      if (!todo._swipeLocked) {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if ((todo._baseSwipeX || 0) === 0) {
            if ((todo._swipeEdge === 'left' && dx < 0) || (todo._swipeEdge === 'right' && dx > 0)) {
              todo._swipeLocked = 'v';
              todo._isSwiping = false;
              return;
            }
          }
          todo._swipeLocked = 'h';
        } else if (Math.abs(dy) > 10) {
          todo._swipeLocked = 'v';
          todo._isSwiping = false;
          return;
        } else {
          return;
        }
      }

      if (todo._swipeLocked === 'h') {
        if (e.cancelable) e.preventDefault();
        const width = todo._cardWidth || 360;
        const fullThreshold = Math.max(150, Math.round(width * 0.55));
        let rawNext = (todo._baseSwipeX || 0) + dx;
        if (todo._swipeEdge === 'left') rawNext = Math.max(0, rawNext);
        if (todo._swipeEdge === 'right') rawNext = Math.min(0, rawNext);

        const maxDrag = Math.round(width * 0.82);
        const softCap = Math.round(width * 0.68);
        const sign = rawNext >= 0 ? 1 : -1;
        const absRaw = Math.abs(rawNext);
        const elasticAbs = absRaw <= softCap ? absRaw : (softCap + (absRaw - softCap) * 0.35);
        const nextX = absRaw === 0 ? 0 : (sign * Math.min(maxDrag, Math.round(elasticAbs)));
        const reachedFull = Math.abs(nextX) >= fullThreshold;

        if (reachedFull && !todo._swipeHapticFired) {
          todo._swipeHapticFired = true;
          if (typeof this.triggerHaptic === 'function') this.triggerHaptic('medium');
        } else if (!reachedFull && todo._swipeHapticFired) {
          todo._swipeHapticFired = false;
        }

        todo._liveSwipeX = nextX;
        todo._swipeFullReady = reachedFull;
        if (todo._swipeRaf) cancelAnimationFrame(todo._swipeRaf);
        todo._swipeRaf = requestAnimationFrame(() => {
          const el = todo._cardEl;
          if (el && el.style) {
            el.style.transition = 'none';
            el.style.transform = 'translate3d(' + nextX + 'px, 0, 0)';
            syncSwipePillDom(todo._wrapEl, nextX >= 0 ? 'left' : 'right', Math.abs(nextX), true, reachedFull, Boolean(todo.is_completed));
            if (nextX >= 0) syncSwipePillDom(todo._wrapEl, 'right', 0, true, false, Boolean(todo.is_completed));
            else syncSwipePillDom(todo._wrapEl, 'left', 0, true, false, Boolean(todo.is_completed));
          } else {
            todo._swipeX = nextX;
          }
          todo._swipeRaf = null;
        });
      }
    },

    endCardSwipe(todo) {
      if (todo._swipeRaf) {
        cancelAnimationFrame(todo._swipeRaf);
        todo._swipeRaf = null;
      }
      if (!todo._isSwiping && todo._swipeLocked !== 'h') {
        todo._swipeEdge = null;
        todo._liveSwipeX = undefined;
        return;
      }
      todo._isSwiping = false;
      const width = todo._cardWidth || 360;
      const fullThreshold = Math.max(150, Math.round(width * 0.55));
      const x = typeof todo._liveSwipeX === 'number' ? todo._liveSwipeX : (todo._swipeX || 0);
      todo._liveSwipeX = undefined;
      todo._swipeFullReady = false;
      todo._swipeHapticFired = false;
      todo._swipeLocked = null;
      todo._swipeEdge = null;

      const cardEl = todo._cardEl;
      const wrapEl = todo._wrapEl;
      todo._cardEl = null;
      todo._wrapEl = null;

      let snapX = 0;
      if (x >= fullThreshold) {
        snapX = 0;
        todo._swipeX = 0;
        this.swipedTodoId = null;
        this.postponeTodo15m(todo);
      } else if (x >= 48) {
        snapX = 88;
        todo._swipeX = 88;
        this.swipedTodoId = todo.id;
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      } else if (x <= -fullThreshold) {
        snapX = 0;
        todo._swipeX = 0;
        this.swipedTodoId = null;
        this.toggleTodo(todo);
      } else if (x <= -48) {
        snapX = -96;
        todo._swipeX = -96;
        this.swipedTodoId = todo.id;
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
      } else {
        snapX = 0;
        todo._swipeX = 0;
        if (this.swipedTodoId === todo.id) this.swipedTodoId = null;
      }

      if (cardEl && cardEl.style) {
        cardEl.style.transition = '';
        cardEl.style.transform = 'translate3d(' + snapX + 'px, 0, 0)';
        syncSwipePillDom(wrapEl, 'left', snapX > 0 ? snapX : 0, false, false, Boolean(todo.is_completed));
        syncSwipePillDom(wrapEl, 'right', snapX < 0 ? Math.abs(snapX) : 0, false, false, Boolean(todo.is_completed));
      }
    },

    // ─── PULL-TO-REFRESH ĐÀN HỒI 60FPS ───
    onBodyTouchStart(e) {
      const container = e.currentTarget;
      if (this.pullRefreshing || !container || container.scrollTop > 1 || !e.touches?.[0]) {
        this._isPullingRefresh = false;
        this._pullTouchAxis = '';
        return;
      }
      this._pullStartX = e.touches[0].clientX;
      this._pullStartY = e.touches[0].clientY;
      this._pullTouchAxis = '';
      this._isPullingRefresh = true;
    },

    onBodyTouchMove(e) {
      if (!this._isPullingRefresh || !e.touches?.[0]) return;
      const container = e.currentTarget;
      if (container && container.scrollTop > 1) {
        this.pullRefreshY = 0;
        this._isPullingRefresh = false;
        this._pullTouchAxis = '';
        return;
      }
      const dx = e.touches[0].clientX - this._pullStartX;
      const dy = e.touches[0].clientY - this._pullStartY;
      if (!this._pullTouchAxis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
        if (Math.abs(dx) > Math.abs(dy) || dy < 0) {
          this._isPullingRefresh = false;
          this.pullRefreshY = 0;
          return;
        }
        this._pullTouchAxis = 'y';
      }
      if (this._pullTouchAxis === 'y' && dy > 0) {
        const damped = Math.round(dy * (88 / (dy + 130)));
        this.pullRefreshY = Math.min(88, Math.max(0, damped));
      } else if (dy <= 0) {
        this.pullRefreshY = 0;
      }
    },

    onBodyTouchEnd() {
      this._pullTouchAxis = '';
      if (!this._isPullingRefresh) return;
      this._isPullingRefresh = false;
      if (this.pullRefreshY >= 46) {
        this.pullRefreshing = true;
        this.pullRefreshY = 48;
        if (typeof this.triggerHaptic === 'function') this.triggerHaptic('light');
        this.checkAndResetRecurringTasksLocally();
        this.syncAllNativeLocalNotifications();
        setTimeout(() => {
          this.pullRefreshing = false;
          this.pullRefreshY = 0;
        }, 450);
      } else {
        this.pullRefreshY = 0;
      }
    },

    // ─── MODAL BOTTOM-SHEET & TOAST GESTURES ───
    onModalDragStart(e) {
      this.isDraggingModal = true;
      this.modalStartY = e.touches ? e.touches[0].clientY : e.clientY;
      this.modalDragY = 0;
    },

    onModalDragMove(e) {
      if (!this.isDraggingModal) return;
      const currentY = e.touches ? e.touches[0].clientY : e.clientY;
      const deltaY = currentY - this.modalStartY;
      this.modalDragY = deltaY > 0 ? deltaY : 0;
    },

    onModalDragEnd() {
      if (!this.isDraggingModal) return;
      this.isDraggingModal = false;
      if (this.modalDragY > 100) {
        this.showModal = false;
      }
      this.modalDragY = 0;
    },

    startToastSwipe(e, toast) {
      toast.touchStartX = e.touches[0].clientX;
      toast.touchStartY = e.touches[0].clientY;
      toast.offset = true;
      if (toast.timer) clearTimeout(toast.timer);
    },

    moveToastSwipe(e, toast) {
      if (!toast.touchStartX || !e.touches || !e.touches[0]) return;
      toast.offsetX = e.touches[0].clientX - toast.touchStartX;
      toast.offsetY = Math.min(10, e.touches[0].clientY - toast.touchStartY);
    },

    endToastSwipe(e, toast) {
      if (toast.offsetY < -35 || Math.abs(toast.offsetX) > 60) {
        if (navigator.vibrate) navigator.vibrate(20);
        this.removeToast(toast.id);
      } else {
        toast.offsetX = 0;
        toast.offsetY = 0;
        toast.offset = false;
        toast.timer = setTimeout(() => {
          this.removeToast(toast.id);
        }, 3000);
      }
    }
  };
}
`;
