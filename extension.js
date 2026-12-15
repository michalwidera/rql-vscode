'use strict';
// Podglad planu zapytania .rql jako SVG z rql2svg (#681). Logika bez `vscode`
// jest w lib/preview-logic.js; tu tylko wiazanie z API edytora.

const path = require('path');
const vscode = require('vscode');
const logic = require('./lib/preview-logic');
const i18n = require('./lib/i18n');

const CONTEXT_KEY = 'rql.planPreviewAvailable';
const IN_PANEL_KEY = 'rql.planInPanel';
const LANG_KEY = 'rql.lang';
const VIEW_ID = 'rql.planView';
const REFRESH_DELAY_MS = 300;

let output = null;
let detection = { available: false };
let detectSeq = 0;
let preview = null; // jedyny podglad w oknie
let planView = null; // rozwiazany widok VIEW_ID albo null
let pendingFile = null; // plik dla widoku, ktory VS Code jeszcze rozwiazuje

// Jezyk tekstow wypisywanych w trakcie dzialania: rql.language, `auto` = jezyk VS Code.
function currentLang() {
  return i18n.resolveLanguage(vscode.workspace.getConfiguration('rql').get('language', 'auto'), vscode.env.language);
}

function tr(key, params) {
  return i18n.t(currentLang(), key, params);
}

// `resource`: plik podgladu, zeby ustawienie folderu obszaru roboczego mialo pierwszenstwo.
function readSettings(resource) {
  const c = vscode.workspace.getConfiguration('rql.preview', resource);
  return {
    lang: currentLang(),
    xretractorPath: String(c.get('xretractorPath', '') || '').trim(),
    rql2svgPath: String(c.get('rql2svgPath', '') || '').trim(),
    view: String(c.get('view', 'plan') || 'plan'),
    colors: String(c.get('colors', 'auto') || 'auto'),
    mono: Boolean(c.get('mono', false)),
    location: c.get('location', 'editor') === 'panel' ? 'panel' : 'editor',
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
    result = { available: false, reason: tr('detect.error', { message: e.message }) };
  }
  if (seq !== detectSeq) return; // nowsze wykrywanie w toku
  detection = result;
  output.appendLine(result.reason);
  await vscode.commands.executeCommand('setContext', CONTEXT_KEY, result.available);
  if (preview) preview.refreshNow();
}

// Skrypt tylko do skalowania rysunku (ZOOM_SCRIPT z nonce); bez polecen z linkow i bez dostepu do plikow.
function webviewOptions() {
  return { enableScripts: true, enableCommandUris: false, localResourceRoots: [] };
}

// Powierzchnia podgladu w obszarze edytora: karta obok edytora. Zamkniecie karty
// przez czlowieka konczy podglad (onClosed); close() przy przenosinach nie konczy.
class EditorSurface {
  constructor(onClosed) {
    this.kind = 'editor';
    this.panel = vscode.window.createWebviewPanel(
      'rql.planPreview',
      'Plan',
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      webviewOptions()
    );
    this.webview = this.panel.webview;
    this.closeSub = this.panel.onDidDispose(onClosed);
  }

  setTitle(title) {
    this.panel.title = title;
  }

  reveal() {
    if (this.surface) this.surface.reveal();
  }

  close() {
    this.closeSub.dispose();
    this.panel.dispose();
  }
}

// Powierzchnia podgladu w widoku `rql.planView` (domyslnie panel dolny, czlowiek moze
// go przeciagnac). Widokiem zarzadza VS Code; znika, gdy warunek `when` przestaje byc
// spelniony (przenosiny do edytora), a jego koniec obsluguje resolvePlanView.
class ViewSurface {
  constructor(view) {
    this.kind = 'panel';
    this.view = view;
    this.webview = view.webview;
  }

  setTitle(title, fileName) {
    this.view.description = fileName;
  }

  reveal() {
    this.view.show(true);
  }

  close() {}
}

// Jedyny podglad w oknie. Pokazuje plan jednego pliku .rql i przelacza sie
// za aktywnym edytorem z plikiem .rql; edytor innego typu zostawia ostatni plan.
// Stan (plik, rysunek, obserwator) nie zalezy od powierzchni i przechodzi przy przenosinach.
class PlanPreview {
  constructor() {
    this.file = null;
    this.title = 'Plan';
    this.state = { svg: null, warnings: [], error: null };
    this.current = null;
    this.runSeq = 0;
    this.timer = null;
    this.watcher = null;
    this.watcherSubs = [];
    this.surface = null;
  }

  openEditor() {
    this.attach(new EditorSurface(() => this.dispose()));
  }

  openView(view) {
    this.attach(new ViewSurface(view));
  }

  attach(surface) {
    const old = this.surface;
    this.surface = surface;
    if (old) old.close();
    this.render();
  }

  reveal() {
    if (this.surface) this.surface.reveal();
  }

  // Przelaczenie panelu na inny plik: tytul, obserwator tej jednej sciezki,
  // nowy stan (rysunek innego pliku nie zostaje na ekranie) i przebieg od razu.
  setFile(file) {
    if (this.disposed || file === this.file) return;
    this.file = file;
    this.title = `Plan: ${path.basename(file)}`;
    this.state = { svg: null, warnings: [], error: null };
    this.watchFile(file);
    this.render();
    this.refreshNow();
  }

  watchFile(file) {
    this.unwatch();
    const dir = vscode.Uri.file(path.dirname(file));
    this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(dir, path.basename(file)));
    const schedule = () => this.schedule();
    this.watcherSubs = [this.watcher.onDidChange(schedule), this.watcher.onDidCreate(schedule), this.watcher.onDidDelete(schedule)];
  }

  unwatch() {
    for (const d of this.watcherSubs) d.dispose();
    this.watcherSubs = [];
    if (this.watcher) this.watcher.dispose();
    this.watcher = null;
  }

  schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refreshNow(), REFRESH_DELAY_MS);
  }

  refreshNow() {
    clearTimeout(this.timer);
    this.timer = null;
    if (this.current) this.current.cancel(); // nowy przebieg przerywa poprzedni
    this.current = null;
    const seq = ++this.runSeq;
    if (this.disposed || !this.file) return;
    if (!detection.available) {
      this.state = Object.assign({}, this.state, { warnings: [], error: detection.reason || tr('preview.unavailable') });
      this.render();
      return;
    }
    const file = this.file;
    const settings = readSettings(vscode.Uri.file(file));
    const args = logic.buildArgs(file, {
      view: settings.view,
      colors: settings.colors,
      mono: settings.mono,
      themeKind: vscode.window.activeColorTheme.kind,
    });
    const run = logic.runProcess(detection.rql2svg, args, {
      cwd: path.dirname(file),
      env: logic.buildEnv(process.env, settings),
      timeoutMs: logic.RUN_TIMEOUT_MS,
    });
    this.current = run;
    run.promise.then((result) => {
      if (seq !== this.runSeq || this.disposed || file !== this.file) return; // wynik przerwanego przebiegu
      this.current = null;
      this.state = logic.interpretResult(this.state, result, currentLang());
      this.render();
    });
  }

  render() {
    if (this.disposed || !this.surface) return;
    this.surface.setTitle(this.title, this.file ? path.basename(this.file) : '');
    this.surface.webview.html = logic.renderHtml(this.state, {
      lang: currentLang(),
      nonce: logic.makeNonce(),
      title: this.title,
      file: this.file || '',
      placeholder: this.file ? undefined : tr('preview.placeholder'),
    });
  }

  // Koniec podgladu razem z jego powierzchnia (wylaczenie rozszerzenia).
  close() {
    const surface = this.surface;
    this.dispose();
    if (surface) surface.close();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.timer);
    if (this.current) this.current.cancel();
    this.unwatch();
    if (preview === this) preview = null;
  }
}

function activeRqlFile() {
  const editor = vscode.window.activeTextEditor;
  return editor && logic.isPlanFile(editor.document.uri) ? editor.document.uri.fsPath : null;
}

function showPlan(uri) {
  if (!(uri instanceof vscode.Uri)) {
    const editor = vscode.window.activeTextEditor;
    uri = editor ? editor.document.uri : undefined;
  }
  if (!logic.isPlanFile(uri)) {
    output.appendLine(tr('preview.notPlanFile'));
    return;
  }
  if (!detection.available) {
    output.appendLine(detection.reason || tr('preview.detecting'));
    return;
  }
  if (readSettings().location === 'panel') {
    if (preview && preview.surface && preview.surface.kind === 'panel') {
      preview.setFile(uri.fsPath);
      preview.reveal();
    } else {
      pendingFile = uri.fsPath;
      revealPlanView(); // resolvePlanView podejmie pendingFile
    }
    return;
  }
  if (preview) preview.reveal();
  else {
    preview = new PlanPreview();
    preview.openEditor();
  }
  preview.setFile(uri.fsPath);
}

// Pokazanie widoku; nierozwiazany widok VS Code rozwiazuje przez resolvePlanView.
async function revealPlanView() {
  if (planView) {
    planView.show(true);
    return;
  }
  try {
    await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
  } catch (e) {
    output.appendLine(tr('preview.viewFailed', { message: e.message }));
  }
}

// Widok VIEW_ID staje sie widoczny (pierwszy raz albo po ponownym pojawieniu sie).
// Przy podgladzie w edytorze przejmuje jego stan, inaczej zaczyna od pliku z polecenia
// albo z aktywnego edytora .rql.
function resolvePlanView(view) {
  planView = view;
  view.webview.options = webviewOptions();
  view.onDidDispose(() => {
    if (planView === view) planView = null;
    if (preview && preview.surface && preview.surface.view === view) preview.dispose();
  });
  if (!preview) preview = new PlanPreview();
  const file = pendingFile || (preview.file ? null : activeRqlFile());
  pendingFile = null;
  preview.openView(view);
  if (file) preview.setFile(file);
}

// Miejsce podgladu z ustawienia rql.preview.location: karta edytora albo widok.
// Do edytora: nowa karta przejmuje stan, zanim warunek widoku zgasnie i VS Code go usunie.
// Do panelu: najpierw warunek widoku, potem przejecie stanu przez widok.
async function applyLocation() {
  const inPanel = readSettings().location === 'panel';
  if (!inPanel && preview && preview.surface && preview.surface.kind === 'panel') {
    preview.openEditor();
  }
  await vscode.commands.executeCommand('setContext', IN_PANEL_KEY, inPanel);
  if (inPanel && preview && preview.surface && preview.surface.kind === 'editor') {
    if (planView) {
      preview.openView(planView);
      planView.show(true);
    } else {
      revealPlanView();
    }
  }
}

function previewResource() {
  return preview && preview.file ? vscode.Uri.file(preview.file) : undefined;
}

// Zapis ustawienia tam, gdzie jest okreslone (folder, obszar roboczy), inaczej
// w ustawieniach uzytkownika; ustawienie obszaru roboczego nie zaslania klikniecia.
async function updateSetting(section, key, value) {
  const c = vscode.workspace.getConfiguration(section, previewResource());
  const i = c.inspect(key) || {};
  let target = vscode.ConfigurationTarget.Global;
  if (i.workspaceFolderValue !== undefined) target = vscode.ConfigurationTarget.WorkspaceFolder;
  else if (i.workspaceValue !== undefined) target = vscode.ConfigurationTarget.Workspace;
  try {
    await c.update(key, value, target);
  } catch (e) {
    output.appendLine(tr('settings.saveFailed', { key: `${section}.${key}`, message: e.message }));
  }
}

function updatePreviewSetting(key, value) {
  return updateSetting('rql.preview', key, value);
}

function cycleColors() {
  return updatePreviewSetting('colors', logic.nextColors(readSettings(previewResource()).colors));
}

function cycleView() {
  return updatePreviewSetting('view', logic.nextView(readSettings(previewResource()).view));
}

function moveToPanel() {
  return updatePreviewSetting('location', 'panel');
}

function moveToEditor() {
  return updatePreviewSetting('location', 'editor');
}

function toggleMono() {
  return updatePreviewSetting('mono', !readSettings(previewResource()).mono);
}

async function pickVariant() {
  const items = logic.variantItems(readSettings(previewResource())).map((it) =>
    it.separator ? { label: it.label, kind: vscode.QuickPickItemKind.Separator } : it
  );
  const picked = await vscode.window.showQuickPick(items, { placeHolder: tr('pick.variant') });
  if (picked && picked.key) await updatePreviewSetting(picked.key, picked.value);
}

// Przelacznik PL|EN w pasku podgladu: jawny jezyk przeciwny do biezacego.
function setLanguage(lang) {
  return updateSetting('rql', 'language', lang);
}

async function pickLanguage() {
  const setting = vscode.workspace.getConfiguration('rql').get('language', 'auto');
  const items = ['auto', 'pl', 'en'].map((value) => ({
    label: tr(`language.${value}`),
    description: value === setting ? i18n.t(currentLang(), 'variant.current') : undefined,
    value,
  }));
  const picked = await vscode.window.showQuickPick(items, { placeHolder: tr('pick.language') });
  if (picked) await setLanguage(picked.value);
}

// Zmiana jezyka: klucz kontekstu dla przyciskow, przerysowanie panelu (takze bez pliku)
// i ponowne wykrywanie, zeby komunikat w kanale „RQL” byl w nowym jezyku.
async function applyLanguage() {
  await vscode.commands.executeCommand('setContext', LANG_KEY, currentLang());
  if (preview) preview.render();
}

// Panel idzie za aktywnym edytorem z plikiem .rql.
function followEditor(editor) {
  if (!preview || !editor) return;
  const uri = editor.document.uri;
  if (logic.isPlanFile(uri)) preview.setFile(uri.fsPath);
}

function activate(context) {
  output = vscode.window.createOutputChannel('RQL');
  context.subscriptions.push(output);
  context.subscriptions.push(vscode.commands.registerCommand('rql.showPlan', showPlan));
  // Przyciski w pasku tytulu podgladu: jedno polecenie na stan (inna ikona), to samo dzialanie.
  for (const id of ['rql.preview.colors.fromAuto', 'rql.preview.colors.fromLight', 'rql.preview.colors.fromDark']) {
    context.subscriptions.push(vscode.commands.registerCommand(id, cycleColors));
  }
  for (const id of ['rql.preview.view.fromPlan', 'rql.preview.view.fromCards', 'rql.preview.view.fromAlphabet']) {
    context.subscriptions.push(vscode.commands.registerCommand(id, cycleView));
  }
  for (const id of ['rql.preview.mono.enable', 'rql.preview.mono.disable']) {
    context.subscriptions.push(vscode.commands.registerCommand(id, toggleMono));
  }
  context.subscriptions.push(vscode.commands.registerCommand('rql.preview.pickVariant', pickVariant));
  context.subscriptions.push(vscode.commands.registerCommand('rql.preview.moveToPanel', moveToPanel));
  context.subscriptions.push(vscode.commands.registerCommand('rql.preview.moveToEditor', moveToEditor));
  context.subscriptions.push(vscode.commands.registerCommand('rql.language.toEnglish', () => setLanguage('en')));
  context.subscriptions.push(vscode.commands.registerCommand('rql.language.toPolish', () => setLanguage('pl')));
  context.subscriptions.push(vscode.commands.registerCommand('rql.pickLanguage', pickLanguage));
  context.subscriptions.push(vscode.window.registerWebviewViewProvider(VIEW_ID, { resolveWebviewView: resolvePlanView }));
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('rql.language')) {
        applyLanguage().then(runDetection);
      } else if (e.affectsConfiguration('rql.preview.xretractorPath') || e.affectsConfiguration('rql.preview.rql2svgPath')) {
        runDetection();
      } else if (e.affectsConfiguration('rql.preview.location')) {
        applyLocation();
      } else if (e.affectsConfiguration('rql.preview')) {
        if (preview) preview.refreshNow();
      }
    })
  );
  context.subscriptions.push(
    vscode.window.onDidChangeActiveColorTheme(() => {
      if (readSettings(previewResource()).colors !== 'auto') return;
      if (preview) preview.refreshNow();
    })
  );
  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(followEditor));
  context.subscriptions.push({ dispose: () => preview && preview.close() });
  applyLanguage();
  applyLocation();
  runDetection();
}

function deactivate() {}

module.exports = { activate, deactivate };
