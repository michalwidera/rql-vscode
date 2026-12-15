'use strict';
// Podglad planu zapytania .rql jako SVG z rql2svg (#681). Logika bez `vscode`
// jest w lib/preview-logic.js; tu tylko wiazanie z API edytora.

const path = require('path');
const vscode = require('vscode');
const logic = require('./lib/preview-logic');

const CONTEXT_KEY = 'rql.planPreviewAvailable';
const REFRESH_DELAY_MS = 300;

let output = null;
let detection = { available: false };
let detectSeq = 0;
const previews = new Map(); // fsPath -> PlanPreview

function readSettings() {
  const c = vscode.workspace.getConfiguration('rql.preview');
  return {
    xretractorPath: String(c.get('xretractorPath', '') || '').trim(),
    rql2svgPath: String(c.get('rql2svgPath', '') || '').trim(),
    view: String(c.get('view', 'plan') || 'plan'),
    colors: String(c.get('colors', 'auto') || 'auto'),
    mono: Boolean(c.get('mono', false)),
  };
}

async function runDetection() {
  const seq = ++detectSeq;
  const settings = readSettings();
  const run = (cmd, args) => logic.runProcess(cmd, args, { timeoutMs: logic.DETECT_TIMEOUT_MS, env: process.env }).promise;
  let result;
  try {
    result = await logic.detect(settings, run);
  } catch (e) {
    result = { available: false, reason: `RQL: podgląd planu niedostępny - błąd wykrywania: ${e.message}` };
  }
  if (seq !== detectSeq) return; // nowsze wykrywanie w toku
  detection = result;
  output.appendLine(result.reason);
  await vscode.commands.executeCommand('setContext', CONTEXT_KEY, result.available);
  for (const p of previews.values()) p.refreshNow();
}

class PlanPreview {
  constructor(uri) {
    this.uri = uri;
    this.file = uri.fsPath;
    this.title = `Plan: ${path.basename(this.file)}`;
    this.state = { svg: null, warnings: [], error: null };
    this.current = null;
    this.runSeq = 0;
    this.timer = null;
    this.disposables = [];

    this.panel = vscode.window.createWebviewPanel(
      'rql.planPreview',
      this.title,
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: false, enableCommandUris: false, localResourceRoots: [] }
    );
    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);

    // Obserwator tej jednej sciezki: zapis z edytora i zmiana z zewnatrz.
    const dir = vscode.Uri.file(path.dirname(this.file));
    this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(dir, path.basename(this.file)));
    this.watcher.onDidChange(() => this.schedule(), null, this.disposables);
    this.watcher.onDidCreate(() => this.schedule(), null, this.disposables);
    this.watcher.onDidDelete(() => this.schedule(), null, this.disposables);
    this.disposables.push(this.watcher);

    this.render();
    this.refreshNow();
  }

  reveal() {
    this.panel.reveal(vscode.ViewColumn.Beside, true);
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refreshNow(), REFRESH_DELAY_MS);
  }

  refreshNow() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.current) this.current.cancel(); // nowy przebieg przerywa poprzedni
    const seq = ++this.runSeq;
    if (!detection.available) {
      this.current = null;
      this.state = Object.assign({}, this.state, { warnings: [], error: detection.reason || 'Podgląd planu niedostępny.' });
      this.render();
      return;
    }
    const settings = readSettings();
    const args = logic.buildArgs(this.file, {
      view: settings.view,
      colors: settings.colors,
      mono: settings.mono,
      themeKind: vscode.window.activeColorTheme.kind,
    });
    const run = logic.runProcess(detection.rql2svg, args, {
      cwd: path.dirname(this.file),
      env: logic.buildEnv(process.env, settings),
      timeoutMs: logic.RUN_TIMEOUT_MS,
    });
    this.current = run;
    run.promise.then((result) => {
      if (seq !== this.runSeq || this.disposed) return; // wynik przerwanego przebiegu
      this.current = null;
      this.state = logic.interpretResult(this.state, result);
      this.render();
    });
  }

  render() {
    if (this.disposed) return;
    this.panel.webview.html = logic.renderHtml(this.state, { nonce: logic.makeNonce(), title: this.title });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.timer);
    if (this.current) this.current.cancel();
    previews.delete(this.file);
    for (const d of this.disposables) d.dispose();
    this.disposables = [];
  }
}

function showPlan(uri) {
  if (!(uri instanceof vscode.Uri)) {
    const editor = vscode.window.activeTextEditor;
    uri = editor ? editor.document.uri : undefined;
  }
  if (!uri || uri.scheme !== 'file' || path.extname(uri.fsPath) !== '.rql') {
    output.appendLine('RQL: podgląd planu działa tylko dla pliku .rql na dysku.');
    return;
  }
  if (!detection.available) {
    output.appendLine(detection.reason || 'RQL: podgląd planu niedostępny - wykrywanie w toku.');
    return;
  }
  const existing = previews.get(uri.fsPath);
  if (existing) {
    existing.reveal();
    return;
  }
  previews.set(uri.fsPath, new PlanPreview(uri));
}

function activate(context) {
  output = vscode.window.createOutputChannel('RQL');
  context.subscriptions.push(output);
  context.subscriptions.push(vscode.commands.registerCommand('rql.showPlan', showPlan));
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('rql.preview.xretractorPath') || e.affectsConfiguration('rql.preview.rql2svgPath')) {
        runDetection();
      } else if (e.affectsConfiguration('rql.preview')) {
        for (const p of previews.values()) p.refreshNow();
      }
    })
  );
  context.subscriptions.push(
    vscode.window.onDidChangeActiveColorTheme(() => {
      if (readSettings().colors !== 'auto') return;
      for (const p of previews.values()) p.refreshNow();
    })
  );
  context.subscriptions.push({ dispose: () => [...previews.values()].forEach((p) => p.panel.dispose()) });
  runDetection();
}

function deactivate() {}

module.exports = { activate, deactivate };
