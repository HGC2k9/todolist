// ============================================================
// Frontend SPA Entry Composer — To-Do List (Modular & 60fps)
// ============================================================

import { sharedClientUtilsScript } from './utils';
import { storageScript } from './client/storage';
import { swipeGestureScript } from './client/swipe-gesture';
import { notificationsScript } from './client/notifications';
import { audioTimerScript } from './client/audio-timer';
import { otaUpdaterScript } from './client/ota-updater';
import { stateScript } from './client/state';
import { renderTaskListSection } from './client/task-list';
import { renderModalsSection } from './client/modals';
import { svgIcon } from './icons';

export function renderHTML(): string {
  return /*html*/ `<!DOCTYPE html>
<html lang="vi" x-data="app()" :class="{ 'dark': darkMode }">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <title>To-Do List</title>
  <link rel="manifest" href="/manifest.json">
  <meta name="theme-color" content="#2563eb" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0f172a" media="(prefers-color-scheme: dark)">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="To-Do List">
  <meta name="application-name" content="To-Do List">
  <link rel="icon" type="image/png" href="/icon-192.png">
  <link rel="apple-touch-icon" href="/icon-192.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"></noscript>

  <!-- OTA Boot Health Check & Auto-Rollback Guard -->
  <script>
    (function() {
      try {
        var otaVersion = localStorage.getItem('ota_active_version');
        if (otaVersion) {
          window.__OTA_BOOT_TIMER__ = setTimeout(function() {
            if (!window.__APP_BOOTED__) {
              console.warn('[OTA Guard] Rollback bản lỗi ' + otaVersion);
              try {
                var WV = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.WebView;
                if (WV) {
                  WV.setServerAssetPath({ path: 'public' }).then(function() {
                    return WV.persistServerBasePath();
                  }).finally(function() {
                    localStorage.setItem('ota_blacklisted_' + otaVersion, '1');
                    localStorage.removeItem('ota_active_version');
                    window.location.reload();
                  });
                } else {
                  localStorage.removeItem('ota_active_version');
                  window.location.reload();
                }
              } catch (e) {
                localStorage.removeItem('ota_active_version');
                window.location.reload();
              }
            }
          }, 3500);
        }
      } catch (e) {}
    })();
  </script>

  <script>
    (function(){
      var origWarn = console.warn;
      console.warn = function() {
        if (arguments[0] && typeof arguments[0] === 'string' && arguments[0].indexOf('cdn.tailwindcss.com') !== -1) return;
        return origWarn.apply(console, arguments);
      };
    })();
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"></script>
  <script>
    tailwind.config = {
      darkMode: 'class',
      future: { hoverOnlyWhenSupported: true },
      theme: {
        extend: {
          fontFamily: { sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'] },
          colors: {
            brand: {
              50: '#eff6ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd',
              400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8',
              800: '#1e40af', 900: '#1e3a8a', 950: '#172554'
            }
          }
        }
      }
    };
  </script>
  <style>
    [x-cloak] { display: none !important; pointer-events: none !important; }
    *, *::before, *::after { box-sizing: border-box; -webkit-tap-highlight-color: transparent !important; }
    html, body { max-width: 100%; overflow-x: hidden; position: relative; width: 100%; touch-action: manipulation; }
    html { scroll-behavior: smooth; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
    body { transition: background-color 0.25s ease, color 0.2s ease; }
    :root { --sat: env(safe-area-inset-top, 0px); --sab: env(safe-area-inset-bottom, 0px); --sal: env(safe-area-inset-left, 0px); --sar: env(safe-area-inset-right, 0px); }
    .ios-safe-top { padding-top: calc(max(14px, env(safe-area-inset-top, 0px)) + 12px); }
    .ios-safe-bottom { padding-bottom: max(16px, env(safe-area-inset-bottom, 0px)); }
    .ios-scroll-body { -webkit-overflow-scrolling: touch; overscroll-behavior-y: contain; }
    .toast-enter { animation: toastIn 0.32s cubic-bezier(0.22, 1, 0.36, 1) both; will-change: transform, opacity; }
    @keyframes toastIn { from { opacity:0; transform:translateY(-14px) scale(0.95); } to { opacity:1; transform:translateY(0) scale(1); } }
    @keyframes cardEnter { from { opacity: 0; transform: translateY(10px) scale(0.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
    @keyframes spin { to { transform:rotate(360deg); } }
    .spinner { animation: spin 0.7s linear infinite; }
    .line-through-anim { text-decoration: line-through; color: #94a3b8; transition: color 0.2s ease, opacity 0.2s ease; }
    @keyframes checkmark-pop { 0% { transform: scale(0.5); opacity: 0; } 60% { transform: scale(1.18); } 100% { transform: scale(1); opacity: 1; } }
    .animate-checkmark { animation: checkmark-pop 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
    @keyframes badge-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); } 50% { box-shadow: 0 0 10px 2px rgba(239, 68, 68, 0.2); } }
    .overdue-glow { animation: badge-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    ::-webkit-scrollbar { width: 5px; height: 5px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
    .dark ::-webkit-scrollbar-thumb { background: #334155; }
    @keyframes pulse-warning { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    .animate-pulse-warning { animation: pulse-warning 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
    .swipe-card-wrap { animation: cardEnter 0.28s cubic-bezier(0.22, 1, 0.36, 1) backwards; overflow-x: clip; overflow-y: visible; contain: layout style; }
    .todo-card { transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, background-color 0.18s ease, opacity 0.22s ease; will-change: transform, opacity; }
    .todo-card-collapsing { opacity: 0 !important; transform: translateY(8px) scale(0.96) !important; transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease !important; }
    .pull-spring-active { will-change: transform; }
    .pull-spring-snap { transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1); will-change: transform; }
    @media (hover: hover) and (pointer: fine) {
      .todo-card:hover { transform: translateY(-1.5px); }
      button:hover, a:hover { transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease; }
    }
    button, a, [role="button"], input[type="button"], input[type="submit"] { touch-action: manipulation; user-select: none; -webkit-user-select: none; }
    button:focus:not(:focus-visible), a:focus:not(:focus-visible), [role="button"]:focus:not(:focus-visible) { outline: none !important; box-shadow: none !important; }
    :focus-visible { outline: 2px solid #2563eb !important; outline-offset: 2px !important; }
    .dark :focus-visible { outline: 2px solid #60a5fa !important; }
    @media (hover: none) and (pointer: coarse) { button:hover, a:hover, [role="button"]:hover, .group:hover { filter: none !important; } }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
    }
  </style>
</head>
<body class="bg-slate-50 dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 min-h-[100dvh] h-[100dvh] overflow-hidden flex flex-col font-sans transition-colors duration-200 selection:bg-brand-500 selection:text-white max-w-full">

<!-- Toast Notifications -->
<div class="fixed right-4 left-4 sm:left-auto z-[120] space-y-2 pointer-events-none"
     style="top: calc(max(14px, env(safe-area-inset-top, 0px)) + 12px);" x-cloak>
  <template x-for="toast in toasts" :key="toast.id">
    <div class="toast-enter pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl text-sm font-semibold max-w-md ml-auto border transition-all duration-200 cursor-grab active:cursor-grabbing select-none"
         :style="toast.offset ? 'transform: translate(' + (toast.offsetX || 0) + 'px, ' + (toast.offsetY || 0) + 'px); opacity: ' + (1 - Math.min(1, Math.abs(toast.offsetX || toast.offsetY || 0) / 100)) + ';' : ''"
         @touchstart="startToastSwipe($event, toast)"
         @touchmove="moveToastSwipe($event, toast)"
         @touchend="endToastSwipe($event, toast)"
         :class="{
           'bg-emerald-600 border-emerald-500 text-white': toast.type === 'success',
           'bg-rose-600 border-rose-500 text-white': toast.type === 'error',
           'bg-amber-600 border-amber-500 text-white': toast.type === 'warning',
           'bg-blue-600 border-blue-500 text-white': toast.type === 'info'
         }">
      <div class="flex items-center gap-2.5 min-w-0">
        ${svgIcon('check', 'w-5 h-5 flex-shrink-0', 'x-show="toast.type===\'success\'"')}
        ${svgIcon('close-circle', 'w-5 h-5 flex-shrink-0', 'x-show="toast.type===\'error\'"')}
        ${svgIcon('warning', 'w-5 h-5 flex-shrink-0', 'x-show="toast.type===\'warning\'"')}
        ${svgIcon('info', 'w-5 h-5 flex-shrink-0', 'x-show="toast.type===\'info\'"')}
        <span x-text="toast.message" class="break-words"></span>
        <span x-show="toast.count > 1" class="ml-1 px-1.5 py-0.5 rounded-full bg-white/25 text-[11px] font-black" x-text="'x' + toast.count"></span>
      </div>
      <div class="flex items-center gap-2 flex-shrink-0">
        <template x-if="toast.action">
          <button @click="toast.action.onClick(); removeToast(toast.id)" class="px-2.5 py-1 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-md hover:bg-slate-100 active:scale-95 transition flex-shrink-0" x-text="toast.action.label || 'Hoàn tác'"></button>
        </template>
        <button @click="removeToast(toast.id)" class="opacity-70 hover:opacity-100 p-1 text-white flex-shrink-0" title="Đóng">✕</button>
      </div>
    </div>
  </template>
</div>

${renderTaskListSection()}
${renderModalsSection()}

<script>
${sharedClientUtilsScript}
${storageScript}
${swipeGestureScript}
${notificationsScript}
${audioTimerScript}
${otaUpdaterScript}
${stateScript}
</script>
</body>
</html>`;
}
