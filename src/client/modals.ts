// ============================================================
// UI Modals Module: About, Create/Edit Sheet, Confirm Dialogs,
// Backup/Export, Trash, Focus Tools, Analytics & Lightbox
// ============================================================

import { svgIcon } from '../icons';

const FADE_TRANS = 'x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0" x-transition:enter-end="opacity-100" x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100" x-transition:leave-end="opacity-0"';
const ZOOM_TRANS = 'x-transition:enter="transition ease-out duration-200" x-transition:enter-start="opacity-0 scale-95" x-transition:enter-end="opacity-100 scale-100" x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100 scale-100" x-transition:leave-end="opacity-0 scale-95"';

function dialogShell(showExpr: string, closeExpr: string, zClass: string, ariaLabelledBy: string, panelClass: string, body: string, blurStrong = false): string {
  return /*html*/ `
<div x-show="${showExpr}" x-cloak class="fixed inset-0 ${zClass} flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="${ariaLabelledBy}">
  <div class="fixed inset-0 ${blurStrong ? 'bg-slate-950/70 backdrop-blur-md' : 'bg-slate-950/60 backdrop-blur-sm'}" @click="${closeExpr}" ${FADE_TRANS}></div>
  <div class="relative w-full ${panelClass} bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800" ${ZOOM_TRANS} @click.stop>
    ${body}
  </div>
</div>`;
}

export function renderModalsSection(): string {
  const aboutModal = dialogShell('showAboutModal', 'showAboutModal=false', 'z-[160]', 'about-modal-title', 'max-w-sm p-6 text-center', /*html*/ `
    <div class="relative inline-block mb-3">
      <img src="/icon-192.png" alt="Logo" class="w-20 h-20 rounded-2xl shadow-lg mx-auto ring-4 ring-brand-500/20" />
      <span class="absolute -bottom-1 -right-1 px-2 py-0.5 bg-brand-600 text-white text-[10px] font-black rounded-full shadow">
        v<span x-text="appVersion"></span>
      </span>
    </div>
    <h3 id="about-modal-title" class="text-xl font-black text-slate-900 dark:text-white tracking-tight">To-Do List</h3>
    <div class="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 text-left text-xs space-y-2.5 my-4">
      <div class="flex items-center justify-between">
        <span class="text-slate-500 dark:text-slate-400">Phiên bản:</span>
        <span class="font-bold text-slate-800 dark:text-slate-200">v<span x-text="appVersion"></span></span>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-slate-500 dark:text-slate-400">Tác giả:</span>
        <span class="font-bold text-slate-800 dark:text-slate-200">Chung</span>
      </div>
      <div class="pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
        <span class="block text-slate-500 dark:text-slate-400 mb-2">Âm thanh thông báo iOS:</span>
        <div class="grid grid-cols-3 gap-1.5">
          <button type="button" @click="setNotificationSound('pop_ding.wav')"
                  class="py-1.5 px-2 rounded-xl border text-[11px] font-bold transition active:scale-95 cursor-pointer"
                  :class="notificationSound === 'pop_ding.wav' ? 'bg-brand-600 text-white border-brand-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'">Pop Ding</button>
          <button type="button" @click="setNotificationSound('soft_chime.wav')"
                  class="py-1.5 px-2 rounded-xl border text-[11px] font-bold transition active:scale-95 cursor-pointer"
                  :class="notificationSound === 'soft_chime.wav' ? 'bg-brand-600 text-white border-brand-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'">Soft Chime</button>
          <button type="button" @click="setNotificationSound('crisp_click.wav')"
                  class="py-1.5 px-2 rounded-xl border text-[11px] font-bold transition active:scale-95 cursor-pointer"
                  :class="notificationSound === 'crisp_click.wav' ? 'bg-brand-600 text-white border-brand-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'">Crisp Click</button>
        </div>
      </div>
    </div>
    <div class="flex flex-col gap-2.5">
      <button @click="checkAppVersion(true)"
              class="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 font-bold rounded-2xl transition text-xs flex items-center justify-center gap-1.5 cursor-pointer">
        ${svgIcon('refresh', 'w-4 h-4 text-brand-500')}
        Kiểm tra phiên bản
      </button>
      <button @click="showAboutModal = false" aria-label="Đóng thông tin phiên bản"
              class="w-full py-2 px-4 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold rounded-2xl text-xs hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition cursor-pointer">
        Đóng
      </button>
    </div>
  `, true);

  const deleteModal = dialogShell('showDeleteModal', 'showDeleteModal=false', 'z-[200]', 'delete-modal-title', 'max-w-sm p-6 text-center', /*html*/ `
    <div class="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 mx-auto flex items-center justify-center mb-3">
      ${svgIcon('trash', 'w-6 h-6')}
    </div>
    <h3 id="delete-modal-title" class="text-base font-bold mb-1.5">Xác nhận xoá công việc?</h3>
    <p class="text-xs text-slate-500 dark:text-slate-400 mb-5">
      Công việc "<strong x-text="todoToDelete?.title" class="text-slate-800 dark:text-slate-200 break-words [overflow-wrap:anywhere]"></strong>" sẽ được chuyển vào Thùng rác. Bạn có thể bấm [Hoàn tác] ngay hoặc khôi phục lại bất kỳ lúc nào.
    </p>
    <div class="flex gap-2.5">
      <button @click="showDeleteModal=false" class="flex-1 h-10 px-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 inline-flex items-center justify-center">Huỷ</button>
      <button @click="deleteTodo()" :disabled="todoSaving" class="flex-1 h-10 px-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-md shadow-rose-600/25 transition active:scale-95 inline-flex items-center justify-center">Xoá vào thùng rác</button>
    </div>
  `);

  const clearModal = dialogShell('showClearCompletedModal', 'showClearCompletedModal=false', 'z-[200]', 'clear-modal-title', 'max-w-sm p-6 text-center', /*html*/ `
    <div class="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 mx-auto flex items-center justify-center mb-3">
      ${svgIcon('trash', 'w-6 h-6')}
    </div>
    <h3 id="clear-modal-title" class="text-base font-bold mb-1.5">Dọn dẹp công việc đã xong?</h3>
    <p class="text-xs text-slate-500 dark:text-slate-400 mb-5">
      Tất cả <strong x-text="stats.completed" class="text-rose-500"></strong> việc đã hoàn tất sẽ bị dọn dẹp khỏi danh sách.
    </p>
    <div class="flex gap-2.5">
      <button @click="showClearCompletedModal=false" class="flex-1 h-10 px-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition active:scale-95 inline-flex items-center justify-center">Huỷ</button>
      <button @click="clearCompleted()" :disabled="todoSaving" class="flex-1 h-10 px-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs shadow-md shadow-rose-600/25 transition active:scale-95 inline-flex items-center justify-center">Dọn dẹp ngay</button>
    </div>
  `);

  const confirmModal = dialogShell('confirmDialog.show', 'closeConfirm(false)', 'z-[200]', 'confirm-dialog-title', 'max-w-sm p-6 text-center animate-bounce-once', /*html*/ `
    <div class="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3 text-2xl shadow-xs"
         :class="confirmDialog.isDanger ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-500' : 'bg-brand-50 dark:bg-brand-950/60 text-brand-500'">
      <span x-text="confirmDialog.icon || '⚠️'"></span>
    </div>
    <h3 id="confirm-dialog-title" class="text-base font-bold text-slate-900 dark:text-white mb-1.5" x-text="confirmDialog.title"></h3>
    <p class="text-xs text-slate-500 dark:text-slate-400 mb-5 leading-relaxed" x-text="confirmDialog.message"></p>
    <div class="flex gap-2.5">
      <button type="button" @click="closeConfirm(false)"
              class="flex-1 h-10 px-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 inline-flex items-center justify-center cursor-pointer"
              x-text="confirmDialog.cancelText || 'Hủy'"></button>
      <button type="button" @click="closeConfirm(true)"
              class="flex-1 h-10 px-3 text-white font-bold rounded-xl text-xs shadow-md transition active:scale-95 inline-flex items-center justify-center cursor-pointer"
              :class="confirmDialog.isDanger ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30' : 'bg-brand-600 hover:bg-brand-700 shadow-brand-600/30'"
              x-text="confirmDialog.confirmText || 'Đồng ý'"></button>
    </div>
  `);

  const backupModal = dialogShell('showBackupModal', 'showBackupModal=false', 'z-[120]', 'backup-modal-title', 'max-w-md p-6 text-left', /*html*/ `
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-2.5">
        <div class="w-10 h-10 rounded-2xl bg-violet-100 dark:bg-violet-950/80 text-violet-600 dark:text-violet-400 flex items-center justify-center text-lg font-black">📅</div>
        <div>
          <h3 id="backup-modal-title" class="text-base font-bold text-slate-900 dark:text-white">Sao lưu & Đồng bộ Lịch</h3>
          <p class="text-xs text-slate-400">Xuất file iCal và sao lưu dữ liệu To-Do List</p>
        </div>
      </div>
      <button @click="showBackupModal=false" class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl">✕</button>
    </div>
    <div class="space-y-3 pt-2">
      <button type="button" @click="exportIcalLocally()" class="w-full p-3.5 rounded-2xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/50 dark:bg-violet-950/30 hover:bg-violet-100/50 dark:hover:bg-violet-900/40 transition flex items-center gap-3 text-xs sm:text-sm font-bold text-violet-900 dark:text-violet-200 group text-left cursor-pointer active:scale-95">
        <span class="text-2xl">📅</span>
        <div class="flex-1">
          <div class="flex items-center justify-between"><span>Xuất file iCalendar (.ics)</span><span class="text-[10px] bg-violet-200 dark:bg-violet-800 text-violet-800 dark:text-violet-200 px-2 py-0.5 rounded-full font-bold">Chuẩn RFC 5545</span></div>
          <p class="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">Đồng bộ sang Apple Calendar, Google Calendar, Outlook</p>
        </div>
      </button>
      <button type="button" @click="exportJsonLocally()" class="w-full p-3.5 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-100/50 dark:hover:bg-blue-900/40 transition flex items-center gap-3 text-xs sm:text-sm font-bold text-blue-900 dark:text-blue-200 group text-left cursor-pointer active:scale-95">
        <span class="text-2xl">💾</span>
        <div class="flex-1">
          <div class="flex items-center justify-between"><span>Sao lưu dữ liệu JSON</span><span class="text-[10px] bg-blue-200 dark:bg-blue-800 text-blue-800 dark:text-blue-200 px-2 py-0.5 rounded-full font-bold">iOS Share Sheet</span></div>
          <p class="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">Lưu file JSON trực tiếp vào Tệp (Files), AirDrop hoặc Ghi chú trên iPhone</p>
        </div>
      </button>
      <button type="button" @click="copyBackupToClipboard()" class="w-full p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/50 dark:hover:bg-emerald-900/40 transition flex items-center gap-3 text-xs sm:text-sm font-bold text-emerald-900 dark:text-emerald-200 group text-left cursor-pointer active:scale-95">
        <span class="text-2xl">📋</span>
        <div class="flex-1">
          <div class="flex items-center justify-between"><span>Sao chép JSON vào Clipboard</span><span class="text-[10px] bg-emerald-200 dark:bg-emerald-800 text-emerald-800 dark:text-emerald-200 px-2 py-0.5 rounded-full font-bold">1-Click</span></div>
          <p class="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">Dán nhanh nội dung sao lưu vào bất kỳ ứng dụng nào</p>
        </div>
      </button>
      <label class="w-full p-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100/50 dark:hover:bg-slate-800/80 transition flex items-center gap-3 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
        <span class="text-2xl">📥</span>
        <div class="flex-1">
          <span>Khôi phục từ file JSON</span>
          <p class="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">Chọn file sao lưu từ iPhone để phục hồi danh sách công việc</p>
        </div>
        <input id="import-json-input" name="importJsonInput" aria-label="Chọn tệp JSON sao lưu" type="file" accept=".json" class="hidden" @change="handleImportJsonFile($event)" />
      </label>
    </div>
  `);

  const trashModal = dialogShell('showTrashModal', 'showTrashModal=false', 'z-[130]', 'trash-modal-title', 'max-w-lg p-5 sm:p-6 text-left max-h-[85vh] flex flex-col', /*html*/ `
    <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-500 flex items-center justify-center font-bold">🗑️</div>
        <div>
          <h3 id="trash-modal-title" class="text-base sm:text-lg font-black text-slate-900 dark:text-white">Thùng rác (<span x-text="trashTodos.length"></span>)</h3>
          <p class="text-[11px] text-slate-400">Tự động xóa vĩnh viễn các mục sau 30 ngày</p>
        </div>
      </div>
      <button @click="showTrashModal=false" class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition">✕</button>
    </div>
    <div x-show="trashTodos.length > 0" class="flex items-center justify-between gap-2 py-3 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
      <button type="button" @click="restoreAllTrash()" class="h-8 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-bold text-xs inline-flex items-center gap-1.5 transition active:scale-95">
        ${svgIcon('undo', 'w-3.5 h-3.5')}<span>Khôi phục tất cả</span>
      </button>
      <button type="button" @click="emptyTrash()" class="h-8 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 font-bold text-xs inline-flex items-center gap-1.5 transition active:scale-95">
        ${svgIcon('trash', 'w-3.5 h-3.5')}<span>Dọn sạch thùng rác</span>
      </button>
    </div>
    <div class="flex-1 overflow-y-auto space-y-2 py-3 pr-1">
      <div x-show="trashTodos.length === 0" class="text-center py-10 text-slate-400">
        <span class="text-3xl block mb-2">🎉</span>
        <p class="text-xs font-bold">Thùng rác hiện đang trống sạch sẽ!</p>
      </div>
      <template x-for="todo in trashTodos" :key="todo.id">
        <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-3">
          <div class="min-w-0 flex-1">
            <h4 class="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate" x-text="todo.title"></h4>
            <div class="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
              <span x-text="todo.category"></span><span>•</span><span>Đã xóa: <span x-text="formatDateShort(todo.deleted_at)"></span></span>
            </div>
          </div>
          <div class="flex items-center gap-1.5 flex-shrink-0">
            <button type="button" @click="restoreTodo(todo)" class="h-7 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1 active:scale-95 transition" title="Khôi phục việc này">
              ${svgIcon('undo', 'w-3 h-3')}<span>Khôi phục</span>
            </button>
            <button type="button" @click="deletePermanently(todo)" aria-label="Xóa vĩnh viễn" class="h-7 w-7 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 inline-flex items-center justify-center transition active:scale-95" title="Xóa vĩnh viễn">
              ${svgIcon('trash', 'w-3.5 h-3.5')}
            </button>
          </div>
        </div>
      </template>
    </div>
    <div class="pt-2 text-center border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 flex-shrink-0">
      Bấm "Khôi phục" để đưa công việc trở lại màn hình chính bất cứ lúc nào.
    </div>
  `);

  const focusToolsModal = dialogShell('showPomodoroModal', 'showPomodoroModal=false', 'z-[130]', 'focus-tools-modal-title', 'max-w-md p-6 text-center max-h-[90vh] flex flex-col', /*html*/ `
    <div class="flex items-center justify-between mb-4 flex-shrink-0">
      <div id="focus-tools-modal-title" class="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl text-xs font-bold">
        <button type="button" @click="focusToolTab='pomodoro'" class="px-2.5 sm:px-3 py-1.5 rounded-xl transition cursor-pointer inline-flex items-center gap-1.5" :class="focusToolTab === 'pomodoro' ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-xs' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'">
          ${svgIcon('flame', 'w-3.5 h-3.5')}<span>Pomodoro</span>
        </button>
        <button type="button" @click="focusToolTab='stopwatch'" class="px-2.5 sm:px-3 py-1.5 rounded-xl transition cursor-pointer inline-flex items-center gap-1.5" :class="focusToolTab === 'stopwatch' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'">
          ${svgIcon('stopwatch', 'w-3.5 h-3.5')}<span>Bấm giờ</span>
        </button>
        <button type="button" @click="focusToolTab='timer'" class="px-2.5 sm:px-3 py-1.5 rounded-xl transition cursor-pointer inline-flex items-center gap-1.5" :class="focusToolTab === 'timer' ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs' : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'">
          ${svgIcon('hourglass', 'w-3.5 h-3.5')}<span>Hẹn giờ</span>
        </button>
      </div>
      <button @click="showPomodoroModal=false" aria-label="Đóng công cụ tập trung" class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
        ${svgIcon('close', 'w-4 h-4')}
      </button>
    </div>

    <div class="flex-1 overflow-y-auto no-scrollbar">
      <div x-show="focusToolTab==='pomodoro'">
        <div class="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl mb-5 text-xs font-bold">
          <button type="button" @click="setPomodoroMode('focus')" class="py-2 rounded-xl transition cursor-pointer" :class="pomodoroMode === 'focus' ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm' : 'text-slate-500 hover:text-slate-900'">Tập trung (25p)</button>
          <button type="button" @click="setPomodoroMode('shortBreak')" class="py-2 rounded-xl transition cursor-pointer" :class="pomodoroMode === 'shortBreak' ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-900'">Nghỉ ngắn (5p)</button>
          <button type="button" @click="setPomodoroMode('longBreak')" class="py-2 rounded-xl transition cursor-pointer" :class="pomodoroMode === 'longBreak' ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-slate-500 hover:text-slate-900'">Nghỉ dài (15p)</button>
        </div>
        <div class="my-5">
          <div class="text-6xl sm:text-7xl font-black font-mono tracking-tighter text-slate-900 dark:text-white select-none" x-text="formatTimer(pomodoroTimeLeft)"></div>
          <div class="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest" x-text="pomodoroRunning ? 'Đang đếm ngược...' : 'Tạm dừng'"></div>
        </div>
        <div class="flex items-center justify-center gap-3 mb-5">
          <button type="button" @click="pomodoroRunning ? pausePomodoro() : startPomodoro()" class="h-11 px-5 rounded-2xl font-bold text-sm text-white shadow-lg transition active:scale-95 inline-flex items-center gap-2 cursor-pointer" :class="pomodoroRunning ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30'">
            ${svgIcon('pause', 'w-4 h-4', 'x-show="pomodoroRunning"')}
            ${svgIcon('play', 'w-4 h-4', 'x-show="!pomodoroRunning"')}
            <span x-text="pomodoroRunning ? 'Tạm dừng' : 'Bắt đầu'"></span>
          </button>
          <button type="button" @click="resetPomodoro()" aria-label="Đặt lại đồng hồ" class="h-11 w-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold inline-flex items-center justify-center transition active:scale-95 cursor-pointer" title="Đặt lại đồng hồ">
            ${svgIcon('reload', 'w-5 h-5')}
          </button>
        </div>
      </div>

      <div x-show="focusToolTab==='stopwatch'">
        <div class="my-5">
          <div class="text-5xl sm:text-6xl font-black font-mono tracking-tighter text-slate-900 dark:text-white select-none" x-text="formatStopwatch(stopwatchTime)"></div>
          <div class="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest" x-text="stopwatchRunning ? 'Đang tính giờ...' : (stopwatchTime > 0 ? 'Tạm dừng' : 'Sẵn sàng')"></div>
        </div>
        <div class="flex items-center justify-center gap-2.5 mb-4">
          <button type="button" @click="stopwatchRunning ? pauseStopwatch() : startStopwatch()" class="h-11 px-5 rounded-2xl font-bold text-sm text-white shadow-lg transition active:scale-95 inline-flex items-center gap-2 cursor-pointer" :class="stopwatchRunning ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/30'">
            ${svgIcon('pause', 'w-4 h-4', 'x-show="stopwatchRunning"')}
            ${svgIcon('play', 'w-4 h-4', 'x-show="!stopwatchRunning"')}
            <span x-text="stopwatchRunning ? 'Tạm dừng' : 'Bắt đầu'"></span>
          </button>
          <button type="button" @click="lapStopwatch()" :disabled="!stopwatchRunning" class="h-11 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-40 cursor-pointer">
            ${svgIcon('flag', 'w-4 h-4')}<span>Vòng</span>
          </button>
          <button type="button" @click="resetStopwatch()" aria-label="Đặt lại bấm giờ" class="h-11 w-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold inline-flex items-center justify-center transition active:scale-95 cursor-pointer" title="Đặt lại">
            ${svgIcon('reload', 'w-5 h-5')}
          </button>
        </div>
        <div x-show="stopwatchLaps.length > 0" class="max-h-36 overflow-y-auto mb-4 border border-slate-100 dark:border-slate-800 rounded-2xl p-2 bg-slate-50/50 dark:bg-slate-800/30 text-xs">
          <template x-for="lap in stopwatchLaps" :key="lap.lapNumber">
            <div class="flex items-center justify-between py-1 px-2 border-b border-slate-100 dark:border-slate-800/60 last:border-b-0 font-mono">
              <span class="font-bold text-slate-500" x-text="'Vòng ' + lap.lapNumber"></span>
              <span class="text-slate-400" x-text="'+' + formatStopwatch(lap.splitTime)"></span>
              <span class="font-bold text-slate-800 dark:text-slate-200" x-text="formatStopwatch(lap.totalTime)"></span>
            </div>
          </template>
        </div>
      </div>

      <div x-show="focusToolTab==='timer'">
        <div class="flex flex-wrap items-center justify-center gap-1.5 mb-2">
          <button type="button" @click="addCountdownSeconds(300)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition active:scale-95 cursor-pointer">+5p</button>
          <button type="button" @click="addCountdownSeconds(600)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition active:scale-95 cursor-pointer">+10p</button>
          <button type="button" @click="addCountdownSeconds(900)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition active:scale-95 cursor-pointer">+15p</button>
          <button type="button" @click="addCountdownSeconds(1800)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition active:scale-95 cursor-pointer">+30p</button>
          <button type="button" @click="addCountdownSeconds(3600)" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-amber-950/60 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition active:scale-95 cursor-pointer">+60p</button>
        </div>
        <p class="text-[10px] font-medium text-slate-400 mb-3">Bấm nhiều lần các mốc trên để cộng dồn thời gian</p>
        <div class="my-3">
          <div class="text-6xl sm:text-7xl font-black font-mono tracking-tighter text-slate-900 dark:text-white select-none" x-text="formatCountdown(countdownTimeLeft)"></div>
          <div class="text-xs font-bold text-slate-400 mt-2 uppercase tracking-widest" x-text="countdownRunning ? 'Đang đếm ngược...' : (countdownTimeLeft <= 0 ? 'Chạm mốc bên trên để thêm giờ' : 'Sẵn sàng / Tạm dừng')"></div>
        </div>
        <div class="flex items-center justify-center gap-3 mb-5">
          <button type="button" @click="countdownRunning ? pauseCountdown() : startCountdown()" :disabled="!countdownRunning && countdownTimeLeft <= 0" class="h-11 px-5 rounded-2xl font-bold text-sm text-white shadow-lg transition active:scale-95 disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer" :class="countdownRunning ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30' : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'">
            ${svgIcon('pause', 'w-4 h-4', 'x-show="countdownRunning"')}
            ${svgIcon('play', 'w-4 h-4', 'x-show="!countdownRunning"')}
            <span x-text="countdownRunning ? 'Tạm dừng' : 'Bắt đầu'"></span>
          </button>
          <button type="button" @click="resetCountdown()" aria-label="Đặt lại hẹn giờ" class="h-11 w-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold inline-flex items-center justify-center transition active:scale-95 cursor-pointer" title="Đặt lại (bấm 2 lần về 00:00)">
            ${svgIcon('reload', 'w-5 h-5')}
          </button>
        </div>
      </div>

      <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-left mt-2">
        <div class="flex items-center justify-between mb-2.5">
          <span class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"><span>🎧</span><span>Âm thanh nền (Web Audio API - 0KB)</span></span>
          <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand-100 dark:bg-brand-950 text-brand-700 dark:text-brand-300">Tổng hợp trực tiếp</span>
        </div>
        <div class="grid grid-cols-3 gap-1.5 mb-3 text-xs font-bold">
          <button type="button" @click="playAmbientSound('none')" class="py-2 px-1 rounded-xl text-center border transition cursor-pointer" :class="ambientSound === 'none' ? 'bg-white dark:bg-slate-900 border-brand-500 text-brand-600 shadow-xs' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'">🔇 Tắt tiếng</button>
          <button type="button" @click="playAmbientSound('rain')" class="py-2 px-1 rounded-xl text-center border transition cursor-pointer" :class="ambientSound === 'rain' ? 'bg-sky-50 dark:bg-sky-950/80 border-sky-500 text-sky-700 dark:text-sky-300 shadow-xs' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'">🌧️ Mưa rào</button>
          <button type="button" @click="playAmbientSound('white')" class="py-2 px-1 rounded-xl text-center border transition cursor-pointer" :class="ambientSound === 'white' ? 'bg-indigo-50 dark:bg-indigo-950/80 border-indigo-500 text-indigo-700 dark:text-indigo-300 shadow-xs' : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900'">💨 Ồn trắng</button>
        </div>
        <div x-show="ambientSound !== 'none'" class="flex items-center gap-3 pt-1">
          <span class="text-[11px] font-bold text-slate-400">Âm lượng:</span>
          <input id="ambient-volume-slider" name="ambientVolume" aria-label="Âm lượng âm thanh nền" type="range" min="0" max="100" step="5" x-model.number="ambientVolume" @input="setAmbientVolume($event.target.value)" class="flex-1 accent-brand-600 cursor-pointer h-1.5 rounded-lg bg-slate-200 dark:bg-slate-700" />
          <span class="text-[11px] font-mono text-slate-400 w-10 text-right" x-text="ambientVolume + '%'"></span>
        </div>
      </div>
    </div>
  `, true);

  const analyticsModal = dialogShell('showAnalyticsModal', 'showAnalyticsModal=false', 'z-[130]', 'analytics-modal-title', 'max-w-lg p-5 sm:p-6 text-left max-h-[85vh] flex flex-col', /*html*/ `
    <div class="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 flex-shrink-0">
      <div class="flex items-center gap-2">
        <div class="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-500 flex items-center justify-center font-bold">📊</div>
        <div>
          <h3 id="analytics-modal-title" class="text-base sm:text-lg font-black text-slate-900 dark:text-white">Báo cáo Năng suất Sâu</h3>
          <p class="text-[11px] text-slate-400">Đo lường tiến độ, chu kỳ & phân bố thời gian</p>
        </div>
      </div>
      <button @click="showAnalyticsModal=false" class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition">✕</button>
    </div>
    <div class="flex-1 overflow-y-auto space-y-4 py-4 pr-1">
      <div x-show="analyticsData" class="space-y-4">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-center">
            <span class="text-[11px] font-bold text-slate-400 block mb-0.5">Tỷ lệ xong</span>
            <span class="text-xl font-black text-emerald-600 dark:text-emerald-400" x-text="(analyticsData?.completion_rate || 0) + '%'"></span>
          </div>
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-center">
            <span class="text-[11px] font-bold text-slate-400 block mb-0.5">Đúng hạn</span>
            <span class="text-xl font-black text-blue-600 dark:text-blue-400" x-text="analyticsData?.on_time || 0"></span>
          </div>
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-center">
            <span class="text-[11px] font-bold text-slate-400 block mb-0.5">Thời gian thực</span>
            <span class="text-xl font-black text-amber-600 dark:text-amber-400" x-text="(analyticsData?.total_actual_minutes || 0) + 'm'"></span>
          </div>
          <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 text-center">
            <span class="text-[11px] font-bold text-slate-400 block mb-0.5">Còn chờ</span>
            <span class="text-xl font-black text-rose-600 dark:text-rose-400" x-text="analyticsData?.pending || 0"></span>
          </div>
        </div>
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
          <div class="flex items-center justify-between mb-3">
            <h4 class="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Việc hoàn thành trong tuần (T2 - CN)</h4>
            <span class="text-[11px] font-bold text-brand-600 dark:text-brand-400">Tuần hiện tại</span>
          </div>
          <div class="flex items-end justify-between gap-2 h-28 pt-4 pb-2 px-1">
            <template x-for="item in (analyticsData?.week_stats || [])" :key="item.day">
              <div class="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span class="text-[10px] font-bold text-slate-500" x-text="item.count"></span>
                <div class="w-full max-w-[28px] bg-brand-500 rounded-t-lg transition-all duration-500" :style="'height: ' + Math.max(8, Math.min(80, item.count * 15)) + 'px; opacity: ' + (item.count > 0 ? '1' : '0.2')"></div>
                <span class="text-[11px] font-bold text-slate-400" x-text="item.day"></span>
              </div>
            </template>
          </div>
        </div>
        <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
          <h4 class="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">Phân bố theo danh mục</h4>
          <div class="space-y-2">
            <template x-for="c in (analyticsData?.category_distribution || [])" :key="c.category">
              <div>
                <div class="flex items-center justify-between text-xs font-bold mb-1">
                  <span class="text-slate-700 dark:text-slate-300" x-text="c.category"></span>
                  <span class="text-slate-400" x-text="c.count + ' việc'"></span>
                </div>
                <div class="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <div class="h-full bg-gradient-to-r from-brand-500 to-indigo-500 rounded-full transition-all duration-500" :style="'width: ' + ((c.count / (analyticsData?.total || 1)) * 100) + '%'"></div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  `);

  const createEditSheet = /*html*/ `
<!-- ═══════ CREATE / EDIT MODAL ═══════ -->
<div x-show="showModal" x-cloak class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
     role="dialog" aria-modal="true" aria-labelledby="todo-modal-title">
  <div class="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" @click="showModal=false; modalDragY=0; playSound('sheet')" ${FADE_TRANS}></div>
  <div class="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-800 h-[88vh] sm:h-auto sm:max-h-[85vh] flex flex-col overflow-hidden ios-safe-bottom"
       :style="modalDragY > 0 ? ('transform: translateY(' + modalDragY + 'px); transition: ' + (isDraggingModal ? 'none' : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)')) : ''"
       x-transition:enter="transition ease-out duration-250" x-transition:enter-start="opacity-0 translate-y-6 sm:translate-y-0 sm:scale-95" x-transition:enter-end="opacity-100 translate-y-0 sm:scale-100"
       x-transition:leave="transition ease-in duration-150" x-transition:leave-start="opacity-100 translate-y-0 sm:scale-100" x-transition:leave-end="opacity-0 translate-y-6 sm:translate-y-0 sm:scale-95"
       @click.stop>
    <div class="shrink-0 px-5 sm:px-7 pt-3 pb-3 border-b border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 select-none cursor-grab active:cursor-grabbing touch-none"
         @touchstart="onModalDragStart($event)" @touchmove="onModalDragMove($event)" @touchend="onModalDragEnd($event)" @mousedown="onModalDragStart($event)">
      <div class="w-16 h-1.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700 dark:hover:bg-slate-600 rounded-full mx-auto mb-2.5 transition"></div>
      <div class="flex items-center justify-between pointer-events-auto">
        <h2 id="todo-modal-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white" x-text="editingTodo ? 'Chỉnh sửa công việc' : 'Tạo công việc mới'"></h2>
        <button @click="showModal=false; modalDragY=0; playSound('sheet')" type="button" aria-label="Đóng cửa sổ" class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition active:scale-95 cursor-pointer">
          ${svgIcon('close', 'w-5 h-5')}
        </button>
      </div>
    </div>

    <form id="todo-create-form" @submit.prevent="saveTodo()" class="flex-1 overflow-y-auto px-5 sm:px-7 py-4 space-y-4 overscroll-contain">
      <div>
        <label for="todo-title-input" class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
          1. Tiêu đề công việc <span class="text-rose-500">*</span>
        </label>
        <input id="todo-title-input" name="title" aria-label="Tiêu đề công việc" x-model="todoForm.title" type="text" required placeholder="Ví dụ: Làm bài tập, Họp đối tác, Tập gym..."
               class="w-full px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-slate-800 outline-none transition text-sm font-semibold text-slate-900 dark:text-white" />
      </div>

      <div>
        <label for="todo-desc-input" class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">2. Ghi chú chi tiết</label>
        <textarea id="todo-desc-input" name="description" aria-label="Ghi chú chi tiết công việc" x-model="todoForm.description" rows="2" placeholder="Ghi chú thêm nội dung hoặc link tài liệu..."
                  class="w-full px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 focus:ring-2 focus:ring-brand-500 focus:bg-white dark:focus:bg-slate-800 outline-none transition text-sm resize-none text-slate-800 dark:text-slate-200"></textarea>
      </div>

      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">3. Việc con (Checklist)</label>
        <div class="space-y-1.5 mb-2 max-h-48 overflow-y-auto no-scrollbar" x-show="todoForm.subtasks && todoForm.subtasks.length > 0">
          <template x-for="(st, idx) in todoForm.subtasks" :key="st.id || idx">
            <div class="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <input type="checkbox" :id="'st_chk_form_' + idx" name="form_subtask_completed" aria-label="Đánh dấu việc con đã xong" :checked="Boolean(st.is_completed)" @change="st.is_completed = st.is_completed ? 0 : 1" class="rounded text-brand-600 focus:ring-brand-500 w-4 h-4 cursor-pointer touch-manipulation" />
              <input type="text" :id="'st_title_form_' + idx" name="form_subtask_title" aria-label="Tiêu đề việc con" x-model="st.title" placeholder="Tên việc con..." class="flex-1 bg-transparent text-xs font-semibold outline-none text-slate-800 dark:text-slate-200 break-words" />
              <button type="button" @click="removeSubtask(idx)" aria-label="Xóa việc con này" class="p-1 text-slate-400 hover:text-rose-500 rounded-lg cursor-pointer">${svgIcon('close', 'w-3.5 h-3.5')}</button>
            </div>
          </template>
        </div>
        <div class="flex gap-2">
          <input type="text" id="new-subtask-input" name="newSubtaskInput" aria-label="Thêm việc con mới" x-model="newSubtaskInput" @keydown.enter.prevent="addSubtask()" placeholder="+ Thêm việc con (nhấn Enter)..."
                 class="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:ring-1 focus:ring-brand-500" />
          <button type="button" @click="addSubtask()" aria-label="Nút thêm việc con" class="h-10 px-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl text-xs active:scale-95 transition inline-flex items-center justify-center cursor-pointer">+ Thêm</button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <div class="flex items-center justify-between mb-1">
            <label for="todo-category-select" class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">4. Danh mục</label>
            <button type="button" @click="customCategoryMode = !customCategoryMode" class="text-[11px] text-brand-600 dark:text-brand-400 font-bold hover:underline cursor-pointer">
              <span x-text="customCategoryMode ? 'Chọn sẵn' : '+ Tạo mới'"></span>
            </button>
          </div>
          <div x-show="!customCategoryMode">
            <select id="todo-category-select" name="category" x-model="todoForm.category" aria-label="Chọn danh mục có sẵn" class="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold outline-none cursor-pointer">
              <template x-for="cat in categories" :key="cat"><option :value="cat" x-text="cat"></option></template>
            </select>
          </div>
          <div x-show="customCategoryMode">
            <input id="todo-custom-category-input" name="customCategory" x-model="todoForm.category" type="text" placeholder="Nhập danh mục mới..." aria-label="Nhập danh mục mới" class="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold outline-none" />
          </div>
        </div>
        <div>
          <label for="todo-priority-select" class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">5. Ưu tiên</label>
          <select id="todo-priority-select" name="priority" x-model="todoForm.priority" aria-label="Mức độ ưu tiên" class="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold outline-none cursor-pointer">
            <option value="High">🔴 High</option><option value="Medium">🟡 Medium</option><option value="Low">🟢 Low</option>
          </select>
        </div>
        <div>
          <label for="todo-reminder-offset-select" class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">6. Nhắc trước</label>
          <select id="todo-reminder-offset-select" name="reminder_offset" x-model.number="todoForm.reminder_offset" aria-label="Nhắc trước hạn" class="w-full px-3 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold outline-none cursor-pointer">
            <option :value="0">Đúng giờ</option><option :value="5">Trước 5 phút</option><option :value="15">Trước 15 phút</option><option :value="30">Trước 30 phút</option><option :value="60">Trước 1 giờ</option><option :value="1440">Trước 1 ngày</option>
          </select>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">Gắn Thẻ (#tags)</label>
        <div class="flex flex-wrap gap-1.5 mb-2" x-show="todoForm.tags && todoForm.tags.length > 0">
          <template x-for="(tg, idx) in todoForm.tags" :key="tg">
            <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 border border-brand-200 dark:border-brand-800">
              #<span x-text="tg"></span>
              <button type="button" @click="removeTag(idx)" class="text-brand-400 hover:text-rose-500 font-black ml-0.5">✕</button>
            </span>
          </template>
        </div>
        <div class="flex gap-2">
          <input type="text" id="new-tag-input" name="newTagInput" aria-label="Nhập thẻ nhãn mới" x-model="newTagInput" @keydown.enter.prevent="addTag()" placeholder="Nhập tag (ví dụ: gap, canhan, congty) rồi bấm + Thẻ..."
                 class="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold outline-none focus:ring-1 focus:ring-brand-500" />
          <button type="button" @click="addTag()" aria-label="Nút thêm thẻ" class="h-10 px-4 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-xl text-xs active:scale-95 transition inline-flex items-center justify-center cursor-pointer">+ Thẻ</button>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">7. Chu kỳ lặp lại</label>
        <div class="grid grid-cols-3 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
          <button type="button" @click="todoForm.repeat_mode = 'none'" class="py-2 px-2 rounded-xl text-center transition" :class="todoForm.repeat_mode === 'none' ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'">🚫 Không lặp</button>
          <button type="button" @click="todoForm.repeat_mode = 'daily'" class="py-2 px-2 rounded-xl text-center transition" :class="todoForm.repeat_mode === 'daily' ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'">🔁 Hàng ngày</button>
          <button type="button" @click="todoForm.repeat_mode = 'weekly'" class="py-2 px-2 rounded-xl text-center transition" :class="todoForm.repeat_mode === 'weekly' ? 'bg-white dark:bg-slate-900 text-brand-600 dark:text-brand-400 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'">📅 Hàng tuần</button>
        </div>
      </div>

      <div>
        <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">8. Thời hạn hoàn thành</label>
        <div x-show="todoForm.repeat_mode === 'none'" class="w-full space-y-2">
          <input id="due-datetime-input" name="due_datetime" x-model="todoForm.due_datetime" type="datetime-local" aria-label="Thời hạn hoàn thành"
                 class="block w-full max-w-full box-border appearance-none px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold text-left outline-none" />
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button type="button" @click="setQuickDate('today-12')" class="py-2 px-1 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95">Hôm nay 12:00</button>
            <button type="button" @click="setQuickDate('today-21')" class="py-2 px-1 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95">Tối nay 21:00</button>
            <button type="button" @click="setQuickDate('tomorrow-06')" class="py-2 px-1 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95">Sáng mai 06:00</button>
            <button type="button" @click="setQuickDate('weekend')" class="py-2 px-1 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95">Chủ nhật tuần này</button>
          </div>
        </div>
        <div x-show="todoForm.repeat_mode === 'daily'" class="space-y-2">
          <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-slate-600 dark:text-slate-400">Chọn giờ mỗi ngày:</span>
            <input id="daily-time-input" name="daily_time" x-model="todoForm.daily_time" type="time" aria-label="Chọn giờ mỗi ngày" class="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold outline-none" />
          </div>
          <div class="grid grid-cols-4 gap-2">
            <button type="button" @click="todoForm.daily_time = '06:00'" class="py-2 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95" :class="todoForm.daily_time==='06:00' && 'ring-2 ring-brand-500 font-bold'">06:00 Sáng</button>
            <button type="button" @click="todoForm.daily_time = '12:00'" class="py-2 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95" :class="todoForm.daily_time==='12:00' && 'ring-2 ring-brand-500 font-bold'">12:00 Trưa</button>
            <button type="button" @click="todoForm.daily_time = '18:00'" class="py-2 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95" :class="todoForm.daily_time==='18:00' && 'ring-2 ring-brand-500 font-bold'">18:00 Tối</button>
            <button type="button" @click="todoForm.daily_time = '22:00'" class="py-2 text-center text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-300 transition active:scale-95" :class="todoForm.daily_time==='22:00' && 'ring-2 ring-brand-500 font-bold'">22:00 Đêm</button>
          </div>
        </div>
        <div x-show="todoForm.repeat_mode === 'weekly'" class="space-y-2.5">
          <div>
            <span class="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">Chọn ngày trong tuần:</span>
            <div class="grid grid-cols-7 gap-1">
              <template x-for="day in [{val:1,label:'T2'},{val:2,label:'T3'},{val:3,label:'T4'},{val:4,label:'T5'},{val:5,label:'T6'},{val:6,label:'T7'},{val:0,label:'CN'}]" :key="day.val">
                <button type="button" @click="todoForm.weekly_day = day.val" class="py-2 text-xs font-bold rounded-xl transition text-center active:scale-95"
                        :class="todoForm.weekly_day === day.val ? 'bg-brand-600 text-white shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'" x-text="day.label"></button>
              </template>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span class="text-xs font-bold text-slate-600 dark:text-slate-400">Chọn giờ thực hiện:</span>
            <input id="weekly-time-input" name="weekly_time" x-model="todoForm.weekly_time" type="time" aria-label="Chọn giờ thực hiện hàng tuần" class="flex-1 px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold outline-none" />
          </div>
        </div>
      </div>

      <div>
        <div class="flex items-center justify-between mb-1.5">
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Ảnh minh chứng (Tùy chọn)</label>
          <button type="button" @click="chooseOrCapturePhoto(editingTodo ? editingTodo.id : null)" class="text-[11px] font-bold text-brand-600 dark:text-brand-400 hover:underline cursor-pointer">+ Chụp / Chọn ảnh</button>
        </div>
        <div x-show="editingTodoImages && editingTodoImages.length > 0" class="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <template x-for="img in editingTodoImages" :key="img.id">
            <div class="relative flex-shrink-0">
              <img :src="img.image_data" @click.stop="openLightbox(img.image_data, $event)" alt="Ảnh minh chứng" class="w-14 h-14 object-cover bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-90 transition" />
              <button type="button" @click.stop="deleteImage(editingTodo ? editingTodo.id : null, img.id)" aria-label="Xóa ảnh" class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xs hover:bg-rose-600 cursor-pointer">${svgIcon('close', 'w-2.5 h-2.5')}</button>
            </div>
          </template>
        </div>
      </div>

      <div class="flex items-center gap-2 pt-1">
        <input type="checkbox" id="pinCheck" name="is_pinned" aria-label="Ghim công việc này lên đầu danh sách" x-model="todoForm.is_pinned" class="w-4 h-4 rounded text-brand-600 focus:ring-brand-500 cursor-pointer" />
        <label for="pinCheck" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer flex items-center gap-1.5 select-none">
          ${svgIcon('pin', 'w-3.5 h-3.5 text-amber-500')} Ghim công việc này lên đầu danh sách
        </label>
      </div>
    </form>

    <div class="shrink-0 px-5 sm:px-7 py-3 sm:py-4 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-sm border-t border-slate-100 dark:border-slate-800/80 select-none">
      <div class="flex gap-2.5">
        <button type="button" @click="showModal=false" class="flex-1 h-11 px-4 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-2xl hover:bg-slate-100 dark:hover:bg-slate-800 transition text-sm active:scale-95 inline-flex items-center justify-center cursor-pointer">Huỷ</button>
        <button type="submit" form="todo-create-form" :disabled="todoSaving" class="flex-1 h-11 px-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-2xl shadow-lg shadow-brand-500/25 transition disabled:opacity-60 inline-flex items-center justify-center gap-2 text-sm active:scale-95 cursor-pointer">
          ${svgIcon('refresh', 'spinner w-4 h-4', 'x-show="todoSaving"')}
          <span x-text="editingTodo ? 'Cập nhật' : 'Tạo việc mới'"></span>
        </button>
      </div>
    </div>
  </div>
</div>

<!-- Hidden File Inputs -->
<input id="todo-camera-input" name="todoCameraInput" aria-label="Chụp ảnh minh chứng kết quả" type="file" accept="image/*" capture="environment" class="hidden" @change="handleProofImageSelected($event)" />
<input id="todo-image-input" name="todoImageInput" aria-label="Tải ảnh minh chứng kết quả" type="file" accept="image/*" class="hidden" @change="handleProofImageSelected($event)" />
`;

  const lightboxModal = /*html*/ `
<!-- ═══════ LIGHTBOX IMAGE MODAL ═══════ -->
<div x-show="showLightbox && Boolean(lightboxImage)" x-cloak
     @keydown.escape.window="closeLightbox()"
     class="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-slate-950/92 backdrop-blur-md"
     role="dialog" aria-modal="true" aria-label="Xem phóng to ảnh minh chứng"
     @click="closeLightbox()">
  <div class="relative max-w-3xl max-h-[90vh] flex flex-col items-center" @click.stop>
    <img :src="lightboxImage" alt="Phóng to ảnh" class="max-w-full max-h-[78vh] object-contain rounded-2xl shadow-2xl border border-white/20 bg-slate-900" />
    <div class="flex items-center gap-3 mt-4">
      <a :href="lightboxImage" download="todo-image.jpg" class="h-9 px-4 rounded-xl bg-white text-slate-900 font-bold text-xs inline-flex items-center gap-1.5 shadow-lg hover:bg-slate-100 transition active:scale-95">
        ${svgIcon('download', 'w-4 h-4')}<span>Tải ảnh về máy</span>
      </a>
      <button type="button" @click="closeLightbox()" class="h-9 px-4 rounded-xl bg-slate-800 text-white font-bold text-xs border border-slate-700 hover:bg-slate-700 transition active:scale-95 cursor-pointer">Đóng ảnh</button>
    </div>
  </div>
</div>`;

  return [aboutModal, createEditSheet, deleteModal, clearModal, confirmModal, backupModal, trashModal, focusToolsModal, analyticsModal, lightboxModal].join('\n');
}
