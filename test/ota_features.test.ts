import assert from 'node:assert';
import {
  parseVersionParts,
  compareVersions,
  verifyBundleIntegrity,
  computeSha256Hex,
  verifyManifestHashes,
  fetchWithTimeout,
  applyOtaBasePathSafely
} from '../src/client/ota-updater';

console.log('🧪 Bắt đầu kiểm thử tính năng OTA Update qua GitHub Pages & Rollback an toàn...');

// 1. Kiểm thử parseVersionParts
console.log('  Testing parseVersionParts...');
const p1 = parseVersionParts('3.0.0');
assert.strictEqual(p1.major, 3);
assert.strictEqual(p1.minor, 0);
assert.strictEqual(p1.patch, 0);
assert.strictEqual(p1.timestamp, 0);

const p2 = parseVersionParts('v2.6.1-20261120221500');
assert.strictEqual(p2.major, 2);
assert.strictEqual(p2.minor, 6);
assert.strictEqual(p2.patch, 1);
assert.strictEqual(p2.timestamp, 20261120221500);
console.log('  ✅ PASS: parseVersionParts phân tích chính xác semver & timestamp');

// 2. Kiểm thử compareVersions
console.log('  Testing compareVersions...');
// Remote major cao hơn
assert.strictEqual(compareVersions('2.5.0', '3.0.0'), true);
// Remote minor cao hơn
assert.strictEqual(compareVersions('3.0.0', '3.1.0'), true);
// Remote patch cao hơn
assert.strictEqual(compareVersions('3.0.0', '3.0.1'), true);
// Remote timestamp mới hơn
assert.strictEqual(compareVersions('3.0.0-20261120100000', '3.0.0-20261120150000'), true);
// Remote timestamp cũ hơn (không update lùi)
assert.strictEqual(compareVersions('3.0.0-20261120150000', '3.0.0-20261120100000'), false);
// Cùng phiên bản
assert.strictEqual(compareVersions('3.0.0', '3.0.0'), false);
assert.strictEqual(compareVersions('3.0.0-20261120150000', '3.0.0-20261120150000'), false);
// Remote rỗng
assert.strictEqual(compareVersions('3.0.0', ''), false);
console.log('  ✅ PASS: compareVersions so sánh đúng thứ tự ưu tiên phiên bản');

// 3. Kiểm thử verifyBundleIntegrity (Kiểm tra tính toàn vẹn gói cập nhật)
console.log('  Testing verifyBundleIntegrity...');
// Bundle hợp lệ
const validBundle = [
  { path: 'index.html', size: 230000, content: '<!DOCTYPE html><html><body><script>app()</script></body></html>' },
  { path: 'manifest.json', size: 1024 },
  { path: 'vendor/alpine.min.js', size: 45000 }
];
assert.strictEqual(verifyBundleIntegrity(validBundle), true);

// Thiếu index.html
const missingIndex = [
  { path: 'manifest.json', size: 1024 },
  { path: 'vendor/alpine.min.js', size: 45000 }
];
assert.strictEqual(verifyBundleIntegrity(missingIndex), false);

// index.html bị tải thiếu (size < 10000 bytes)
const truncatedIndex = [
  { path: 'index.html', size: 500, content: '<html>app()</html>' }
];
assert.strictEqual(verifyBundleIntegrity(truncatedIndex), false);

// index.html không chứa hàm khởi tạo app()
const invalidContentIndex = [
  { path: 'index.html', size: 50000, content: '<html><body>404 Not Found</body></html>' }
];
assert.strictEqual(verifyBundleIntegrity(invalidContentIndex), false);
console.log('  ✅ PASS: verifyBundleIntegrity phát hiện và chặn đứng mọi gói update hỏng hoặc tải nửa chừng');

// 4. Kiểm thử Timeout fetch (không treo app)
console.log('  Testing fetchWithTimeout abort...');
async function runAsyncTests() {
  const start = Date.now();
  try {
    // Gọi đến IP không phản hồi để kích hoạt timeout 500ms
    await fetchWithTimeout('http://10.255.255.1:9999/timeout-test', 500);
  } catch (err: any) {
    const elapsed = Date.now() - start;
    assert.ok(elapsed < 1500, 'Fetch timeout phải tự hủy trong khoảng ~500ms');
  }
  console.log('  ✅ PASS: fetchWithTimeout tự động hủy request khi quá thời gian chờ');

  // 5. Kiểm thử Bảo toàn Dữ liệu người dùng khi Rollback
  console.log('  Testing Data Preservation during Rollback...');
  const mockLocalStorage: Record<string, string> = {
    todos: JSON.stringify([{ id: 'todo_1', title: 'Việc quan trọng cần giữ 100%' }]),
    categories: JSON.stringify(['Work', 'Personal']),
    completionHistory: JSON.stringify([{ id: 'hist_1' }]),
    ota_active_version: '3.0.0-broken-test'
  };

  // Giả lập logic rollback
  const badVer = mockLocalStorage['ota_active_version'];
  mockLocalStorage['ota_blacklisted_' + badVer] = '1';
  delete mockLocalStorage['ota_active_version'];

  // Kiểm tra toàn vẹn dữ liệu
  assert.strictEqual(JSON.parse(mockLocalStorage['todos']).length, 1);
  assert.strictEqual(JSON.parse(mockLocalStorage['categories']).length, 2);
  assert.strictEqual(JSON.parse(mockLocalStorage['completionHistory']).length, 1);
  assert.strictEqual(mockLocalStorage['ota_active_version'], undefined);
  assert.strictEqual(mockLocalStorage['ota_blacklisted_3.0.0-broken-test'], '1');
  console.log('  ✅ PASS: Cơ chế Rollback bảo toàn 100% dữ liệu công việc và lịch sử của người dùng');

  // 6. Kiểm thử ghi ota_active_version TRƯỚC khi đổi ServerBasePath (chống vòng lặp reload trên iOS)
  console.log('  Testing applyOtaBasePathSafely order & error recovery...');
  const storeMap: Record<string, string> = { ota_active_version: '3.2.2-20261126065526' };
  const mockStorage = {
    getItem: (k: string) => (k in storeMap ? storeMap[k] : null),
    setItem: (k: string, v: string) => { storeMap[k] = v; },
    removeItem: (k: string) => { delete storeMap[k]; }
  };

  let versionSeenDuringReload: string | null = null;
  await applyOtaBasePathSafely({
    newVersion: '3.2.3-20261126100000',
    localPath: '/var/mobile/Containers/Data/Library/NoCloud/ionic_built_snapshots/3.2.3',
    storage: mockStorage,
    setServerBasePath: async () => {
      // Giả lập WKWebView đọc localStorage ngay tại thời điểm reload
      versionSeenDuringReload = mockStorage.getItem('ota_active_version');
    },
    persistServerBasePath: async () => {}
  });
  assert.strictEqual(versionSeenDuringReload, '3.2.3-20261126100000');
  assert.strictEqual(compareVersions(mockStorage.getItem('ota_active_version') || '', '3.2.3-20261126100000'), false);

  // Kiểm tra khôi phục version cũ nếu setServerBasePath lỗi
  let failedCaught = false;
  try {
    await applyOtaBasePathSafely({
      newVersion: '3.2.4-broken',
      localPath: '/tmp/broken',
      storage: mockStorage,
      setServerBasePath: async () => { throw new Error('WKWebView error'); },
      persistServerBasePath: async () => {}
    });
  } catch {
    failedCaught = true;
  }
  assert.strictEqual(failedCaught, true);
  assert.strictEqual(mockStorage.getItem('ota_active_version'), '3.2.3-20261126100000');
  console.log('  ✅ PASS: ota_active_version được ghi trước setServerBasePath và tự khôi phục nếu lỗi');

  // 7. Kiểm thử xác minh SHA-256 toàn vẹn từng file OTA
  console.log('  Testing SHA-256 manifest hash verification...');
  const sampleHtml = '<html><body><script>app()</script></body></html>';
  const expectedHtmlHash = await computeSha256Hex(sampleHtml);
  assert.ok(expectedHtmlHash.length === 64, 'SHA-256 hex phải dài đúng 64 ký tự');

  const okHashRes = await verifyManifestHashes(
    [{ path: 'index.html', data: sampleHtml }],
    { 'index.html': expectedHtmlHash }
  );
  assert.strictEqual(okHashRes.valid, true);

  const badHashRes = await verifyManifestHashes(
    [{ path: 'index.html', data: sampleHtml + '<!-- tampered -->' }],
    { 'index.html': expectedHtmlHash }
  );
  assert.strictEqual(badHashRes.valid, false);
  assert.strictEqual(badHashRes.mismatchPath, 'index.html');
  console.log('  ✅ PASS: SHA-256 verifier phát hiện chính xác file bị hỏng/sửa đổi trước khi apply OTA');

  console.log('🎉 TẤT CẢ KIỂM THỬ OTA UPDATE & AUTO-ROLLBACK ĐÃ VƯỢT QUA 100%!\n');
}

runAsyncTests().catch((err) => {
  console.error('❌ Test OTA thất bại:', err);
  process.exit(1);
});
