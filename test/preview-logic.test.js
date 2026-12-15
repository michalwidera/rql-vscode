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

function reEscape(text) {
  return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

test('HTML: CSP, jedyny skrypt z nonce, SVG jako data: w <img>, tekst ucieczkowany', () => {
  const nonce = logic.makeNonce();
  const html = logic.renderHtml(
    { svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', warnings: ['<b>w</b>'], error: 'blad <x>' },
    { nonce, title: 'Plan: q.rql' }
  );
  const n = reEscape(nonce);
  assert.match(html, new RegExp(`content="default-src 'none'; img-src data:; style-src 'nonce-${n}'; script-src 'nonce-${n}';"`));
  // jeden skrypt, wlasny, z nonce; skrypt z SVG zostaje w base64 obrazu
  const scripts = html.match(/<script\b[^>]*>/gi);
  assert.deepEqual(scripts, [`<script nonce="${nonce}">`]);
  assert.ok(!/alert\(1\)/.test(html));
  assert.ok(!/\son[a-z]+\s*=/i.test(html), 'bez atrybutow obslugi zdarzen');
  assert.match(html, /<img id="plan" draggable="false" alt="Plan: q.rql" src="data:image\/svg\+xml;base64,/);
  assert.match(html, /&lt;b&gt;w&lt;\/b&gt;/);
  assert.match(html, /blad &lt;x&gt;/);
  assert.match(html, new RegExp(`<style nonce="${n}">`));
  const b64 = /base64,([A-Za-z0-9+/=]+)"/.exec(html)[1];
  assert.match(Buffer.from(b64, 'base64').toString('utf8'), /^<svg/);
});

test('HTML: lista ostrzezen domyslnie zwinieta', () => {
  const html = logic.renderHtml({ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', warnings: ['a', 'b'], error: null }, { nonce: 'n', title: 't' });
  assert.match(html, /<details class="warnings" id="warnings"><summary>Ostrzeżenia kontroli \(2\)<\/summary><ul><li>a<\/li><li>b<\/li><\/ul><\/details>/);
  assert.ok(!/<details[^>]*\sopen/.test(html));
  const none = logic.renderHtml({ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', warnings: [], error: null }, { nonce: 'n', title: 't' });
  assert.ok(!/<details/.test(none));
});

// Atrapa DOM wystarczajaca dla skryptu panelu (bez jsdom, bez npm).
function fakeElement(extra) {
  const handlers = {};
  return Object.assign(
    {
      handlers,
      style: {},
      classList: { add() {}, remove() {} },
      addEventListener(type, fn) {
        handlers[type] = fn;
      },
      setPointerCapture() {},
      getBoundingClientRect() {
        return { left: 10, top: 20, width: 400, height: 300 };
      },
    },
    extra
  );
}

function runPanelScript(savedState, withWarnings, file = '/a/q.rql') {
  const html = logic.renderHtml({ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', warnings: [], error: null }, { nonce: 'N', title: 't', file });
  assert.ok(html.includes(`<body data-file="${file}">`));
  const code = /<script nonce="N">([\s\S]*?)<\/script>/.exec(html)[1];
  let state = savedState;
  const api = { getState: () => state, setState: (s) => (state = JSON.parse(JSON.stringify(s))) };
  const img = fakeElement({ naturalWidth: 400, naturalHeight: 200, complete: true });
  const view = fakeElement();
  const warnings = withWarnings ? fakeElement({ open: false }) : null;
  const win = fakeElement();
  const document = { body: { dataset: { file } }, getElementById: (id) => ({ view, plan: img, warnings })[id] || null };
  new Function('acquireVsCodeApi', 'document', 'window', code)(() => api, document, win);
  return { img, view, win, warnings, state: () => state };
}

const ev = (o) => Object.assign({ preventDefault() {}, button: 0, buttons: 0, pointerId: 1, deltaMode: 0 }, o);

test('panel: kolko skaluje wokol kursora, rysunek zmienia rozmiar', () => {
  const p = runPanelScript(undefined, false);
  assert.equal(p.img.style.width, '400px');
  assert.equal(p.img.style.height, '200px');
  let prevented = false;
  // punkt pod kursorem (100, 50 wzgledem widoku) zostaje w miejscu
  p.view.handlers.wheel(ev({ deltaY: -100, clientX: 110, clientY: 70, preventDefault: () => (prevented = true) }));
  assert.ok(prevented, 'kolko nie przewija strony');
  const s = p.state().zoom.s;
  assert.ok(s > 1);
  assert.equal(p.img.style.width, `${400 * s}px`);
  const z = p.state().zoom;
  assert.ok(Math.abs((100 - z.x) / s - 100) < 1e-9, 'x pod kursorem');
  assert.ok(Math.abs((50 - z.y) / s - 50) < 1e-9, 'y pod kursorem');
  // granice skali
  for (let i = 0; i < 200; i++) p.view.handlers.wheel(ev({ deltaY: -500, clientX: 10, clientY: 20 }));
  assert.equal(p.state().zoom.s, 20);
  for (let i = 0; i < 400; i++) p.view.handlers.wheel(ev({ deltaY: 500, clientX: 10, clientY: 20 }));
  assert.equal(p.state().zoom.s, 0.1);
});

test('panel: przeciaganie przesuwa, dwuklik i 0 wracaja do 100%, + i - skaluja', () => {
  const p = runPanelScript(undefined, false);
  p.view.handlers.pointerdown(ev({ clientX: 50, clientY: 50 }));
  p.view.handlers.pointermove(ev({ clientX: 80, clientY: 40, buttons: 1 }));
  p.view.handlers.pointerup(ev({}));
  assert.deepEqual(p.state().zoom, { s: 1, x: 30, y: -10 });
  p.view.handlers.pointermove(ev({ clientX: 500, clientY: 500 }));
  assert.deepEqual(p.state().zoom, { s: 1, x: 30, y: -10 }, 'bez przycisku nie przesuwa');
  p.win.handlers.keydown(ev({ key: '+' }));
  assert.equal(p.state().zoom.s, 1.25);
  p.win.handlers.keydown(ev({ key: '-' }));
  assert.ok(Math.abs(p.state().zoom.s - 1) < 1e-12);
  p.view.handlers.dblclick(ev({}));
  assert.deepEqual(p.state().zoom, { s: 1, x: 0, y: 0 });
  p.view.handlers.wheel(ev({ deltaY: -100, clientX: 0, clientY: 0 }));
  p.win.handlers.keydown(ev({ key: '0' }));
  assert.deepEqual(p.state().zoom, { s: 1, x: 0, y: 0 });
});

// Puszczenie przycisku poza webview (iframe) nie dociera jako pointerup; przeciaganie
// nie moze wtedy zostac wlaczone, bo kazdy ruch myszy przesuwalby plan zamiast
// pozwolic skalowac kolkiem.
test('panel: zgubione puszczenie przycisku nie zostawia wlaczonego przeciagania', () => {
  for (const lose of ['none', 'lostpointercapture', 'blur']) {
    const p = runPanelScript(undefined, false);
    p.view.handlers.wheel(ev({ deltaY: -300, clientX: 210, clientY: 170 })); // powyzej 100%
    p.view.handlers.pointerdown(ev({ clientX: 50, clientY: 50, buttons: 1 }));
    p.view.handlers.pointermove(ev({ clientX: 80, clientY: 40, buttons: 1 }));
    if (lose === 'lostpointercapture') p.view.handlers.lostpointercapture(ev({}));
    if (lose === 'blur') p.win.handlers.blur(ev({}));
    const afterDrag = p.state().zoom;
    // ruch bez wcisnietego przycisku, potem kolko w tym samym miejscu
    p.view.handlers.pointermove(ev({ clientX: 300, clientY: 200, buttons: 0 }));
    assert.deepEqual(p.state().zoom, afterDrag, `${lose}: ruch bez przycisku nie przesuwa`);
    p.view.handlers.wheel(ev({ deltaY: -100, clientX: 310, clientY: 220 }));
    const z = p.state().zoom;
    const k = z.s / afterDrag.s;
    assert.ok(k > 1, `${lose}: kolko skaluje`);
    assert.ok(Math.abs(z.x - (300 - (300 - afterDrag.x) * k)) < 1e-9, `${lose}: punkt pod kursorem zostaje (x)`);
    assert.ok(Math.abs(z.y - (200 - (200 - afterDrag.y) * k)) < 1e-9, `${lose}: punkt pod kursorem zostaje (y)`);
  }
});

// Domyslny arkusz webview VS Code ma `img, video { max-width: 100%; max-height: 100%; }`
// (workbench/contrib/webview/browser/pre/index.html). Bez zniesienia obu granic rysunek
// powyzej wysokosci widoku przestaje rosnac, a skalowanie wokol kursora tylko go przesuwa
// (niski panel dolny: zaraz powyzej 100%).
test('panel: styl rysunku znosi domyslne granice max-width i max-height z VS Code', () => {
  const html = logic.renderHtml({ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', warnings: [], error: null }, { nonce: 'n', title: 't' });
  const rule = /\.view img \{([^}]*)\}/.exec(html)[1];
  assert.match(rule, /max-width: none;/);
  assert.match(rule, /max-height: none;/);
});

test('panel: skala i rozwiniecie ostrzezen przezywaja odswiezenie', () => {
  const p = runPanelScript({ file: '/a/q.rql', zoom: { s: 2, x: 5, y: 6 }, warningsOpen: true }, true);
  assert.equal(p.img.style.width, '800px');
  assert.equal(p.img.style.left, '5px');
  assert.equal(p.warnings.open, true);
  p.warnings.open = false;
  p.warnings.handlers.toggle();
  assert.equal(p.state().warningsOpen, false);
  const q = runPanelScript(undefined, true);
  assert.equal(q.warnings.open, false, 'domyslnie zwiniete');
});

test('panel: inny plik zeruje skale, rozwiniecie ostrzezen zostaje', () => {
  const p = runPanelScript({ file: '/a/q.rql', zoom: { s: 3, x: 7, y: 8 }, warningsOpen: true }, true, '/b/inny.rql');
  assert.equal(p.img.style.width, '400px');
  assert.equal(p.img.style.left, '0px');
  assert.equal(p.warnings.open, true);
  assert.deepEqual(p.state(), { file: '/b/inny.rql', zoom: { s: 1, x: 0, y: 0 }, warningsOpen: true });
});

test('isPlanFile: tylko .rql na dysku', () => {
  assert.equal(logic.isPlanFile({ scheme: 'file', fsPath: '/a/query.rql' }), true);
  assert.equal(logic.isPlanFile({ scheme: 'file', fsPath: '/a/x.desc' }), false);
  assert.equal(logic.isPlanFile({ scheme: 'untitled', fsPath: 'Untitled-1.rql' }), false);
  assert.equal(logic.isPlanFile({ scheme: 'git', fsPath: '/a/query.rql' }), false);
  assert.equal(logic.isPlanFile(undefined), false);
});

test('HTML: blad bez rysunku i stan oczekiwania', () => {
  const e = logic.renderHtml({ svg: null, warnings: [], error: 'x' }, { nonce: 'n', title: 't' });
  assert.ok(!/<img/.test(e));
  assert.match(e, /role="alert"/);
  const p = logic.renderHtml({ svg: null, warnings: [], error: null }, { nonce: 'n', title: 't' });
  assert.match(p, /Rysowanie planu/);
  const w = logic.renderHtml({ svg: null, warnings: [], error: null }, { nonce: 'n', title: 't', placeholder: 'Otwórz <plik>' });
  assert.match(w, /Otwórz &lt;plik&gt;/);
  assert.ok(!/Rysowanie planu/.test(w));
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

test('przyciski: kolejnosc stanow kolorow i rodzaju rysunku', () => {
  assert.equal(logic.nextColors('auto'), 'light');
  assert.equal(logic.nextColors('light'), 'dark');
  assert.equal(logic.nextColors('dark'), 'auto');
  assert.equal(logic.nextColors(undefined), 'light', 'nieznana wartosc jak auto');
  assert.equal(logic.nextView('plan'), 'cards');
  assert.equal(logic.nextView('cards'), 'alphabet');
  assert.equal(logic.nextView('alphabet'), 'plan');
  assert.equal(logic.nextView('x'), 'cards', 'nieznana wartosc jak plan');
});

test('lista wariantow: wszystkie wartosci, biezace oznaczone', () => {
  const items = logic.variantItems({ colors: 'dark', view: 'alphabet', mono: true });
  const pick = items.filter((i) => !i.separator);
  assert.deepEqual(
    pick.map((i) => [i.key, i.value]),
    [['colors', 'auto'], ['colors', 'light'], ['colors', 'dark'], ['view', 'plan'], ['view', 'cards'], ['view', 'alphabet'], ['mono', false], ['mono', true]]
  );
  assert.deepEqual(pick.filter((i) => i.description).map((i) => [i.key, i.value]), [['colors', 'dark'], ['view', 'alphabet'], ['mono', true]]);
  assert.equal(items.filter((i) => i.separator).length, 3);
  const defaults = logic.variantItems({ colors: 'zle', view: undefined, mono: false }).filter((i) => i.description);
  assert.deepEqual(defaults.map((i) => [i.key, i.value]), [['colors', 'auto'], ['view', 'plan'], ['mono', false]]);
});

// Ewaluacja warunkow `when` z package.json w zakresie, ktorego uzywaja przyciski:
// `a && b`, `x == 'v'`, `x == v`, `x != 'v'`, `!x`, `x`.
function evalWhen(expr, ctx) {
  return expr.split('&&').every((term) => {
    const t = term.trim();
    let m = /^(\S+)\s*(==|!=)\s*(?:'([^']*)'|([\w.-]+))$/.exec(t);
    if (m) return (ctx[m[1]] === (m[3] !== undefined ? m[3] : m[4])) === (m[2] === '==');
    if (t.startsWith('!')) return !ctx[t.slice(1)];
    if (t === 'false') return false;
    return Boolean(ctx[t]);
  });
}

// Pasek tytulu karty edytora i pasek widoku w panelu: te same przyciski wariantu,
// a ostatni przenosi podglad w drugie miejsce.
const BAR_MENUS = [
  { menu: 'editor/title', here: { activeWebviewPanelId: 'rql.planPreview' }, elsewhere: { activeWebviewPanelId: 'markdown.preview' }, move: 'rql.preview.moveToPanel' },
  { menu: 'view/title', here: { view: 'rql.planView' }, elsewhere: { view: 'workbench.panel.output' }, move: 'rql.preview.moveToEditor' },
];

test('package.json: w kazdym stanie po jednym przycisku z grupy, tylko w podgladzie', () => {
  const pkg = require('../package.json');
  const declared = new Map(pkg.contributes.commands.map((c) => [c.command, c]));
  const palette = new Map(pkg.contributes.menus.commandPalette.map((m) => [m.command, m.when]));
  for (const bar of BAR_MENUS) {
    const buttons = pkg.contributes.menus[bar.menu];
    for (const b of buttons) {
      assert.ok(declared.has(b.command), b.command);
      assert.match(declared.get(b.command).icon, /^\$\([a-z-]+\)$/);
    }
    for (const colors of [undefined, 'auto', 'light', 'dark']) {
      for (const view of [undefined, 'plan', 'cards', 'alphabet']) {
        for (const mono of [undefined, false, true]) {
          for (const lang of ['pl', 'en']) {
            const ctx = Object.assign({
              'config.rql.preview.colors': colors,
              'config.rql.preview.view': view,
              'config.rql.preview.mono': mono,
              'rql.lang': lang,
            }, bar.here);
            const visible = buttons.filter((b) => evalWhen(b.when, ctx));
            const groups = visible.map((b) => b.group).sort();
            assert.deepEqual(groups, ['navigation@1', 'navigation@2', 'navigation@3', 'navigation@4', 'navigation@9'], `${bar.menu} ${JSON.stringify(ctx)}`);
            assert.equal(visible.find((b) => b.group === 'navigation@9').command, bar.move);
            assert.equal(visible.find((b) => b.group === 'navigation@4').command, lang === 'pl' ? 'rql.language.toEnglish' : 'rql.language.toPolish');
            const other = Object.assign({}, ctx, bar.elsewhere);
            assert.equal(buttons.filter((b) => evalWhen(b.when, other)).length, 0);
          }
        }
      }
    }
    // stan na ikonie zgadza sie z ustawieniem
    const shown = (ctx) => buttons.filter((b) => evalWhen(b.when, Object.assign({}, bar.here, ctx))).map((b) => b.command);
    assert.ok(shown({ 'config.rql.preview.colors': 'light' }).includes('rql.preview.colors.fromLight'));
    assert.ok(shown({ 'config.rql.preview.view': 'alphabet' }).includes('rql.preview.view.fromAlphabet'));
    assert.ok(shown({ 'config.rql.preview.mono': true }).includes('rql.preview.mono.disable'));
    // przyciski wariantu ukryte w palecie; przenosiny w palecie tylko w strone drugiego miejsca
    for (const b of buttons) if (b.command !== bar.move) assert.equal(palette.get(b.command), 'false');
  }
  assert.equal(palette.get('rql.preview.moveToPanel'), 'rql.planPreviewAvailable && !rql.planInPanel');
  assert.equal(palette.get('rql.preview.moveToEditor'), 'rql.planPreviewAvailable && rql.planInPanel');
  // kazde polecenie z package.json zarejestrowane w extension.js
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'extension.js'), 'utf8');
  for (const id of declared.keys()) assert.ok(source.includes(`'${id}'`), `${id} zarejestrowane`);
});

test('package.json: widok planu w panelu dolnym tylko po wybraniu tego miejsca', () => {
  const pkg = require('../package.json');
  const container = pkg.contributes.viewsContainers.panel.find((c) => c.id === 'rql-plan');
  assert.ok(container);
  const view = pkg.contributes.views['rql-plan'].find((v) => v.id === 'rql.planView');
  assert.equal(view.type, 'webview');
  assert.equal(evalWhen(view.when, { 'rql.planPreviewAvailable': true, 'rql.planInPanel': true }), true);
  assert.equal(evalWhen(view.when, { 'rql.planPreviewAvailable': true, 'rql.planInPanel': false }), false);
  assert.equal(evalWhen(view.when, { 'rql.planPreviewAvailable': false, 'rql.planInPanel': true }), false);
  const loc = pkg.contributes.configuration.properties['rql.preview.location'];
  assert.deepEqual(loc.enum, ['editor', 'panel']);
  assert.equal(loc.default, 'editor');
  const source = require('fs').readFileSync(require('path').join(__dirname, '..', 'extension.js'), 'utf8');
  assert.ok(source.includes("const VIEW_ID = 'rql.planView'"));
  assert.ok(source.includes("const IN_PANEL_KEY = 'rql.planInPanel'"));
});

const i18n = require('../lib/i18n');

test('i18n: kazdy tekst w obu jezykach, te same wstawki', () => {
  const pl = Object.keys(i18n.MESSAGES.pl).sort();
  assert.deepEqual(Object.keys(i18n.MESSAGES.en).sort(), pl);
  const slots = (text) => (text.match(/\{\w+\}/g) || []).sort();
  for (const key of pl) {
    assert.ok(i18n.MESSAGES.en[key].trim(), key);
    assert.deepEqual(slots(i18n.MESSAGES.en[key]), slots(i18n.MESSAGES.pl[key]), key);
  }
  // kazdy klucz uzyty w kodzie jest w slowniku
  const fs = require('fs');
  const pathMod = require('path');
  for (const f of ['extension.js', 'lib/preview-logic.js']) {
    const src = fs.readFileSync(pathMod.join(__dirname, '..', f), 'utf8');
    for (const m of src.matchAll(/\b(?:t\(lang|tr\(|i18n\.t\(currentLang\(\)),\s*'([\w.]+)'/g)) assert.ok(pl.includes(m[1]), `${f}: ${m[1]}`);
  }
});

test('i18n: auto idzie za jezykiem VS Code, wstawki i jezyk nieznany', () => {
  assert.equal(i18n.resolveLanguage('auto', 'pl'), 'pl');
  assert.equal(i18n.resolveLanguage('auto', 'PL-pl'), 'pl');
  assert.equal(i18n.resolveLanguage('auto', 'en-us'), 'en');
  assert.equal(i18n.resolveLanguage('auto', 'pt-br'), 'en', 'pt-br to nie polski');
  assert.equal(i18n.resolveLanguage(undefined, undefined), 'en');
  assert.equal(i18n.resolveLanguage('pl', 'en'), 'pl');
  assert.equal(i18n.resolveLanguage('en', 'pl'), 'en');
  assert.equal(i18n.t('en', 'failure.code', { code: 2 }), 'exit code 2');
  assert.equal(i18n.t('xx', 'failure.code', { code: 2 }), 'kod 2', 'nieznany jezyk = polski');
  assert.equal(i18n.t('en', 'brak.klucza'), 'brak.klucza');
});

test('i18n: komunikaty po angielsku z wykrywania, przebiegu, listy i HTML', async () => {
  const run = async (cmd) => (cmd === 'xretractor' ? { code: 0, stdout: '', stderr: '' } : { code: null, stdout: '', stderr: '', error: { code: 'ENOENT' } });
  const r = await logic.detect({ lang: 'en' }, run, 'linux');
  assert.match(r.reason, /^RQL: plan preview unavailable - xretractor is present but rql2svg is missing/);
  assert.match((await logic.detect({ lang: 'en' }, run, 'win32')).reason, /local Windows window/);
  assert.match(logic.interpretResult(null, { timedOut: true }, 'en').error, /exceeded the 30 s time limit/);
  assert.equal(logic.interpretResult(null, { code: 3, stdout: '', stderr: '' }, 'en').error, 'rql2svg ended: exit code 3');
  const labels = logic.variantItems({ lang: 'en', colors: 'light', view: 'plan', mono: false });
  assert.deepEqual(labels.filter((i) => i.separator).map((i) => i.label), ['Colors', 'Drawing kind', 'Accent colors']);
  assert.equal(labels.find((i) => i.description).description, 'current');
  const html = logic.renderHtml({ svg: '<svg xmlns="http://www.w3.org/2000/svg"/>', warnings: ['a'], error: null }, { nonce: 'n', title: 't', lang: 'en' });
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<summary>Check warnings \(1\)<\/summary>/);
  assert.match(html, /title="Wheel: zoom, drag: pan/);
  assert.match(logic.renderHtml({ svg: null, warnings: [], error: null }, { nonce: 'n', title: 't', lang: 'en' }), /Drawing the plan/);
});

test('package.json: kazdy %klucz% w package.nls.json i package.nls.pl.json', () => {
  const fs = require('fs');
  const pathMod = require('path');
  const text = fs.readFileSync(pathMod.join(__dirname, '..', 'package.json'), 'utf8');
  const used = [...new Set([...text.matchAll(/"%([\w.]+)%"/g)].map((m) => m[1]))].sort();
  assert.ok(used.length > 30);
  const en = require('../package.nls.json');
  const pl = require('../package.nls.pl.json');
  assert.deepEqual(Object.keys(en).sort(), used, 'package.nls.json');
  assert.deepEqual(Object.keys(pl).sort(), used, 'package.nls.pl.json');
  for (const k of used) assert.notEqual(en[k], pl[k], `${k}: tlumaczenie rozne od oryginalu`);
  assert.ok(!/[ąćęłńóśźż]/i.test(JSON.stringify(en)), 'package.nls.json bez polskich znakow');
  const lang = require('../package.json').contributes.configuration.properties['rql.language'];
  assert.deepEqual(lang.enum, ['auto', 'pl', 'en']);
  assert.equal(lang.default, 'auto');
});
