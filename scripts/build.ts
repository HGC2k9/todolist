import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { renderHTML } from '../src/frontend';
import { renderServiceWorker } from '../src/sw';

const VENDOR_LIBS = [
  { name: 'tailwind.js', url: 'https://cdn.tailwindcss.com' },
  { name: 'alpine.min.js', url: 'https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/cdn.min.js' },
  { name: 'confetti.browser.min.js', url: 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js' },
];

async function compactProductionHtml(rawHtml: string): Promise<string> {
  let esbuild: any = null;
  try {
    esbuild = await import('esbuild');
  } catch {}

  const preservedBlocks: string[] = [];
  const hold = (content: string) => {
    const idx = preservedBlocks.length;
    preservedBlocks.push(content);
    return `__BUILD_BLOCK_${idx}__`;
  };

  let html = rawHtml.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (full, css: string) => {
    let minCss = css;
    if (esbuild?.transformSync) {
      try {
        minCss = esbuild.transformSync(css, { loader: 'css', minify: true }).code.trim();
      } catch {}
    } else {
      minCss = css.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map(l => l.trim()).filter(Boolean).join('');
    }
    return hold(`<style>${minCss}</style>`);
  });

  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attrs: string, js: string) => {
    if (/\bsrc\s*=/.test(attrs) || !js.trim()) return full;
    let minJs = js;
    if (esbuild?.transformSync) {
      try {
        minJs = esbuild.transformSync(js, {
          loader: 'js',
          minifyWhitespace: true,
          minifySyntax: true,
          minifyIdentifiers: false
        }).code.trim();
      } catch {}
    } else {
      minJs = js.split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.trim()).filter(Boolean).join('\n');
    }
    return hold(`<script${attrs}>${minJs}</script>`);
  });

  html = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .join('\n');

  return html.replace(/__BUILD_BLOCK_(\d+)__/g, (_, i) => preservedBlocks[Number(i)]);
}

async function build() {
  console.log('🚀 Bắt đầu quá trình Build Standalone Frontend & iOS Assets...');

  const distDir = path.resolve(process.cwd(), 'dist');
  const vendorDir = path.resolve(distDir, 'vendor');

  if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
  }
  if (!fs.existsSync(vendorDir)) {
    fs.mkdirSync(vendorDir, { recursive: true });
  }

  // 1. Tải và lưu các thư viện vendor để app chạy Offline 100% trong WKWebView
  console.log('📦 Tải & đồng bộ các thư viện Vendor Offline...');
  for (const lib of VENDOR_LIBS) {
    const dest = path.join(vendorDir, lib.name);
    if (!fs.existsSync(dest) || fs.statSync(dest).size === 0) {
      try {
        console.log(`   -> Đang tải ${lib.name}...`);
        const res = await fetch(lib.url);
        if (res.ok) {
          const text = await res.text();
          fs.writeFileSync(dest, text, 'utf8');
          console.log(`   ✓ Đã lưu ${lib.name} (${Math.round(text.length / 1024)} KB)`);
        } else {
          console.warn(`   ⚠️ Không tải được ${lib.name} (HTTP ${res.status}), sẽ dùng CDN`);
        }
      } catch (err: any) {
        console.warn(`   ⚠️ Lỗi tải ${lib.name}:`, err.message);
      }
    } else {
      console.log(`   ✓ ${lib.name} đã sẵn sàng trong cache build`);
    }
  }

  // 1b. Dọn sạch tàn dư bản server / thư viện thừa khỏi dist/
  for (const staleRel of ['index.js', 'index.js.map', 'README.md', 'vendor/sortable.min.js']) {
    const stalePath = path.join(distDir, staleRel);
    if (fs.existsSync(stalePath)) {
      fs.unlinkSync(stalePath);
      console.log(`   🧹 Đã xóa file thừa: dist/${staleRel}`);
    }
  }

  // 2. Sinh dist/index.html từ renderHTML()
  console.log('📄 Đang sinh & nén dist/index.html...');
  let html = renderHTML();

  // Thay thế các đường dẫn CDN thành file vendor nội bộ (với fallback CDN nếu không có)
  html = html.replace(
    'src="https://cdn.tailwindcss.com"',
    'src="./vendor/tailwind.js" onerror="this.onerror=null;this.src=\'https://cdn.tailwindcss.com\'"'
  );
  html = html.replace(
    'src="https://cdn.jsdelivr.net/npm/alpinejs@3.x.x/dist/cdn.min.js"',
    'src="./vendor/alpine.min.js" onerror="this.onerror=null;this.src=\'https://cdn.jsdelivr.net/npm/alpinejs@3.14.8/dist/cdn.min.js\'"'
  );
  html = html.replace(
    'src="https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js"',
    'src="./vendor/confetti.browser.min.js" onerror="this.onerror=null;this.src=\'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js\'"'
  );

  html = await compactProductionHtml(html);

  // Kiểm tra cú pháp an toàn cho toàn bộ embedded script để tránh lỗi trắng màn hình
  const scriptMatches = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)];
  for (let i = 0; i < scriptMatches.length; i++) {
    const scriptBody = scriptMatches[i][1].trim();
    if (!scriptBody) continue;
    try {
      new vm.Script(scriptBody);
    } catch (syntaxErr: any) {
      throw new Error(`Phát hiện lỗi cú pháp JavaScript nhúng trong HTML (Script #${i}): ${syntaxErr.message}`);
    }
  }

  fs.writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
  console.log(`   ✓ Đã tạo dist/index.html (${Math.round(html.length / 1024)} KB) - Cú pháp JavaScript 100% hợp lệ`);

  // 3. Sinh Service Worker dist/sw.js
  console.log('⚙️ Đang sinh dist/sw.js...');
  let swCode = renderServiceWorker();
  try {
    const esbuild = await import('esbuild');
    swCode = esbuild.transformSync(swCode, { loader: 'js', minify: true }).code.trim();
  } catch {}
  fs.writeFileSync(path.join(distDir, 'sw.js'), swCode, 'utf8');
  console.log(`   ✓ Đã tạo dist/sw.js (${Math.round(swCode.length / 1024)} KB)`);

  // 4. Sinh dist/manifest.json
  console.log('📱 Đang sinh dist/manifest.json...');
  const manifest = {
    name: 'To-Do List',
    short_name: 'To-Do List',
    description: 'Ứng dụng quản lý công việc 100% Offline-first trên iOS & Web (Capacitor Local)',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#2563eb',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any maskable'
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any maskable'
      }
    ],
    shortcuts: [
      {
        name: 'Thêm việc mới',
        short_name: 'Thêm việc',
        description: 'Tạo công việc mới ngay',
        url: '/?action=new',
        icons: [{ src: '/icon-192.png', sizes: '192x192' }]
      },
      {
        name: 'Việc hôm nay',
        short_name: 'Hôm nay',
        description: 'Xem các việc cần làm hôm nay',
        url: '/?filter=today',
        icons: [{ src: '/icon-192.png', sizes: '192x192' }]
      }
    ]
  };
  fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log('   ✓ Đã tạo dist/manifest.json');

  // 5. Sao chép Icons & Custom Notification Sounds
  console.log('🖼️ Đang sao chép Icons & Âm thanh...');
  if (fs.existsSync('icon-192.png')) {
    fs.copyFileSync('icon-192.png', path.join(distDir, 'icon-192.png'));
    console.log('   ✓ Đã sao chép icon-192.png');
  }
  if (fs.existsSync('icon-512.png')) {
    fs.copyFileSync('icon-512.png', path.join(distDir, 'icon-512.png'));
    console.log('   ✓ Đã sao chép icon-512.png');
  }
  const soundNames = ['pop_ding.wav', 'soft_chime.wav', 'crisp_click.wav'];
  const soundsDistDir = path.join(distDir, 'sounds');
  for (const sName of soundNames) {
    const soundSrc = path.resolve(process.cwd(), 'public', 'sounds', sName);
    if (fs.existsSync(soundSrc)) {
      if (!fs.existsSync(soundsDistDir)) fs.mkdirSync(soundsDistDir, { recursive: true });
      fs.copyFileSync(soundSrc, path.join(soundsDistDir, sName));
      console.log(`   ✓ Đã sao chép sounds/${sName}`);
    }
  }
  const iconsSrcDir = path.resolve(process.cwd(), 'public', 'icons');
  const iconsDistDir = path.join(distDir, 'icons');
  if (fs.existsSync(iconsSrcDir)) {
    fs.mkdirSync(iconsDistDir, { recursive: true });
    let iconCount = 0;
    for (const file of fs.readdirSync(iconsSrcDir)) {
      if (file.endsWith('.svg')) {
        fs.copyFileSync(path.join(iconsSrcDir, file), path.join(iconsDistDir, file));
        iconCount++;
      }
    }
    console.log(`   ✓ Đã sao chép ${iconCount} SVG icons vào dist/icons/`);
  }

  // 6. Sinh dist/version.json phục vụ OTA Update qua GitHub Pages
  console.log('📡 Đang sinh dist/version.json cho OTA Updates...');
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  let commitHash = 'local';
  try {
    const { execSync } = await import('node:child_process');
    commitHash = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {}

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestampStr = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}`;
  const otaVersion = `${pkg.version}-${timestampStr}`;

  function getAllFilesRelative(dir: string, baseDir: string = dir): string[] {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const list: string[] = [];
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        list.push(...getAllFilesRelative(fullPath, baseDir));
      } else if (entry.isFile()) {
        const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
        if (rel !== 'version.json') {
          list.push(rel);
        }
      }
    }
    return list;
  }

  const distFiles = getAllFilesRelative(distDir);
  const hashes: Record<string, string> = {};
  for (const rel of distFiles) {
    const buf = fs.readFileSync(path.join(distDir, rel));
    hashes[rel] = createHash('sha256').update(buf).digest('hex');
  }
  const versionData = {
    version: otaVersion,
    appVersion: pkg.version,
    commit: commitHash,
    buildTime: now.toISOString(),
    files: distFiles,
    hashes
  };
  fs.writeFileSync(path.join(distDir, 'version.json'), JSON.stringify(versionData), 'utf8');
  console.log(`   ✓ Đã tạo dist/version.json (${otaVersion}) chứa ${distFiles.length} files + SHA-256 hashes`);

  console.log('✅ Hoàn tất đóng gói dist/ thành công!');
}

export { build };

build().catch((err) => {
  console.error('❌ Lỗi quá trình build:', err);
  process.exit(1);
});
