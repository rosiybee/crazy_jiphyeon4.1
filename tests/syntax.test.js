// 브라우저에서만 도는 파일(public/js, shared)은 서버 테스트가 실행하지 않으므로 문법만이라도 검사한다.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const dirs = ['public/js', 'shared', 'server'];
const files = dirs.flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.js')).map(f => path.join(d, f)));

for (const f of files) {
  test('문법 검사: ' + f, () => {
    try { execFileSync(process.execPath, ['--check', path.join(root, f)], { stdio: 'pipe' }); }
    catch (e) { assert.fail(String(e.stderr || e.message)); }
  });
}

// 화면을 덮는 창은 가운데 정렬 + 쌓임 순서가 있어야 함 (CSS 정리 중 규칙이 지워져 창이 왼쪽 위에 뜨고 팀 표시가 창 위로 올라왔던 문제 재발 방지)
test('CSS: 덮는 창의 위치·쌓임 순서 규칙', () => {
  const css = fs.readFileSync(path.join(root, 'public/css/style.css'), 'utf8');
  const rule = sel => { const m = css.match(new RegExp('(^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}')); return m ? m[2] : null; };
  const z = r => +((/z-index:\s*(\d+)/.exec(r) || [0, -1])[1]);
  const modal = rule('.modal, .connect'), result = rule('.result'), guide = rule('.guide-dim'), tteam = rule('.tteam');
  for (const [n, r] of [['.modal', modal], ['.result', result], ['.guide-dim', guide]]) {
    assert.ok(r, n + ' 규칙 있음'); assert.match(r, /position:\s*absolute/); assert.match(r, /inset:\s*0/);
  }
  assert.match(modal, /align-items:\s*center/); assert.match(modal, /justify-content:\s*center/);
  assert.ok(z(modal) > z(result) && z(result) > z(tteam) && z(modal) > z(guide), '창 > 결과 > 팀 표시 순서');
  assert.ok(rule('.modal-box'), '.modal-box 규칙 있음');
});
