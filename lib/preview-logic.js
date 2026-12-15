'use strict';
// Logika podgladu planu zapytania bez importu modulu `vscode` (#681):
// wykrywanie programow, argumenty i srodowisko rql2svg, uruchomienie procesu,
// interpretacja kodow wyjscia i HTML panelu. Testy: test/preview-logic.test.js.

const childProcess = require('child_process');
const crypto = require('crypto');
const path = require('path');
const { t } = require('./i18n');

const MIN_RQL2SVG = [0, 1, 15];
const RUN_TIMEOUT_MS = 30000;
const DETECT_TIMEOUT_MS = 10000;
// Po SIGTERM proces ma czas na sprzatniecie katalogu _MEI* w $TMPDIR;
// SIGKILL dopiero, gdy nie zakonczy sie sam.
const KILL_GRACE_MS = 5000;

// Wartosci vscode.ColorThemeKind.
const THEME_LIGHT = 1;
const THEME_DARK = 2;
const THEME_HIGH_CONTRAST = 3;
const THEME_HIGH_CONTRAST_LIGHT = 4;

function parseVersion(text) {
  const m = /rql2svg\s+(\d+)\.(\d+)\.(\d+)/.exec(text || '');
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function versionAtLeast(version, minimum) {
  for (let i = 0; i < minimum.length; i++) {
    if (version[i] !== minimum[i]) return version[i] > minimum[i];
  }
  return true;
}

function formatVersion(version) {
  return version.join('.');
}

// Kandydaci na rql2svg (R4): ustawienie, potem sasiad xretractor z ustawienia,
// potem PATH. Jawne ustawienie nie ma zastepstwa - jego blad ma byc widoczny.
function rql2svgCandidates(settings) {
  if (settings.rql2svgPath) return [settings.rql2svgPath];
  const list = [];
  if (settings.xretractorPath) {
    list.push(path.join(path.dirname(settings.xretractorPath), 'rql2svg'));
  }
  list.push('rql2svg');
  return list;
}

function xretractorCommand(settings) {
  return settings.xretractorPath || 'xretractor';
}

function describeFailure(result, lang) {
  if (result.error) return result.error.code || result.error.message;
  if (result.timedOut) return t(lang, 'failure.noResponse');
  return t(lang, 'failure.code', { code: result.code });
}

// Wykrywanie (R1, R2): `xretractor -h` i `rql2svg --version`, bez python3.
// `run(cmd, args)` zwraca obietnice wyniku jak runProcess(...).promise.
// RetractorDB nie dziala natywnie na Windows: tam rozszerzenie (extensionKind
// "workspace") ma dzialac po stronie WSL albo kontenera, a w oknie lokalnym
// Windows niczego nie uruchamia. Jezyk komunikatow: settings.lang (domyslnie polski).
async function detect(settings, run, platform = process.platform) {
  const lang = settings.lang;
  if (platform === 'win32') {
    return { available: false, reason: t(lang, 'detect.windows') };
  }
  const xretractor = xretractorCommand(settings);
  const xr = await run(xretractor, ['-h']);
  if (xr.error || xr.code !== 0) {
    const hint = t(lang, settings.xretractorPath ? 'detect.hintCheckXretractor' : 'detect.hintInstall');
    return {
      available: false,
      reason: t(lang, 'detect.xretractorFailed', { xretractor, failure: describeFailure(xr, lang), hint }),
    };
  }
  const tried = [];
  for (const candidate of rql2svgCandidates(settings)) {
    const res = await run(candidate, ['--version']);
    if (res.error || res.code !== 0) {
      tried.push(`${candidate}: ${describeFailure(res, lang)}`);
      continue;
    }
    const version = parseVersion(`${res.stdout}\n${res.stderr}`);
    if (!version || !versionAtLeast(version, MIN_RQL2SVG)) {
      const seen = version ? formatVersion(version) : t(lang, 'detect.versionUnknown');
      return {
        available: false,
        reason: t(lang, 'detect.tooOld', { candidate, seen, min: formatVersion(MIN_RQL2SVG) }),
      };
    }
    return {
      available: true,
      xretractor,
      rql2svg: candidate,
      version,
      reason: t(lang, 'detect.available', { version: formatVersion(version), candidate, xretractor }),
    };
  }
  if (settings.rql2svgPath) {
    return {
      available: false,
      reason: t(lang, 'detect.rql2svgFailed', { tried: tried.join('; ') }),
    };
  }
  return {
    available: false,
    reason: t(lang, 'detect.rql2svgMissing', { tried: tried.join('; '), min: formatVersion(MIN_RQL2SVG) }),
  };
}

// Plik planu: tylko .rql na dysku (schemat file); .desc ma ten sam jezyk, ale nie ma planu.
function isPlanFile(uri) {
  return Boolean(uri) && uri.scheme === 'file' && path.extname(uri.fsPath || '') === '.rql';
}

// Wariant jasny albo ciemny (--invert); `auto` idzie za trybem VS Code.
function isDark(colors, themeKind) {
  if (colors === 'dark') return true;
  if (colors === 'light') return false;
  return themeKind === THEME_DARK || themeKind === THEME_HIGH_CONTRAST;
}

// Rodzaj rysunku: plan pelny, z kartami (--cards) albo sam alfabet (--alphabet).
// Jedno ustawienie zamiast dwoch przelacznikow, bo rql2svg odrzuca --alphabet z --cards.
function viewFlag(view) {
  if (view === 'cards') return '--cards';
  if (view === 'alphabet') return '--alphabet';
  return null;
}

// Przyciski w pasku tytulu podgladu przechodza kolejno przez wartosci ustawien;
// wartosc nieznana liczy sie jak domyslna.
const COLORS_CYCLE = ['auto', 'light', 'dark'];
const VIEW_CYCLE = ['plan', 'cards', 'alphabet'];

function nextInCycle(cycle, value) {
  const i = Math.max(0, cycle.indexOf(value)); // nieznana wartosc = pierwsza (domyslna)
  return cycle[(i + 1) % cycle.length];
}

function nextColors(colors) {
  return nextInCycle(COLORS_CYCLE, colors);
}

function nextView(view) {
  return nextInCycle(VIEW_CYCLE, view);
}

// Pozycje listy „RQL: Wariant podglądu…”: separator i wartosci kazdego ustawienia,
// biezaca wartosc oznaczona. `key` i `value` mowia, co zapisac po wyborze.
// Jezyk etykiet: settings.lang (domyslnie polski).
function variantItems(settings) {
  const lang = settings.lang;
  const items = [];
  const mark = (on) => (on ? t(lang, 'variant.current') : undefined);
  const colors = COLORS_CYCLE.includes(settings.colors) ? settings.colors : 'auto';
  const view = VIEW_CYCLE.includes(settings.view) ? settings.view : 'plan';
  items.push({ separator: true, label: t(lang, 'variant.colors') });
  for (const v of COLORS_CYCLE) items.push({ label: t(lang, `colors.${v}`), description: mark(v === colors), key: 'colors', value: v });
  items.push({ separator: true, label: t(lang, 'variant.view') });
  for (const v of VIEW_CYCLE) items.push({ label: t(lang, `view.${v}`), description: mark(v === view), key: 'view', value: v });
  items.push({ separator: true, label: t(lang, 'variant.accent') });
  items.push({ label: t(lang, 'mono.off'), description: mark(!settings.mono), key: 'mono', value: false });
  items.push({ label: t(lang, 'mono.on'), description: mark(Boolean(settings.mono)), key: 'mono', value: true });
  return items;
}

function buildArgs(file, options) {
  const args = [file, '--outfile', '-'];
  const view = viewFlag(options.view);
  if (view) args.push(view);
  if (isDark(options.colors, options.themeKind)) args.push('--invert');
  if (options.mono) args.push('--mono');
  return args;
}

// Sciezka xretractor z ustawienia trafia do rql2svg przez RQL2SVG_XRETRACTOR.
function buildEnv(baseEnv, settings) {
  const env = Object.assign({}, baseEnv);
  if (settings.xretractorPath) env.RQL2SVG_XRETRACTOR = settings.xretractorPath;
  return env;
}

// Uruchomienie bez powloki, argumenty jako tablica. Zwraca { promise, cancel };
// obietnica nigdy nie jest odrzucana. Przerwanie i limit czasu wysylaja SIGTERM (R5).
function runProcess(cmd, args, options = {}) {
  const timeoutMs = options.timeoutMs || RUN_TIMEOUT_MS;
  let child;
  let settled = false;
  let timedOut = false;
  let cancelled = false;
  let timer = null;
  let killTimer = null;
  let resolveFn;
  const promise = new Promise((resolve) => {
    resolveFn = resolve;
  });

  function finish(result) {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    clearTimeout(killTimer);
    resolveFn(Object.assign({ timedOut, cancelled }, result));
  }

  function terminate() {
    if (!child || settled) return;
    try {
      child.kill('SIGTERM');
    } catch (_) {
      // proces juz zakonczony
    }
    killTimer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch (_) {
        // proces juz zakonczony
      }
    }, KILL_GRACE_MS);
  }

  try {
    child = childProcess.spawn(cmd, args, {
      cwd: options.cwd,
      env: options.env,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    finish({ code: null, signal: null, stdout: '', stderr: '', error });
    return { promise, cancel() {} };
  }

  const out = [];
  const err = [];
  child.stdout.on('data', (d) => out.push(d));
  child.stderr.on('data', (d) => err.push(d));
  child.on('error', (error) => finish({ code: null, signal: null, stdout: '', stderr: Buffer.concat(err).toString('utf8'), error }));
  child.on('close', (code, signal) =>
    finish({ code, signal, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), error: null })
  );
  timer = setTimeout(() => {
    timedOut = true;
    terminate();
  }, timeoutMs);

  return {
    promise,
    cancel() {
      cancelled = true;
      terminate();
    },
  };
}

// Wiersz kroju na stderr jest informacja, nie ostrzezeniem.
function stderrLines(stderr) {
  return (stderr || '')
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l && !/^rql2svg: font '/.test(l));
}

// Stan panelu po przebiegu: kod 0 - rysunek; 1 - rysunek i ostrzezenia;
// 2, inny kod, limit czasu, brak programu - poprzedni rysunek i pasek bledu.
// Jezyk komunikatu bledu: `lang` (domyslnie polski); stderr rql2svg zostaje bez zmian.
function interpretResult(previous, result, lang) {
  const lastSvg = previous ? previous.svg : null;
  const lines = stderrLines(result.stderr);
  if (result.error) {
    return { svg: lastSvg, warnings: [], error: t(lang, 'run.startFailed', { error: result.error.code || result.error.message }) };
  }
  if (result.timedOut) {
    return { svg: lastSvg, warnings: [], error: t(lang, 'run.timeout', { seconds: RUN_TIMEOUT_MS / 1000 }) };
  }
  if ((result.code === 0 || result.code === 1) && /<svg[\s>]/.test(result.stdout)) {
    return { svg: result.stdout, warnings: result.code === 1 ? lines : [], error: null };
  }
  const status = result.signal || t(lang, 'failure.code', { code: result.code });
  const detail = lines.length ? lines.join('\n') : t(lang, 'run.exited', { status });
  return { svg: lastSvg, warnings: [], error: detail };
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function makeNonce() {
  return crypto.randomBytes(16).toString('base64');
}

// Skalowanie i przesuwanie rysunku w panelu: kolko myszy skaluje wokol kursora,
// przeciaganie przesuwa, dwuklik albo `0` wraca do 100%, `+` i `-` skaluja.
// Rysunek zmienia rozmiar (width/height), a nie jest skalowany transformacja,
// wiec SVG zostaje ostre. Skala i rozwiniecie listy ostrzezen (domyslnie
// zwinietej) przezywaja odswiezenie panelu (setState); po przelaczeniu panelu
// na inny plik (data-file) skala wraca do 100%, a rozwiniecie listy zostaje.
const ZOOM_SCRIPT = `(function () {
  const api = acquireVsCodeApi();
  const saved = api.getState() || {};
  const file = (document.body && document.body.dataset && document.body.dataset.file) || '';
  let st = Object.assign({ s: 1, x: 0, y: 0 }, saved.file === file ? saved.zoom || {} : {});
  let warningsOpen = Boolean(saved.warningsOpen);
  function save() {
    api.setState({ file: file, zoom: st, warningsOpen: warningsOpen });
  }
  const warnings = document.getElementById('warnings');
  if (warnings) {
    warnings.open = warningsOpen;
    warnings.addEventListener('toggle', function () {
      warningsOpen = warnings.open;
      save();
    });
  }
  const view = document.getElementById('view');
  const img = document.getElementById('plan');
  if (!view || !img) return;
  const MIN = 0.1;
  const MAX = 20;
  function apply() {
    img.style.width = img.naturalWidth * st.s + 'px';
    img.style.height = img.naturalHeight * st.s + 'px';
    img.style.left = st.x + 'px';
    img.style.top = st.y + 'px';
    save();
  }
  function zoomAt(factor, cx, cy) {
    const s = Math.min(MAX, Math.max(MIN, st.s * factor));
    const k = s / st.s;
    st = { s: s, x: cx - (cx - st.x) * k, y: cy - (cy - st.y) * k };
    apply();
  }
  function reset() {
    st = { s: 1, x: 0, y: 0 };
    apply();
  }
  view.addEventListener('wheel', function (e) {
    e.preventDefault();
    const r = view.getBoundingClientRect();
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? r.height : 1;
    zoomAt(Math.exp(-e.deltaY * unit * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
  let drag = null;
  view.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    e.preventDefault();
    drag = { px: e.clientX, py: e.clientY, x: st.x, y: st.y };
    view.setPointerCapture(e.pointerId);
    view.classList.add('drag');
  });
  // Puszczenie przycisku poza webview nie dociera jako pointerup: ruch bez wcisnietego
  // lewego przycisku konczy przeciaganie, zamiast przesuwac plan przy kazdym ruchu myszy.
  view.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!(e.buttons & 1)) {
      end();
      return;
    }
    st = { s: st.s, x: drag.x + e.clientX - drag.px, y: drag.y + e.clientY - drag.py };
    apply();
  });
  function end() {
    drag = null;
    view.classList.remove('drag');
  }
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('lostpointercapture', end);
  window.addEventListener('blur', end);
  view.addEventListener('dblclick', reset);
  window.addEventListener('keydown', function (e) {
    const r = view.getBoundingClientRect();
    if (e.key === '0') reset();
    else if (e.key === '+' || e.key === '=') zoomAt(1.25, r.width / 2, r.height / 2);
    else if (e.key === '-') zoomAt(0.8, r.width / 2, r.height / 2);
  });
  if (img.complete && img.naturalWidth) apply();
  else img.addEventListener('load', apply);
})();`;

// HTML panelu: SVG tylko jako <img> z data: (skrypty w SVG sie nie wykonuja).
// Jedynym skryptem jest ZOOM_SCRIPT z nonce; CSP nie dopuszcza innych skryptow
// ani zrodel poza data: dla obrazu, a styl tez wymaga nonce.
function renderHtml(state, options) {
  const nonce = options.nonce;
  const lang = options.lang === 'en' ? 'en' : 'pl';
  const parts = [];
  if (state.error) {
    parts.push(`<div class="error" role="alert"><pre>${escapeHtml(state.error)}</pre></div>`);
  }
  if (state.svg) {
    const data = Buffer.from(state.svg, 'utf8').toString('base64');
    parts.push(
      `<div class="view" id="view" title="${escapeHtml(t(lang, 'html.zoomHint'))}"><img id="plan" draggable="false" alt="${escapeHtml(options.title)}" src="data:image/svg+xml;base64,${data}"></div>`
    );
  } else if (!state.error) {
    parts.push(`<p class="pending">${escapeHtml(options.placeholder || t(lang, 'html.pending'))}</p>`);
  }
  if (state.warnings && state.warnings.length) {
    const items = state.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    parts.push(`<details class="warnings" id="warnings"><summary>${escapeHtml(t(lang, 'html.warnings', { count: state.warnings.length }))}</summary><ul>${items}</ul></details>`);
  }
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(options.title)}</title>
<style nonce="${nonce}">
html, body { height: 100%; margin: 0; }
body { box-sizing: border-box; display: flex; flex-direction: column; padding: 8px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
.error { flex: none; margin-bottom: 8px; padding: 6px 10px; border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100); background: var(--vscode-inputValidation-errorBackground, #5a1d1d); color: var(--vscode-errorForeground, inherit); }
.error pre { margin: 0; white-space: pre-wrap; font-family: var(--vscode-editor-font-family, monospace); }
.view { flex: 1 1 auto; position: relative; min-height: 120px; overflow: hidden; cursor: grab; touch-action: none; }
.view.drag { cursor: grabbing; }
.view img { position: absolute; left: 0; top: 0; max-width: none; max-height: none; user-select: none; -webkit-user-drag: none; }
.warnings { flex: none; max-height: 30vh; overflow: auto; }
.warnings summary { margin: 8px 0 4px; cursor: pointer; font-weight: bold; }
.warnings ul { margin: 0; padding-left: 20px; font-family: var(--vscode-editor-font-family, monospace); }
.pending { opacity: 0.7; }
</style>
</head>
<body data-file="${escapeHtml(options.file || '')}">
${parts.join('\n')}
<script nonce="${nonce}">
${ZOOM_SCRIPT}
</script>
</body>
</html>`;
}

module.exports = {
  MIN_RQL2SVG,
  RUN_TIMEOUT_MS,
  DETECT_TIMEOUT_MS,
  THEME_LIGHT,
  THEME_DARK,
  THEME_HIGH_CONTRAST,
  THEME_HIGH_CONTRAST_LIGHT,
  parseVersion,
  versionAtLeast,
  rql2svgCandidates,
  isPlanFile,
  detect,
  isDark,
  viewFlag,
  nextColors,
  nextView,
  variantItems,
  buildArgs,
  buildEnv,
  runProcess,
  stderrLines,
  interpretResult,
  escapeHtml,
  makeNonce,
  renderHtml,
};
