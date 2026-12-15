'use strict';
// Logika podgladu planu zapytania bez importu modulu `vscode` (#681):
// wykrywanie programow, argumenty i srodowisko rql2svg, uruchomienie procesu,
// interpretacja kodow wyjscia i HTML panelu. Testy: test/preview-logic.test.js.

const childProcess = require('child_process');
const crypto = require('crypto');
const path = require('path');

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

function describeFailure(result) {
  if (result.error) return result.error.code || result.error.message;
  if (result.timedOut) return 'brak odpowiedzi';
  return `kod ${result.code}`;
}

// Wykrywanie (R1, R2): `xretractor -h` i `rql2svg --version`, bez python3.
// `run(cmd, args)` zwraca obietnice wyniku jak runProcess(...).promise.
// RetractorDB nie dziala natywnie na Windows: tam rozszerzenie (extensionKind
// "workspace") ma dzialac po stronie WSL albo kontenera, a w oknie lokalnym
// Windows niczego nie uruchamia.
async function detect(settings, run, platform = process.platform) {
  if (platform === 'win32') {
    return {
      available: false,
      reason: 'RQL: podgląd planu niedostępny w oknie lokalnym Windows - RetractorDB działa w Linuksie; otwórz folder w WSL (WSL: Connect to WSL) albo w kontenerze (Dev Containers) z zainstalowanym RetractorDB.',
    };
  }
  const xretractor = xretractorCommand(settings);
  const xr = await run(xretractor, ['-h']);
  if (xr.error || xr.code !== 0) {
    const hint = settings.xretractorPath ? 'sprawdź rql.preview.xretractorPath' : 'zainstaluj RetractorDB albo ustaw rql.preview.xretractorPath';
    return {
      available: false,
      reason: `RQL: podgląd planu niedostępny - xretractor (${xretractor}) nie odpowiada: ${describeFailure(xr)}; ${hint}.`,
    };
  }
  const tried = [];
  for (const candidate of rql2svgCandidates(settings)) {
    const res = await run(candidate, ['--version']);
    if (res.error || res.code !== 0) {
      tried.push(`${candidate}: ${describeFailure(res)}`);
      continue;
    }
    const version = parseVersion(`${res.stdout}\n${res.stderr}`);
    if (!version || !versionAtLeast(version, MIN_RQL2SVG)) {
      const seen = version ? formatVersion(version) : 'nieznana';
      return {
        available: false,
        reason: `RQL: podgląd planu niedostępny - rql2svg (${candidate}) w wersji ${seen}, wymagana ${formatVersion(MIN_RQL2SVG)} lub nowsza; zaktualizuj RetractorDB.`,
      };
    }
    return {
      available: true,
      xretractor,
      rql2svg: candidate,
      version,
      reason: `RQL: podgląd planu dostępny - rql2svg ${formatVersion(version)} (${candidate}), xretractor (${xretractor}).`,
    };
  }
  if (settings.rql2svgPath) {
    return {
      available: false,
      reason: `RQL: podgląd planu niedostępny - rql2svg nie odpowiada (${tried.join('; ')}); sprawdź rql.preview.rql2svgPath.`,
    };
  }
  return {
    available: false,
    reason: `RQL: podgląd planu niedostępny - xretractor jest, ale brak rql2svg (${tried.join('; ')}); zaktualizuj RetractorDB do ${formatVersion(MIN_RQL2SVG)} lub nowszej albo ustaw rql.preview.rql2svgPath.`,
  };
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
function interpretResult(previous, result) {
  const lastSvg = previous ? previous.svg : null;
  const lines = stderrLines(result.stderr);
  if (result.error) {
    return { svg: lastSvg, warnings: [], error: `Nie udało się uruchomić rql2svg: ${result.error.code || result.error.message}` };
  }
  if (result.timedOut) {
    return { svg: lastSvg, warnings: [], error: `rql2svg przekroczył limit czasu ${RUN_TIMEOUT_MS / 1000} s` };
  }
  if ((result.code === 0 || result.code === 1) && /<svg[\s>]/.test(result.stdout)) {
    return { svg: result.stdout, warnings: result.code === 1 ? lines : [], error: null };
  }
  const detail = lines.length ? lines.join('\n') : `rql2svg zakończył się: ${result.signal || `kod ${result.code}`}`;
  return { svg: lastSvg, warnings: [], error: detail };
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function makeNonce() {
  return crypto.randomBytes(16).toString('base64');
}

// HTML panelu: SVG tylko jako <img> z data: (skrypty w SVG sie nie wykonuja),
// CSP bez skryptow, styl z nonce.
function renderHtml(state, options) {
  const nonce = options.nonce;
  const parts = [];
  if (state.error) {
    parts.push(`<div class="error" role="alert"><pre>${escapeHtml(state.error)}</pre></div>`);
  }
  if (state.svg) {
    const data = Buffer.from(state.svg, 'utf8').toString('base64');
    parts.push(`<div class="plan"><img alt="${escapeHtml(options.title)}" src="data:image/svg+xml;base64,${data}"></div>`);
  } else if (!state.error) {
    parts.push('<p class="pending">Rysowanie planu…</p>');
  }
  if (state.warnings && state.warnings.length) {
    const items = state.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('');
    parts.push(`<div class="warnings"><h2>Ostrzeżenia kontroli (${state.warnings.length})</h2><ul>${items}</ul></div>`);
  }
  return `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(options.title)}</title>
<style nonce="${nonce}">
body { padding: 8px; color: var(--vscode-foreground); font-family: var(--vscode-font-family); font-size: var(--vscode-font-size); }
.error { margin-bottom: 8px; padding: 6px 10px; border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100); background: var(--vscode-inputValidation-errorBackground, #5a1d1d); color: var(--vscode-errorForeground, inherit); }
.error pre { margin: 0; white-space: pre-wrap; font-family: var(--vscode-editor-font-family, monospace); }
.plan { overflow: auto; }
.plan img { display: block; max-width: none; }
.warnings h2 { font-size: 1em; margin: 12px 0 4px; }
.warnings ul { margin: 0; padding-left: 20px; font-family: var(--vscode-editor-font-family, monospace); }
.pending { opacity: 0.7; }
</style>
</head>
<body>
${parts.join('\n')}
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
  detect,
  isDark,
  viewFlag,
  buildArgs,
  buildEnv,
  runProcess,
  stderrLines,
  interpretResult,
  escapeHtml,
  makeNonce,
  renderHtml,
};
