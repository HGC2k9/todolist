// ============================================================
// UI View Module: Header, Progress Ring, Filter Bar,
// Task List (200+ 60fps Optimized Cards), Calendar & Mobile Nav
// ============================================================

import { svgIcon } from '../icons';

export function renderTaskListSection(): string {
  return /*html*/ `
<!-- ═══════ MAIN APPLICATION INTERFACE ═══════ -->
<div class="h-screen h-[100dvh] flex flex-col overflow-hidden bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 font-sans">

  <!-- ─── HEADER CỐ ĐỊNH ─── -->
  <header class="fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#0b0f19]/95 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 select-none shadow-xs"
          style="padding-top: calc(max(14px, env(safe-area-inset-top, 0px)) + 12px); padding-left: max(0.75rem, env(safe-area-inset-left, 0px)); padding-right: max(0.75rem, env(safe-area-inset-right, 0px));">
    <div class="max-w-5xl mx-auto px-2 sm:px-4 pb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 sm:gap-3 flex-shrink-0 cursor-pointer select-none group focus:outline-none"
           role="button" tabindex="0"
           @click="openAboutModal()"
           @keydown.enter="openAboutModal()"
           @keydown.space.prevent="openAboutModal()"
           aria-label="Xem thông tin phiên bản và tác giả Designed by Chung"
           title="Bấm để xem Thông tin phiên bản & Tác giả (Designed by Chung)">
        <img src="/icon-192.png" alt="Logo" class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl shadow-sm transition-transform group-hover:scale-105 active:scale-95 ring-2 ring-transparent group-hover:ring-brand-400/50" />
        <div>
          <h1 class="text-base sm:text-lg font-black tracking-tight bg-gradient-to-r from-brand-600 to-blue-500 bg-clip-text text-transparent leading-none">To-Do List</h1>
          <div class="flex items-center gap-1 mt-0.5">
            <span class="text-[9px] font-bold text-slate-400 group-hover:text-brand-600 transition">v<span x-text="appVersion"></span></span>
            <span class="text-[9px] text-slate-300 dark:text-slate-600">•</span>
            <span class="text-[9px] font-semibold text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300 transition">by Chung</span>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        <button @click="showBackupModal = true"
                aria-label="Sao lưu dữ liệu và xuất lịch"
                class="h-8 px-2 sm:px-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/70 dark:hover:bg-violet-900 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-800 transition shadow-xs active:scale-95"
                title="Sao lưu JSON & Xuất lịch (.ics)">
          ${svgIcon('download', 'w-3.5 h-3.5 flex-shrink-0')}
          <span class="hidden md:inline">Sao lưu & Lịch</span>
          <span class="hidden sm:inline md:hidden">Lịch</span>
        </button>

        <button @click="refreshDataManual($event)"
                aria-label="Làm mới dữ liệu danh sách công việc"
                class="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700" :class="{ 'spinner text-brand-600': isRefreshing }" title="Làm mới dữ liệu">
          ${svgIcon('refresh', 'w-4 h-4 flex-shrink-0')}
        </button>

        <button @click="toggleDarkMode($event)"
                aria-label="Chuyển đổi giao diện Sáng / Tối"
                class="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700" title="Đổi giao diện">
          ${svgIcon('moon', 'w-4 h-4 flex-shrink-0', 'x-show="!darkMode"')}
          ${svgIcon('sun', 'w-4 h-4 flex-shrink-0', 'x-show="darkMode"')}
        </button>

        <button @click="toggleSoundEffects()"
                :aria-label="soundEffectsEnabled ? 'Tắt âm thanh thao tác' : 'Bật âm thanh thao tác'"
                class="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-brand-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                :title="soundEffectsEnabled ? 'Âm thanh: Đang bật (Bấm để tắt)' : 'Âm thanh: Đang tắt (Bấm để bật)'">
          ${svgIcon('volume-high', 'w-4 h-4 flex-shrink-0', 'x-show="soundEffectsEnabled"')}
          ${svgIcon('volume-mute', 'w-4 h-4 flex-shrink-0 opacity-50', 'x-show="!soundEffectsEnabled"')}
        </button>
      </div>
    </div>
  </header>

  <!-- ─── BODY CUỘN ĐỘC LẬP ─── -->
  <div class="flex-1 overflow-y-auto overscroll-contain ios-scroll-body w-full relative"
       @touchstart="onBodyTouchStart($event); closeOpenedSwipe($event)"
       @touchmove="onBodyTouchMove($event)"
       @touchend="onBodyTouchEnd()"
       @click="closeOpenedSwipe($event)"
       style="padding-top: calc(max(14px, env(safe-area-inset-top, 0px)) + 60px); padding-bottom: calc(max(1.25rem, env(safe-area-inset-bottom, 0px)) + 6rem);">

  <!-- Pull-to-Refresh Lò xo 60fps -->
  <div class="relative w-full">
    <div x-show="pullRefreshY > 4 || pullRefreshing" x-cloak
         class="pointer-events-none flex items-center justify-center w-full py-1"
         :style="'position: absolute; top: -4px; left: 0; right: 0; z-index: 20; opacity: ' + Math.min(1, (pullRefreshing ? 48 : pullRefreshY) / 36) + '; transform: translate3d(0, ' + Math.max(0, Math.min(44, (pullRefreshing ? 44 : pullRefreshY) - 8)) + 'px, 0); will-change: transform, opacity;' + (!_isPullingRefresh ? ' transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease;' : '')">
      <div class="w-8 h-8 rounded-full bg-white dark:bg-slate-800 shadow-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-brand-600"
           :style="'transform: scale(' + Math.min(1.06, 0.72 + ((pullRefreshing ? 48 : pullRefreshY) / 115)) + ') rotate(' + (pullRefreshing ? 0 : (pullRefreshY * 4.5)) + 'deg);'">
        ${svgIcon('refresh', 'w-4 h-4', ':class="pullRefreshing && \'spinner\'"')}
      </div>
    </div>

  <div :class="_isPullingRefresh ? 'pull-spring-active' : 'pull-spring-snap'"
       :style="(pullRefreshY > 0 || pullRefreshing) ? ('transform: translate3d(0, ' + (pullRefreshing ? 48 : pullRefreshY) + 'px, 0);') : 'transform: translate3d(0, 0, 0);'">

  <!-- Banner thông báo việc sắp đến hạn -->
  <div x-show="imminentTodos.length > 0" x-cloak
       class="bg-gradient-to-r from-amber-500 to-orange-500 text-white py-2.5 px-4 shadow-md">
    <div class="max-w-5xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold">
      <div class="flex items-center gap-2 overflow-hidden">
        ${svgIcon('clock', 'w-5 h-5 flex-shrink-0 animate-bounce')}
        <span class="truncate">
          <strong>Việc sắp đến hạn:</strong>
          <span x-text="imminentSummary"></span>
        </span>
      </div>
      <div class="flex items-center gap-2 flex-shrink-0">
        <button type="button" @click="focusFirstImminentTodo()"
                class="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-bold transition active:scale-95 cursor-pointer">
          Xem ngay
        </button>
      </div>
    </div>
  </div>

  <!-- Main Content -->
  <main class="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-5">

    <!-- Status & Activity Ring -->
    <div class="bg-white dark:bg-slate-900/95 rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-800/90 px-4 py-3 sm:px-5 sm:py-3.5 mb-3.5 shadow-xs transition-all">
      <div class="flex items-center justify-between text-xs font-semibold gap-2.5 flex-wrap">
        <div class="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button type="button" @click="filterStatus='today'; triggerHaptic('light')"
                  class="h-8 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 cursor-pointer"
                  :class="filterStatus==='today' && 'ring-1 ring-amber-500/60 bg-amber-50/70 dark:bg-amber-950/40'"
                  title="Bấm để lọc việc cần làm hôm nay">
            <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            <strong class="text-sm font-black text-slate-900 dark:text-white" x-text="stats.todayPending"></strong>
            <span class="text-slate-600 dark:text-slate-300">cần làm hôm nay</span>
          </button>

          <span class="text-slate-300 dark:text-slate-700">•</span>

          <button type="button" x-show="stats.overdue > 0" @click="filterStatus='overdue'"
                  class="h-8 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition active:scale-95 cursor-pointer"
                  :class="filterStatus==='overdue' && 'ring-1 ring-rose-500 bg-rose-50 dark:bg-rose-950/60'">
            <span class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
            <strong class="text-sm font-black" x-text="stats.overdue"></strong>
            <span>quá hạn</span>
          </button>
          <span x-show="stats.overdue > 0" class="text-slate-300 dark:text-slate-700">•</span>

          <button type="button" @click="filterStatus='completed'"
                  class="h-8 inline-flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition active:scale-95 cursor-pointer"
                  :class="filterStatus==='completed' && 'ring-1 ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/60'">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            <strong class="text-sm font-black" x-text="stats.completed"></strong>
            <span>đã xong</span>
          </button>
        </div>

        <div class="flex items-center gap-2 ml-auto">
          <div class="h-8 inline-flex items-center justify-center gap-1 px-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/70 border border-orange-200/90 dark:border-orange-800/80 text-orange-600 dark:text-orange-400 font-bold text-xs select-none shadow-xs"
               :title="'Chuỗi ngày năng suất: ' + streak + ' ngày liên tục'">
            ${svgIcon('flame', 'w-3.5 h-3.5 text-orange-500')}
            <span class="font-black text-xs sm:text-sm" x-text="streak"></span>
            <span class="hidden sm:inline text-[11px] font-semibold text-orange-700/90 dark:text-orange-300">streak</span>
          </div>

          <div class="relative w-10 h-10 flex items-center justify-center flex-shrink-0"
               role="progressbar" :aria-valuenow="stats.todayPercent" aria-valuemin="0" aria-valuemax="100" :aria-label="'Tiến độ hôm nay: ' + stats.todayPercent + '%'"
               :title="'Hoàn thành hôm nay: ' + stats.todayPercent + '%'">
            <svg class="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="3.5" class="text-slate-200 dark:text-slate-800"></circle>
              <circle cx="20" cy="20" r="16" fill="none" stroke="url(#activityRingGrad)" stroke-width="3.5" stroke-linecap="round"
                      stroke-dasharray="100.53"
                      :stroke-dashoffset="100.53 - (100.53 * (stats.todayPercent || 0) / 100)"
                      style="transition: stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1);"></circle>
              <defs>
                <linearGradient id="activityRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#3b82f6"/>
                  <stop offset="50%" stop-color="#6366f1"/>
                  <stop offset="100%" stop-color="#10b981"/>
                </linearGradient>
              </defs>
            </svg>
            <span class="absolute text-[9px] font-black text-slate-700 dark:text-slate-200" x-text="stats.todayPercent + '%'"></span>
          </div>
        </div>
      </div>

      <div x-show="stats.total > 0 && stats.percent === 100" x-cloak
           class="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-bounce-once">
        <span>🎉</span>
        <span>Tuyệt vời! Bạn đã hoàn thành 100% tất cả công việc! Chúc bạn một ngày năng suất!</span>
      </div>
    </div>

    <!-- Search & Quick Filter Row -->
    <div class="bg-white dark:bg-slate-900/95 rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-800/90 p-3 sm:p-3.5 mb-4 space-y-2.5 shadow-xs">
      <div class="relative">
        <span class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
          ${svgIcon('search', 'w-4 h-4')}
        </span>
        <input id="search-input" name="searchQuery" x-model="searchQuery" type="text"
               @keydown.enter.prevent="quickAddFromText(searchQuery)"
               placeholder="Tìm hoặc gõ nhanh: Họp team 15h mai #work !high (Enter tạo)..."
               aria-label="Tìm kiếm hoặc nhập nhanh công việc"
               class="w-full h-10 pl-9 pr-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-400 focus:ring-2 focus:ring-brand-500/50 focus:border-brand-500 focus:bg-white dark:focus:bg-slate-800 outline-none transition text-xs sm:text-sm font-medium" />
        <div class="absolute inset-y-0 right-0 pr-2 flex items-center gap-1">
          <button type="button" x-show="searchQuery && searchQuery.trim().length > 0"
                  @click="quickAddFromText(searchQuery)"
                  class="h-6 px-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-bold inline-flex items-center gap-1 transition active:scale-95 cursor-pointer"
                  title="Tạo công việc nhanh bằng ngôn ngữ tự nhiên">
            ${svgIcon('flash', 'w-3 h-3')}
            <span>Tạo</span>
          </button>
          <button x-show="searchQuery" @click="searchQuery=''" class="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer" aria-label="Xóa nội dung tìm kiếm">
            ${svgIcon('close', 'w-3.5 h-3.5')}
          </button>
          <kbd class="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">/</kbd>
        </div>
      </div>

      <!-- Status Chips -->
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 -mx-0.5 px-0.5" role="group" aria-label="Bộ lọc trạng thái công việc">
        <template x-for="s in statusFilters" :key="s.value">
          <button @click="filterStatus = s.value; triggerHaptic('light')"
                  role="button"
                  :aria-pressed="filterStatus === s.value"
                  class="flex-shrink-0 h-8 px-3 text-xs font-bold rounded-xl border transition-all duration-150 items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  :class="(s.value === 'today' || s.value === 'all' ? 'hidden sm:inline-flex ' : 'inline-flex ') + (filterStatus === s.value
                    ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-700 hover:border-brand-400 dark:hover:border-brand-500')">
            <span x-html="s.icon" class="flex-shrink-0"></span>
            <span x-text="s.label"></span>
            <span class="ml-0.5 text-[10px] font-black px-1.5 py-0.2 rounded-full"
                  :class="filterStatus === s.value ? 'bg-white/20 text-white' : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200'"
                  x-text="getFilterCount(s.value)"></span>
          </button>
        </template>
      </div>

      <!-- View Mode & Tags -->
      <div class="hidden sm:flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 gap-2 flex-wrap"
           :class="allTags.length > 0 && '!flex'">
        <div class="hidden sm:inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold border border-slate-200/80 dark:border-slate-700 h-8">
          <button type="button" @click="setViewMode('list')"
                  class="h-7 px-2.5 rounded-lg transition inline-flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  :class="viewMode === 'list' ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'">
            ${svgIcon('list', 'w-3.5 h-3.5 flex-shrink-0')}
            <span>Danh sách</span>
          </button>
          <button type="button" @click="setViewMode('calendar')"
                  class="h-7 px-2.5 rounded-lg transition inline-flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                  :class="viewMode === 'calendar' ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-xs' : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'">
            ${svgIcon('calendar', 'w-3.5 h-3.5 flex-shrink-0')}
            <span>Lịch</span>
          </button>
        </div>

        <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 text-xs max-w-full" x-show="allTags.length > 0">
          <span class="text-slate-500 dark:text-slate-400 text-[11px] font-bold flex-shrink-0">Thẻ:</span>
          <button type="button" @click="filterTag = 'all'"
                  class="h-7 px-2.5 rounded-lg text-[11px] font-bold border transition inline-flex items-center justify-center active:scale-95 flex-shrink-0 cursor-pointer"
                  :class="filterTag === 'all' ? 'bg-brand-600 text-white border-brand-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'">
            #tất cả
          </button>
          <template x-for="tg in allTags" :key="tg">
            <button type="button" @click="filterTag = (filterTag === tg ? 'all' : tg)"
                    class="h-7 px-2.5 rounded-lg text-[11px] font-bold border transition inline-flex items-center justify-center active:scale-95 flex-shrink-0 cursor-pointer"
                    :class="filterTag === tg ? 'bg-brand-600 text-white border-brand-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'">
              #<span x-text="tg"></span>
            </button>
          </template>
        </div>
      </div>

      <!-- Secondary Filters -->
      <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 overflow-x-auto no-scrollbar text-xs">
        <select id="filter-category" name="filterCategory" x-model="filterCategory"
                aria-label="Lọc theo danh mục"
                class="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 font-semibold outline-none cursor-pointer flex-shrink-0 text-xs transition hover:border-slate-300 dark:hover:border-slate-600 focus:ring-1 focus:ring-brand-500">
          <option value="all">📁 Danh mục (Tất cả)</option>
          <template x-for="cat in categories" :key="cat">
            <option :value="cat" x-text="cat"></option>
          </template>
        </select>

        <select id="filter-priority" name="filterPriority" x-model="filterPriority"
                aria-label="Lọc theo mức độ ưu tiên"
                class="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 font-semibold outline-none cursor-pointer flex-shrink-0 text-xs transition hover:border-slate-300 dark:hover:border-slate-600 focus:ring-1 focus:ring-brand-500">
          <option value="all">⚡ Ưu tiên (Tất cả)</option>
          <option value="High">🔴 Khẩn cấp (High)</option>
          <option value="Medium">🟡 Bình thường (Medium)</option>
          <option value="Low">🟢 Thấp (Low)</option>
        </select>

        <select id="filter-sort-by" name="sortBy" x-model="sortBy"
                aria-label="Sắp xếp danh sách công việc"
                class="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 font-semibold outline-none cursor-pointer flex-shrink-0 text-xs transition hover:border-slate-300 dark:hover:border-slate-600 focus:ring-1 focus:ring-brand-500">
          <option value="due_date-asc">📅 Hạn: Gần → Xa</option>
          <option value="due_date-desc">📅 Hạn: Xa → Gần</option>
          <option value="created_at-desc">🕐 Mới tạo trước</option>
          <option value="custom">✋ Tùy chỉnh (Kéo thả)</option>
        </select>

        <button type="button" @click="openAnalytics()"
                aria-label="Báo cáo năng suất sâu"
                class="h-8 px-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:hover:bg-indigo-900 text-indigo-700 dark:text-indigo-300 font-bold flex-shrink-0 text-xs inline-flex items-center gap-1.5 transition active:scale-95"
                title="Báo cáo thống kê năng suất sâu">
          ${svgIcon('bar-chart', 'w-3.5 h-3.5')}
          <span class="hidden sm:inline">Năng suất</span>
        </button>

        <button type="button" @click="openPomodoro()"
                aria-label="Chế độ tập trung Pomodoro"
                class="hidden sm:inline-flex h-8 px-2.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/70 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 font-bold flex-shrink-0 text-xs items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                :class="pomodoroRunning && 'ring-2 ring-rose-500 animate-pulse bg-rose-100 dark:bg-rose-900'"
                title="Bật/Tắt chế độ tập trung Pomodoro">
          ${svgIcon('stopwatch', 'w-3.5 h-3.5')}
          <span x-text="pomodoroRunning ? ('Tập trung: ' + formatTimer(pomodoroTimeLeft)) : 'Pomodoro'"></span>
        </button>

        <button type="button" @click="openTrashModal()"
                aria-label="Mở thùng rác"
                class="h-8 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex-shrink-0 text-xs inline-flex items-center gap-1.5 transition active:scale-95"
                title="Xem và khôi phục các công việc đã xóa trong Thùng rác">
          ${svgIcon('trash', 'w-3.5 h-3.5')}
          <span class="hidden sm:inline">Thùng rác</span>
        </button>

        <button type="button" @click="toggleCompactMode()"
                :aria-pressed="compactMode"
                aria-label="Chuyển đổi chế độ hiển thị Gọn hoặc Chi tiết"
                class="h-8 px-2.5 rounded-xl border font-bold flex-shrink-0 text-xs inline-flex items-center gap-1 transition active:scale-95 cursor-pointer"
                :class="compactMode ? 'bg-brand-50 dark:bg-brand-950/60 border-brand-300 dark:border-brand-700 text-brand-700 dark:text-brand-300' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300'"
                title="Chuyển chế độ hiển thị Gọn / Chi tiết">
          ${svgIcon('menu', 'w-3.5 h-3.5')}
          <span x-text="compactMode ? 'Gọn' : 'Chi tiết'"></span>
        </button>

        <button x-show="stats.completed > 0" @click="confirmClearCompleted()"
                aria-label="Dọn dẹp công việc đã hoàn thành"
                class="h-8 ml-auto text-rose-500 hover:text-rose-600 font-bold inline-flex items-center justify-center gap-1 transition px-2.5 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/50 flex-shrink-0 text-xs active:scale-95"
                title="Dọn dẹp việc đã xong">
          ${svgIcon('trash', 'w-3.5 h-3.5 flex-shrink-0')}
          <span class="hidden sm:inline">Dọn dẹp đã xong</span>
        </button>
      </div>
    </div>

    <!-- Desktop Create Button -->
    <div class="hidden sm:flex items-center gap-2 mb-5">
      <button @click="openCreateModal()"
              class="flex-1 py-3 border-2 border-dashed border-slate-200 dark:border-slate-800 hover:border-brand-500 dark:hover:border-brand-400 bg-white/60 dark:bg-slate-900/60 hover:bg-brand-50/20 dark:hover:bg-brand-950/20 rounded-2xl text-slate-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition-all flex items-center justify-center gap-2 text-sm font-bold shadow-xs group active:scale-[0.99]">
        <div class="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-brand-100 dark:group-hover:bg-brand-900 transition text-brand-600">
          ${svgIcon('plus', 'w-4 h-4')}
        </div>
        <span>Thêm công việc mới</span>
        <kbd class="ml-2 text-[10px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">N</kbd>
      </button>
    </div>

    <!-- Skeleton -->
    <div x-show="todosLoading" class="space-y-3" role="status" aria-busy="true" aria-label="Đang tải danh sách công việc...">
      <template x-for="i in [1, 2, 3]" :key="i">
        <div class="bg-white dark:bg-slate-900/80 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 animate-pulse shadow-xs">
          <div class="flex items-start gap-3 sm:gap-4">
            <div class="w-7 h-7 rounded-xl bg-slate-200 dark:bg-slate-800 flex-shrink-0"></div>
            <div class="flex-1 space-y-2.5">
              <div class="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-3/4"></div>
              <div class="h-3 bg-slate-100 dark:bg-slate-800/60 rounded-md w-1/2"></div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Empty State -->
    <div x-show="!todosLoading && todos.length === 0" class="text-center py-16 px-4 bg-white dark:bg-slate-900/80 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
      <div class="w-16 h-16 mx-auto mb-4 rounded-3xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
        ${svgIcon('document-text', 'w-8 h-8')}
      </div>
      <h3 class="text-base font-bold text-slate-800 dark:text-slate-200">Không có công việc nào</h3>
      <p class="text-xs text-slate-400 mt-1 max-w-xs mx-auto">Bạn chưa có tác vụ nào hoặc không khớp với bộ lọc hiện tại.</p>
      <button @click="openCreateModal()" class="mt-4 px-4 py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-md shadow-brand-500/25 transition active:scale-95 inline-flex items-center gap-1.5">
        ${svgIcon('plus', 'w-4 h-4')}
        Tạo công việc đầu tiên
      </button>
    </div>

    <!-- Todo Cards -->
    <div id="todo-list-container" class="space-y-3" x-show="viewMode === 'list' && !todosLoading && filteredSortedTodos.length > 0">
      <template x-for="todo in filteredSortedTodos" :key="todo.id">
        <div class="swipe-card-wrap relative rounded-3xl overflow-hidden" :data-swipe-id="todo.id">
          <!-- Leading Swipe: Hoãn 15p -->
          <div x-show="(todo._swipeX || 0) > 2" x-cloak class="swipe-lead-box absolute inset-y-0 left-0 z-0 pointer-events-none">
            <div class="swipe-lead-fill h-full flex items-center justify-center overflow-hidden px-2"
                 :style="'width: ' + ((todo._swipeX || 0) > 2 ? Math.round(todo._swipeX) : 0) + 'px;'">
              <div @click.stop="postponeTodo15m(todo, $event)" @touchstart.stop role="button" tabindex="0" aria-label="Hoãn 15 phút"
                   class="swipe-lead-group pointer-events-auto flex flex-col items-center justify-center gap-1.5 cursor-pointer select-none"
                   :style="'opacity: ' + Math.min(1, Math.max(0.08, ((todo._swipeX || 0) - 8) / 52)) + '; transform: scale(' + Math.min(1, Math.max(0.45, ((todo._swipeX || 0) + 12) / 88)) + '); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease; will-change: transform, opacity;'">
                <div class="swipe-lead-pill h-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-amber-500/35 ring-1 ring-white/25 active:scale-95"
                     :style="'width: ' + ((todo._swipeX || 0) > 96 ? Math.max(40, Math.min(176, Math.round(40 + ((todo._swipeX || 0) - 96) * 0.85))) : 40) + 'px; transition: width 0.3s cubic-bezier(0.22, 1, 0.36, 1); will-change: width;'">
                  ${svgIcon('clock', 'w-5 h-5 flex-shrink-0')}
                </div>
                <span class="swipe-lead-label text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-none whitespace-nowrap drop-shadow-xs"
                      x-text="todo._swipeFullReady ? 'Thả để hoãn 15p' : 'Hoãn 15p'"></span>
              </div>
            </div>
          </div>

          <!-- Trailing Swipe: Hoàn thành / Hoàn tác -->
          <div x-show="(todo._swipeX || 0) < -2" x-cloak class="swipe-trail-box absolute inset-y-0 right-0 z-0 pointer-events-none">
            <div class="swipe-trail-fill h-full flex items-center justify-center overflow-hidden px-2"
                 :style="'width: ' + ((todo._swipeX || 0) < -2 ? Math.round(Math.abs(todo._swipeX)) : 0) + 'px;'">
              <div @click.stop="toggleTodo(todo, $event)" @touchstart.stop role="button" tabindex="0"
                   :aria-label="todo.is_completed ? 'Hoàn tác công việc' : 'Hoàn thành công việc'"
                   class="swipe-trail-group pointer-events-auto flex flex-col items-center justify-center gap-1.5 cursor-pointer select-none"
                   :style="'opacity: ' + Math.min(1, Math.max(0.08, (Math.abs(todo._swipeX || 0) - 8) / 52)) + '; transform: scale(' + Math.min(1, Math.max(0.45, (Math.abs(todo._swipeX || 0) + 12) / 88)) + '); transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease; will-change: transform, opacity;'">
                <div class="swipe-trail-pill h-10 rounded-full text-white flex items-center justify-center shadow-lg ring-1 ring-white/25 active:scale-95"
                     :class="todo.is_completed ? 'bg-sky-500 shadow-sky-500/35' : 'bg-emerald-500 shadow-emerald-500/35'"
                     :style="'width: ' + (Math.abs(todo._swipeX || 0) > 108 ? Math.max(40, Math.min(176, Math.round(40 + (Math.abs(todo._swipeX || 0) - 108) * 0.85))) : 40) + 'px; transition: width 0.3s cubic-bezier(0.22, 1, 0.36, 1); will-change: width;'">
                  ${svgIcon('check', 'w-5 h-5 flex-shrink-0', 'x-show="!todo.is_completed"')}
                  ${svgIcon('undo', 'w-5 h-5 flex-shrink-0', 'x-show="todo.is_completed"')}
                </div>
                <span class="swipe-trail-label text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-none whitespace-nowrap drop-shadow-xs"
                      x-text="todo._swipeFullReady ? (todo.is_completed ? 'Thả: Hoàn tác' : 'Thả: Hoàn thành') : (todo.is_completed ? 'Hoàn tác' : 'Hoàn thành')"></span>
              </div>
            </div>
          </div>

        <div :id="'todo-card-' + todo.id"
             class="todo-card bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800/90 shadow-xs hover:shadow-md group relative z-10"
             :style="'touch-action: pan-y; ' + (todo._swipeX ? ('transform: translate3d(' + todo._swipeX + 'px, 0, 0); transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);') : 'transform: translate3d(0, 0, 0); transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);')"
             @touchstart="startCardSwipe($event, todo)"
             @touchmove="moveCardSwipe($event, todo)"
             @touchend="endCardSwipe(todo)"
             :class="{
               'p-3 sm:p-3.5': compactMode,
               'p-4 sm:p-5': !compactMode,
               'ring-2 ring-amber-400 shadow-lg shadow-amber-400/25 bg-amber-50/50 dark:bg-amber-950/35': highlightedTodoId === todo.id,
               'opacity-65 bg-slate-50/80 dark:bg-slate-900/60': todo.is_completed,
               'bg-rose-50/45 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-900/60': !todo.is_completed && isOverdue(todo),
               'border-amber-300 dark:border-amber-700/80 ring-2 ring-amber-300/30': todo.is_pinned && !todo.is_completed && highlightedTodoId !== todo.id,
               'ring-2 ring-brand-400 border-brand-400': draggedTodo && draggedTodo.id === todo.id
             }"
             :draggable="sortBy === 'custom'"
             @dragstart="onDragStart($event, todo)"
             @dragover.prevent="onDragOver($event, todo)"
             @drop="onDrop($event, todo)"
             @dragend="onDragEnd()">
          <div class="flex items-start gap-3 sm:gap-4">
            <div x-show="sortBy === 'custom'" class="flex items-center gap-0.5 text-slate-400 flex-shrink-0 select-none mr-0.5">
              <button type="button" @click.stop="moveTodo(todo, -1)" aria-label="Chuyển lên" class="p-1 hover:text-brand-600 dark:hover:text-brand-400 rounded-lg active:scale-90 transition text-xs cursor-pointer" title="Chuyển lên trên">▲</button>
              <button type="button" @click.stop="moveTodo(todo, 1)" aria-label="Chuyển xuống" class="p-1 hover:text-brand-600 dark:hover:text-brand-400 rounded-lg active:scale-90 transition text-xs cursor-pointer" title="Chuyển xuống dưới">▼</button>
              <span class="hidden sm:inline-block cursor-grab active:cursor-grabbing px-1 text-slate-300 dark:text-slate-600 font-bold" title="Kéo thả sắp xếp vị trí">⋮⋮</span>
            </div>

            <button @click="toggleTodo(todo, $event)"
                    role="checkbox"
                    :aria-checked="Boolean(todo.is_completed)"
                    :aria-label="todo.is_completed ? ('Đánh dấu chưa hoàn thành: ' + todo.title) : (isOverdue(todo) ? ('Xác nhận đã xong việc quá hạn: ' + todo.title) : ('Đánh dấu hoàn thành: ' + todo.title))"
                    class="mt-0.5 flex-shrink-0 w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all duration-150 cursor-pointer shadow-xs active:scale-90 touch-manipulation"
                    :class="{
                      'bg-emerald-500 border-emerald-500 text-white shadow-emerald-500/20': todo.is_completed,
                      'bg-rose-50 dark:bg-rose-950/80 border-rose-500 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900 overdue-glow': !todo.is_completed && isOverdue(todo),
                      'border-amber-400 dark:border-amber-600 bg-amber-50/50 dark:bg-amber-950/30 text-amber-500': !todo.is_completed && !isOverdue(todo) && hasUncompletedSubtasks(todo),
                      'border-slate-300 dark:border-slate-600 hover:border-brand-500 hover:bg-brand-50/40 dark:hover:bg-brand-950/40 bg-white dark:bg-slate-800 text-transparent': !todo.is_completed && !isOverdue(todo) && !hasUncompletedSubtasks(todo)
                    }"
                    :title="todo.is_completed ? 'Đã hoàn thành (Bấm để mở lại)' : (hasUncompletedSubtasks(todo) ? ('Còn ' + getUncompletedSubtasksCount(todo) + ' việc con chưa xong!') : (isOverdue(todo) ? 'Quá hạn (Tự hủy) - Bấm để xác nhận xong việc' : 'Đánh dấu hoàn thành'))">
              ${svgIcon('check', 'w-4 h-4 animate-checkmark', 'x-show="todo.is_completed"')}
              ${svgIcon('close', 'w-3.5 h-3.5', 'x-show="!todo.is_completed && isOverdue(todo)"')}
              <span x-show="!todo.is_completed && !isOverdue(todo) && hasUncompletedSubtasks(todo)" class="w-2 h-2 rounded-full bg-amber-500"></span>
            </button>

            <div class="flex-1 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <div class="flex items-center gap-2 flex-wrap min-w-0">
                  <span x-show="Boolean(todo.is_pinned)" x-cloak class="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/70 px-2 py-0.5 rounded-lg border border-amber-200 dark:border-amber-800 flex-shrink-0">
                    ${svgIcon('pin', 'w-3 h-3 text-amber-500')}
                    Đã ghim
                  </span>
                  <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white break-words [overflow-wrap:anywhere] leading-snug"
                      :class="(todo.is_completed || isOverdue(todo)) && 'line-through-anim opacity-75'" x-text="todo.title"></h3>
                </div>

                <div class="flex-shrink-0 flex items-center gap-1 sm:gap-1.5">
                  <button @click="togglePin(todo, $event)"
                          :aria-label="todo.is_pinned ? ('Bỏ ghim: ' + todo.title) : ('Ghim lên đầu: ' + todo.title)"
                          class="w-8 h-8 rounded-xl inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-90 touch-manipulation cursor-pointer"
                          :class="todo.is_pinned ? 'text-amber-500' : 'text-slate-400 hover:text-amber-500'" :title="todo.is_pinned ? 'Bỏ ghim' : 'Ghim lên đầu'">
                    ${svgIcon('pin', 'w-4 h-4 flex-shrink-0')}
                  </button>
                  <button @click="duplicateTodo(todo, $event)"
                          :aria-label="'Nhân bản công việc: ' + todo.title"
                          class="w-8 h-8 rounded-xl inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-blue-500 transition active:scale-90 touch-manipulation cursor-pointer" title="Nhân bản">
                    ${svgIcon('copy', 'w-4 h-4 flex-shrink-0')}
                  </button>
                  <button @click="openEditModal(todo, $event)"
                          :aria-label="'Chỉnh sửa công việc: ' + todo.title"
                          class="w-8 h-8 rounded-xl inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-brand-600 transition active:scale-90 touch-manipulation cursor-pointer" title="Sửa">
                    ${svgIcon('edit', 'w-4 h-4 flex-shrink-0')}
                  </button>
                  <button @click="confirmDelete(todo)"
                          :aria-label="'Xóa công việc: ' + todo.title"
                          class="w-8 h-8 rounded-xl inline-flex items-center justify-center hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-500 transition active:scale-90 touch-manipulation cursor-pointer" title="Xóa">
                    ${svgIcon('trash', 'w-4 h-4 flex-shrink-0')}
                  </button>
                </div>
              </div>

              <p x-show="todo.description && !compactMode" class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 break-words [overflow-wrap:anywhere]" x-text="todo.description"></p>

              <div class="flex flex-wrap items-center gap-1.5 sm:gap-2" :class="compactMode ? 'mt-1.5' : 'mt-2.5'">
                <span class="h-6 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold"
                      :class="{
                        'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/80': todo.priority==='High',
                        'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80': todo.priority==='Medium',
                        'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/80': todo.priority==='Low'
                      }">
                  ${svgIcon('star', 'w-3.5 h-3.5 text-rose-500', 'x-show="todo.priority===\'High\'"')}
                  ${svgIcon('flash', 'w-3.5 h-3.5 text-amber-500', 'x-show="todo.priority===\'Medium\'"')}
                  ${svgIcon('circle', 'w-3.5 h-3.5 text-emerald-500', 'x-show="todo.priority===\'Low\'"')}
                  <span x-text="todo.priority"></span>
                </span>

                <span class="h-6 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80">
                  ${svgIcon('folder', 'w-3.5 h-3.5 text-blue-500 dark:text-blue-400')}
                  <span x-text="todo.category"></span>
                </span>

                <span x-show="todo.repeat_mode && todo.repeat_mode !== 'none'"
                      class="h-6 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-bold"
                      :class="todo.repeat_mode === 'daily'
                        ? 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80'
                        : 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800/80'">
                  ${svgIcon('repeat', 'w-3.5 h-3.5')}
                  <span x-text="todo.repeat_mode === 'daily' ? 'Hàng ngày' : 'Hàng tuần'"></span>
                </span>

                <span x-show="todo.due_date" class="h-6 inline-flex items-center gap-1.5 px-2.5 rounded-lg text-[11px] font-semibold"
                      :class="isOverdue(todo)
                        ? 'bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                        : isImminent(todo)
                          ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-400 animate-pulse-warning'
                          : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'">
                  ${svgIcon('warning', 'w-3.5 h-3.5 text-rose-500', 'x-show="isOverdue(todo)"')}
                  ${svgIcon('clock', 'w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-spin', 'x-show="!isOverdue(todo) && isImminent(todo)"')}
                  ${svgIcon('calendar', 'w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400', 'x-show="!isOverdue(todo) && !isImminent(todo)"')}
                  <span x-text="formatTodoDueDate(todo)"></span>
                </span>

                <span x-show="isImminent(todo)" class="h-6 inline-flex items-center gap-1 px-2 rounded-lg text-[10px] font-black tracking-wide bg-orange-600 text-white animate-pulse">
                  ${svgIcon('clock', 'w-3 h-3')}
                  <span x-text="formatRemainingDeadlineText(todo)"></span>
                </span>

                <template x-for="(tg, tgIdx) in getTags(todo)" :key="tg + '_' + tgIdx">
                  <span class="h-6 inline-flex items-center px-2 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    #<span x-text="tg"></span>
                  </span>
                </template>

                <button type="button" @click.stop="chooseOrCapturePhoto(todo.id)"
                        class="h-6 inline-flex items-center gap-1 px-2 rounded-lg text-[10px] font-bold border transition active:scale-95 cursor-pointer"
                        :class="getTodoImages(todo.id).length > 0 ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'"
                        title="Chụp ảnh hoặc chọn ảnh minh chứng kết quả hoàn thành">
                  <span>📸</span>
                  <span x-text="getTodoImages(todo.id).length > 0 ? ('Minh chứng (' + getTodoImages(todo.id).length + ')') : 'Minh chứng'"></span>
                </button>
              </div>

              <!-- Evidence Strip -->
              <div x-show="!compactMode && getTodoImages(todo.id).length > 0" class="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div class="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  <span class="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    ${svgIcon('check', 'w-3.5 h-3.5')}
                    <span>Ảnh minh chứng kết quả (<span x-text="getTodoImages(todo.id).length"></span>)</span>
                  </span>
                  <button type="button" @click.stop="chooseOrCapturePhoto(todo.id)" class="text-[10px] text-brand-600 dark:text-brand-400 hover:underline font-bold cursor-pointer">+ Thêm ảnh</button>
                </div>
                <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <template x-for="img in getTodoImages(todo.id)" :key="img.id">
                    <div class="relative group flex-shrink-0">
                      <img :src="img.image_data" @click.stop="openLightbox(img.image_data, $event)" alt="Ảnh minh chứng"
                           class="w-12 h-12 sm:w-14 sm:h-14 object-cover bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-90 transition hover:scale-105 shadow-xs" />
                      <button type="button" @click.stop="deleteImage(todo.id, img.id)"
                              aria-label="Xóa ảnh minh chứng"
                              class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xs hover:bg-rose-600 transition cursor-pointer"
                              title="Xóa ảnh minh chứng này">
                        ${svgIcon('close', 'w-2.5 h-2.5')}
                      </button>
                    </div>
                  </template>
                </div>
              </div>

              <!-- Subtasks -->
              <div x-show="getSubtasks(todo).length > 0" class="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1.5 cursor-pointer select-none"
                     @click="todo._expandedSubtasks = !todo._expandedSubtasks">
                  <span class="flex items-center gap-1.5">
                    ${svgIcon('chevron-right', 'w-3.5 h-3.5 text-brand-500 transition-transform', ':class="todo._expandedSubtasks && \'rotate-90\'"')}
                    <span>Việc con: <strong class="text-slate-700 dark:text-slate-200" x-text="getSubtasks(todo).filter(s => s.is_completed).length + '/' + getSubtasks(todo).length"></strong></span>
                  </span>
                  <span class="text-[10px] text-slate-400" x-text="todo._expandedSubtasks ? 'Thu gọn' : 'Xem chi tiết'"></span>
                </div>
                <div class="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mb-2">
                  <div class="h-full bg-brand-500 rounded-full transition-all duration-300"
                       :style="'width: ' + (getSubtasks(todo).length > 0 ? (getSubtasks(todo).filter(s => s.is_completed).length / getSubtasks(todo).length * 100) : 0) + '%'"></div>
                </div>
                <div x-show="todo._expandedSubtasks"
                     x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 -translate-y-1" x-transition:enter-end="opacity-100 translate-y-0"
                     x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100 translate-y-0" x-transition:leave-end="opacity-0 -translate-y-1"
                     class="space-y-1.5 pl-2">
                  <template x-for="(st, sIdx) in getSubtasks(todo)" :key="st.id || sIdx">
                    <label class="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none py-0.5">
                      <input type="checkbox" :id="'st_card_' + (st.id || sIdx)" :name="'st_card_' + (st.id || sIdx)" aria-label="Đánh dấu việc con" :checked="Boolean(st.is_completed)" @change="toggleSubtask(todo, st.id)"
                             class="rounded text-brand-600 focus:ring-brand-500 w-4 h-4 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 cursor-pointer touch-manipulation" />
                      <span :class="st.is_completed && 'line-through text-slate-400 dark:text-slate-500'" class="break-words [overflow-wrap:anywhere]" x-text="st.title"></span>
                    </label>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      </template>
    </div>

    <!-- Calendar View -->
    <div x-show="viewMode === 'calendar' && !todosLoading" x-cloak
         x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 translate-y-2" x-transition:enter-end="opacity-100 translate-y-0"
         class="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 mb-8 shadow-xs">
      <div class="flex items-center justify-between mb-4">
        <button type="button" @click="prevCalendarMonth()" aria-label="Tháng trước" class="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95">
          ${svgIcon('chevron-left', 'w-4 h-4')}
        </button>
        <h3 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white" x-text="calendarTitle"></h3>
        <button type="button" @click="nextCalendarMonth()" aria-label="Tháng sau" class="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95">
          ${svgIcon('chevron-right', 'w-4 h-4')}
        </button>
      </div>
      <div class="grid grid-cols-7 gap-1 text-center text-xs font-bold text-slate-400 mb-2">
        <span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span>
      </div>
      <div class="grid grid-cols-7 gap-1 sm:gap-1.5">
        <template x-for="day in calendarDays" :key="day.dateStr">
          <button type="button" @click="selectCalendarDay(day.dateStr)"
                  class="h-14 sm:h-16 p-1.5 rounded-2xl border text-left flex flex-col justify-between transition-all active:scale-95"
                  :class="{
                    'bg-brand-50/50 dark:bg-brand-950/30 border-brand-500 ring-2 ring-brand-500/30': selectedCalendarDate === day.dateStr,
                    'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-700/80': day.isCurrentMonth && selectedCalendarDate !== day.dateStr,
                    'opacity-30 border-transparent': !day.isCurrentMonth,
                    'font-black text-brand-600': day.isToday
                  }">
            <span class="text-xs" x-text="day.dayNum"></span>
            <div class="flex items-center gap-0.5 flex-wrap">
              <template x-for="i in Math.min(day.tasksCount, 3)" :key="i">
                <span class="w-1.5 h-1.5 rounded-full bg-brand-500"></span>
              </template>
              <span x-show="day.tasksCount > 3" class="text-[9px] font-bold text-slate-400">+<span x-text="day.tasksCount - 3"></span></span>
            </div>
          </button>
        </template>
      </div>
      <div class="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800" x-show="selectedCalendarDate">
        <div class="flex items-center justify-between mb-3">
          <h4 class="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-200">
            Công việc ngày <span x-text="formatSelectedCalendarDate()"></span> (<span x-text="selectedDateTodos.length"></span> việc)
          </h4>
        </div>
        <div class="space-y-2">
          <template x-for="todo in selectedDateTodos" :key="todo.id">
            <div class="p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0 flex-1">
                <button @click="toggleTodo(todo, $event)" class="w-5 h-5 flex-shrink-0 rounded-lg border flex items-center justify-center cursor-pointer"
                        :class="todo.is_completed ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 dark:border-slate-600'">
                  ${svgIcon('check', 'w-3 h-3', 'x-show="todo.is_completed"')}
                </button>
                <span class="text-xs font-bold text-slate-800 dark:text-slate-100 break-words [overflow-wrap:anywhere]" :class="todo.is_completed && 'line-through opacity-60'" x-text="todo.title"></span>
              </div>
              <span class="text-[10px] font-bold text-slate-400" x-text="formatTodoDueDate(todo).split(',')[0]"></span>
            </div>
          </template>
          <div x-show="selectedDateTodos.length === 0" class="text-xs text-slate-400 text-center py-4">
            Không có công việc nào đến hạn vào ngày này.
          </div>
        </div>
      </div>
    </div>
  </main>
  </div>
  </div>
  </div>

  <!-- Mobile FAB -->
  <div class="fixed sm:hidden z-40"
       style="bottom: calc(5.15rem + env(safe-area-inset-bottom, 0px)); right: calc(1rem + env(safe-area-inset-right, 0px));">
    <button @click="openCreateModal()"
            aria-label="Thêm công việc mới"
            class="w-14 h-14 rounded-full bg-gradient-to-tr from-brand-600 to-blue-500 text-white shadow-2xl shadow-brand-600/40 flex items-center justify-center active:scale-95 transition-transform duration-150 ring-4 ring-white dark:ring-slate-900 focus-visible:ring-4 focus-visible:ring-brand-400"
            title="Thêm việc mới">
      ${svgIcon('plus', 'w-7 h-7')}
    </button>
  </div>

  <!-- iOS Floating Bottom Tab Bar -->
  <nav class="fixed sm:hidden left-3 right-3 z-40 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl border border-slate-200/90 dark:border-slate-700/80 rounded-full shadow-xl dark:shadow-black/50 px-1.5 py-1.5 flex items-center gap-1 select-none"
       aria-label="Điều hướng chính"
       style="bottom: calc(0.65rem + env(safe-area-inset-bottom, 0px));">
    <button type="button" @click="setViewMode('list'); filterStatus='today'; triggerHaptic('light')"
            aria-label="Việc hôm nay"
            class="flex-1 flex flex-col items-center justify-center py-1 rounded-full transition-all duration-150 active:scale-95 cursor-pointer"
            :class="viewMode === 'list' && filterStatus === 'today' ? 'text-brand-600 dark:text-blue-400 bg-brand-50/90 dark:bg-blue-950/90 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'">
      ${svgIcon('sun', 'w-4 h-4')}
      <span class="text-[10px] mt-0.5">Hôm nay</span>
    </button>
    <button type="button" @click="setViewMode('list'); filterStatus='all'; triggerHaptic('light')"
            aria-label="Tất cả công việc"
            class="flex-1 flex flex-col items-center justify-center py-1 rounded-full transition-all duration-150 active:scale-95 cursor-pointer"
            :class="viewMode === 'list' && filterStatus !== 'today' ? 'text-brand-600 dark:text-blue-400 bg-brand-50/90 dark:bg-blue-950/90 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'">
      ${svgIcon('list', 'w-4 h-4')}
      <span class="text-[10px] mt-0.5">Tất cả</span>
    </button>
    <button type="button" @click="setViewMode('calendar'); triggerHaptic('light')"
            aria-label="Xem theo lịch"
            class="flex-1 flex flex-col items-center justify-center py-1 rounded-full transition-all duration-150 active:scale-95 cursor-pointer"
            :class="viewMode === 'calendar' ? 'text-brand-600 dark:text-blue-400 bg-brand-50/90 dark:bg-blue-950/90 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'">
      ${svgIcon('calendar', 'w-4 h-4')}
      <span class="text-[10px] mt-0.5">Lịch</span>
    </button>
    <button type="button" @click="openPomodoro(); triggerHaptic('light')"
            aria-label="Chế độ tập trung"
            class="flex-1 flex flex-col items-center justify-center py-1 rounded-full transition-all duration-150 active:scale-95 cursor-pointer"
            :class="showPomodoroModal || pomodoroRunning ? 'text-rose-600 dark:text-rose-400 bg-rose-50/90 dark:bg-rose-950/80 font-bold' : 'text-slate-500 dark:text-slate-400 font-medium'">
      ${svgIcon('stopwatch', 'w-4 h-4')}
      <span class="text-[10px] mt-0.5">Tập trung</span>
    </button>
  </nav>
</div>
`;
}
