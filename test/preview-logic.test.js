'use strict';
// Testy logiki podgladu planu (#681): node --test test/*.test.js

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const logic = require('../lib/preview-logic');

function fakeRunner(table) {
  const calls = [];
  const run = async (cmd, args) => {
    calls.push([cmd, ...args]);
    const entry = table[cmd];
    if (!entry) return { code: null, stdout: '', stderr: '', error: Object.assign(new Error('spawn ENOENT'), { code: 'ENOENT' }) };
    return Object.assign({ code: 0, stdout: '', stderr: '', error: null, timedOut: false }, entry);
  };
  return { run, calls };
}

const NO_SETTINGS = { xretractorPath: '', rql2svgPath: '' };

test('parseVersion i versionAtLeast', () => {
  assert.deepEqual(logic.parseVersion('rql2svg 0.1.15\n'), [0, 1, 15]);
  assert.equal(logic.parseVersion('usage: rql2svg'), null);
  assert.ok(logic.versionAtLeast([0, 1, 15], [0, 1, 15]));
  assert.ok(logic.versionAtLeast([0, 2, 0], [0, 1, 15]));
  assert.ok(logic.versionAtLeast([1, 0, 0], [0, 1, 15]));
  assert.ok(!logic.versionAtLeast([0, 1, 14], [0, 1, 15]));
  assert.ok(!logic.versionAtLeast([0, 0, 99], [0, 1, 15]));
});

test('kandydaci rql2svg: ustawienie, sasiad xretractor, PATH (R4)', () => {
  assert.deepEqual(logic.rql2svgCandidates(NO_SETTINGS), ['rql2svg']);
  assert.deepEqual(logic.rql2svgCandidates({ xretractorPath: '/opt/rdb/bin/xretractor', rql2svgPath: '' }), [
    path.join('/opt/rdb/bin', 'rql2svg'),
    'rql2svg',
  ]);
  assert.deepEqual(logic.rql2svgCandidates({ xretractorPath: '/opt/rdb/bin/xretractor', rql2svgPath: '/x/rql2svg' }), ['/x/rql2svg']);
});

test('wykrywanie: wszystko dostepne, bez python3 (R1)', async () => {
  const { run, calls } = fakeRunner({ xretractor: {}, rql2svg: { stdout: 'rql2svg 0.1.15\n' } });
  const r = await logic.detect(NO_SETTINGS, run);
  assert.equal(r.available, true);
  assert.equal(r.rql2svg, 'rql2svg');
  assert.deepEqual(calls, [
    ['xretractor', '-h'],
    ['rql2svg', '--version'],
  ]);
  assert.ok(!calls.some((c) => /python/.test(c[0])));
});

test('wykrywanie: okno lokalne Windows niczego nie uruchamia', async () => {
  const { run, calls } = fakeRunner({ xretractor: {}, rql2svg: { stdout: 'rql2svg 0.1.15' } });
  const r = await logic.detect(NO_SETTINGS, run, 'win32');
  assert.equal(r.available, false);
  assert.match(r.reason, /WSL/);
  assert.match(r.reason, /Dev Containers/);
  assert.deepEqual(calls, []);
});

test('wykrywanie: brak xretractor', async () => {
  const { run, calls } = fakeRunner({ rql2svg: { stdout: 'rql2svg 0.1.15' } });
  const r = await logic.detect(NO_SETTINGS, run);
  assert.equal(r.available, false);
  assert.match(r.reason, /xretractor/);
  assert.match(r.reason, /ENOENT/);
  assert.equal(calls.length, 1);
  assert.equal(r.reason.split('\n').length, 1);
});

test('wykrywanie: starszy xretractor bez rql2svg prosi o aktualizacje', async () => {
  const { run } = fakeRunner({ xretractor: {} });
  const r = await logic.detect(NO_SETTINGS, run);
  assert.equal(r.available, false);
  assert.match(r.reason, /zaktualizuj RetractorDB do 0\.1\.15/);
});

test('wykrywanie: za stary rql2svg', async () => {
  const { run } = fakeRunner({ xretractor: {}, rql2svg: { stdout: 'rql2svg 0.1.14' } });
  const r = await logic.detect(NO_SETTINGS, run);
  assert.equal(r.available, false);
  assert.match(r.reason, /0\.1\.14/);
  assert.match(r.reason, /zaktualizuj RetractorDB/);
});

test('wykrywanie: rql2svg obok xretractor z ustawienia (R4)', async () => {
  const xr = '/opt/rdb/bin/xretractor';
  const neighbour = path.join('/opt/rdb/bin', 'rql2svg');
  const { run, calls } = fakeRunner({ [xr]: {}, [neighbour]: { stdout: 'rql2svg 0.2.0' } });
  const r = await logic.detect({ xretractorPath: xr, rql2svgPath: '' }, run);
  assert.equal(r.available, true);
  assert.equal(r.rql2svg, neighbour);
  assert.equal(r.xretractor, xr);
  assert.deepEqual(calls[0], [xr, '-h']);
});

test('wykrywanie: jawne rql2svgPath nie ma zastepstwa w PATH', async () => {
  const { run } = fakeRunner({ xretractor: {}, rql2svg: { stdout: 'rql2svg 0.1.15' } });
  const r = await logic.detect({ xretractorPath: '', rql2svgPath: '/zle/rql2svg' }, run);
  assert.equal(r.available, false);
  assert.match(r.reason, /rql\.preview\.rql2svgPath/);
});

test('kolory: auto idzie za trybem VS Code, light i dark sa stale', () => {
  assert.equal(logic.isDark('auto', logic.THEME_LIGHT), false);
  assert.equal(logic.isDark('auto', logic.THEME_DARK), true);
  assert.equal(logic.isDark('auto', logic.THEME_HIGH_CONTRAST), true);
  assert.equal(logic.isDark('auto', logic.THEME_HIGH_CONTRAST_LIGHT), false);
  assert.equal(logic.isDark(undefined, logic.THEME_DARK), true);
  assert.equal(logic.isDark('light', logic.THEME_DARK), false);
  assert.equal(logic.isDark('dark', logic.THEME_LIGHT), true);
});

test('rodzaj rysunku: plan, cards, alphabet', () => {
  assert.equal(logic.viewFlag('plan'), null);
  assert.equal(logic.viewFlag(undefined), null);
  assert.equal(logic.viewFlag('cards'), '--cards');
  assert.equal(logic.viewFlag('alphabet'), '--alphabet');
});

test('argumenty rql2svg', () => {
  const base = ['/a/q.rql', '--outfile', '-'];
  const args = (o) => logic.buildArgs('/a/q.rql', Object.assign({ view: 'plan', colors: 'auto', mono: false, themeKind: logic.THEME_LIGHT }, o));
  assert.deepEqual(args({}), base);
  assert.deepEqual(args({ themeKind: logic.THEME_DARK }), [...base, '--invert']);
  assert.deepEqual(args({ view: 'cards', themeKind: logic.THEME_DARK }), [...base, '--cards', '--invert']);
  assert.deepEqual(args({ view: 'alphabet', colors: 'dark', mono: true }), [...base, '--alphabet', '--invert', '--mono']);
  assert.deepEqual(args({ colors: 'light', mono: true, themeKind: logic.THEME_DARK }), [...base, '--mono']);
  // --alphabet i --cards nigdy razem (rql2svg je odrzuca)
  for (const view of ['plan', 'cards', 'alphabet']) {
    const a = args({ view });
    assert.ok(!(a.includes('--alphabet') && a.includes('--cards')));
  }
});

test('srodowisko: RQL2SVG_XRETRACTOR tylko z ustawienia', () => {
  const base = { PATH: '/usr/bin' };
  assert.equal(logic.buildEnv(base, NO_SETTINGS).RQL2SVG_XRETRACTOR, undefined);
  const env = logic.buildEnv(base, { xretractorPath: '/opt/x', rql2svgPath: '' });
  assert.equal(env.RQL2SVG_XRETRACTOR, '/opt/x');
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(base.RQL2SVG_XRETRACTOR, undefined);
});

const SVG = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>\n';
const FONT = "rql2svg: font 'DejaVu Sans Mono' (fc-match)\n";

test('kod 0: rysunek bez ostrzezen', () => {
  const s = logic.interpretResult(null, { code: 0, stdout: SVG, stderr: FONT, error: null });
  assert.deepEqual(s, { svg: SVG, warnings: [], error: null });
});

test('kod 1: rysunek i ostrzezenia bez wiersza kroju', () => {
  const s = logic.interpretResult(null, { code: 1, stdout: SVG, stderr: FONT + 'q.rql: [02] w1\nq.rql: [09] w2\n', error: null });
  assert.equal(s.svg, SVG);
  assert.deepEqual(s.warnings, ['q.rql: [02] w1', 'q.rql: [09] w2']);
  assert.equal(s.error, null);
});

test('kod 2: poprzedni rysunek zostaje, pasek z bledem', () => {
  const prev = { svg: SVG, warnings: ['stare'], error: null };
  const s = logic.interpretResult(prev, { code: 2, stdout: '', stderr: FONT + 'q.rql: error: Syntax error\nrql2svg: nothing written\n', error: null });
  assert.equal(s.svg, SVG);
  assert.deepEqual(s.warnings, []);
  assert.match(s.error, /Syntax error/);
  assert.ok(!/font/.test(s.error));
  // poprawka usuwa pasek
  const fixed = logic.interpretResult(s, { code: 0, stdout: SVG, stderr: '', error: null });
  assert.equal(fixed.error, null);
});

test('limit czasu i brak programu zachowuja rysunek', () => {
  const prev = { svg: SVG, warnings: [], error: null };
  const t = logic.interpretResult(prev, { code: null, signal: 'SIGTERM', stdout: '', stderr: '', error: null, timedOut: true });
  assert.equal(t.svg, SVG);
  assert.match(t.error, /limit czasu 30 s/);
  const e = logic.interpretResult(prev, { code: null, stdout: '', stderr: '', error: { code: 'ENOENT' } });
  assert.equal(e.svg, SVG);
  assert.match(e.error, /ENOENT/);
});

test('kod 0 bez SVG na stdout jest bledem', () => {
  const s = logic.interpretResult(null, { code: 0, stdout: '', stderr: '', error: null });
  assert.equal(s.svg, null);
  assert.ok(s.error);
});

test('HTML: CSP bez skryptow, SVG jako data: w <img>, tekst ucieczkowany', () => {
  const nonce = logic.makeNonce();
  const html = logic.renderHtml(
    { svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', warnings: ['<b>w</b>'], error: 'blad <x>' },
    { nonce, title: 'Plan: q.rql' }
  );
  assert.match(html, new RegExp(`default-src 'none'; img-src data:; style-src 'nonce-${nonce.replace(/[+/=]/g, '\\$&')}';`));
  assert.ok(!/<script/i.test(html));
  assert.match(html, /<img alt="Plan: q.rql" src="data:image\/svg\+xml;base64,/);
  assert.match(html, /&lt;b&gt;w&lt;\/b&gt;/);
  assert.match(html, /blad &lt;x&gt;/);
  assert.match(html, new RegExp(`<style nonce="${nonce.replace(/[+/=]/g, '\\$&')}">`));
  const b64 = /base64,([A-Za-z0-9+/=]+)"/.exec(html)[1];
  assert.match(Buffer.from(b64, 'base64').toString('utf8'), /^<svg/);
});

test('HTML: blad bez rysunku i stan oczekiwania', () => {
  const e = logic.renderHtml({ svg: null, warnings: [], error: 'x' }, { nonce: 'n', title: 't' });
  assert.ok(!/<img/.test(e));
  assert.match(e, /role="alert"/);
  const p = logic.renderHtml({ svg: null, warnings: [], error: null }, { nonce: 'n', title: 't' });
  assert.match(p, /Rysowanie planu/);
});

test('runProcess: stdout, stderr, kod wyjscia, bez powloki', async () => {
  const r = await logic.runProcess(process.execPath, ['-e', 'process.stdout.write("a $HOME");process.stderr.write("e");process.exit(3)']).promise;
  assert.equal(r.code, 3);
  assert.equal(r.stdout, 'a $HOME');
  assert.equal(r.stderr, 'e');
  assert.equal(r.timedOut, false);
});

test('runProcess: brak programu daje error, obietnica nie jest odrzucana', async () => {
  const r = await logic.runProcess('/nie/ma/takiego/programu', []).promise;
  assert.ok(r.error);
  assert.equal(r.error.code, 'ENOENT');
});

test('runProcess: limit czasu konczy proces sygnalem SIGTERM (R5)', async () => {
  const r = await logic.runProcess(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { timeoutMs: 200 }).promise;
  assert.equal(r.timedOut, true);
  assert.equal(r.signal, 'SIGTERM');
});

test('runProcess: cancel wysyla SIGTERM', async () => {
  const h = logic.runProcess(process.execPath, ['-e', 'setTimeout(() => {}, 60000)']);
  setTimeout(() => h.cancel(), 100);
  const r = await h.promise;
  assert.equal(r.cancelled, true);
  assert.equal(r.signal, 'SIGTERM');
});
