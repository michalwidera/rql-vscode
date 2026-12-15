'use strict';
// Teksty wypisywane przez rozszerzenie w trakcie dzialania (panel, kanal „RQL”,
// listy wyboru), po polsku i po angielsku; jezyk z ustawienia rql.language.
// Teksty z package.json (polecenia, przyciski, opisy ustawien) sa w package.nls.json
// (angielski, domyslny) i package.nls.pl.json; te VS Code wybiera tylko wedlug swojego
// jezyka wyswietlania, wiec rql.language ich nie przelacza. Testy: test/preview-logic.test.js.

const LANGUAGES = ['pl', 'en'];

const MESSAGES = {
  pl: {
    'detect.windows':
      'RQL: podgląd planu niedostępny w oknie lokalnym Windows - RetractorDB działa w Linuksie; otwórz folder w WSL (WSL: Connect to WSL) albo w kontenerze (Dev Containers) z zainstalowanym RetractorDB.',
    'detect.hintCheckXretractor': 'sprawdź rql.preview.xretractorPath',
    'detect.hintInstall': 'zainstaluj RetractorDB albo ustaw rql.preview.xretractorPath',
    'detect.xretractorFailed': 'RQL: podgląd planu niedostępny - xretractor ({xretractor}) nie odpowiada: {failure}; {hint}.',
    'detect.versionUnknown': 'nieznana',
    'detect.tooOld': 'RQL: podgląd planu niedostępny - rql2svg ({candidate}) w wersji {seen}, wymagana {min} lub nowsza; zaktualizuj RetractorDB.',
    'detect.available': 'RQL: podgląd planu dostępny - rql2svg {version} ({candidate}), xretractor ({xretractor}).',
    'detect.rql2svgFailed': 'RQL: podgląd planu niedostępny - rql2svg nie odpowiada ({tried}); sprawdź rql.preview.rql2svgPath.',
    'detect.rql2svgMissing':
      'RQL: podgląd planu niedostępny - xretractor jest, ale brak rql2svg ({tried}); zaktualizuj RetractorDB do {min} lub nowszej albo ustaw rql.preview.rql2svgPath.',
    'detect.error': 'RQL: podgląd planu niedostępny - błąd wykrywania: {message}',
    'failure.noResponse': 'brak odpowiedzi',
    'failure.code': 'kod {code}',
    'run.startFailed': 'Nie udało się uruchomić rql2svg: {error}',
    'run.timeout': 'rql2svg przekroczył limit czasu {seconds} s',
    'run.exited': 'rql2svg zakończył się: {status}',
    'variant.current': 'bieżący',
    'variant.colors': 'Kolory',
    'variant.view': 'Rodzaj rysunku',
    'variant.accent': 'Kolory akcentu',
    'colors.auto': 'według motywu VS Code',
    'colors.light': 'jasny',
    'colors.dark': 'ciemny',
    'view.plan': 'plan',
    'view.cards': 'karty pól i reguł',
    'view.alphabet': 'sam alfabet',
    'mono.off': 'z kolorami akcentu',
    'mono.on': 'mono (bez kolorów akcentu)',
    'html.zoomHint': 'Kółko: skala, przeciąganie: przesunięcie, dwuklik albo 0: 100%',
    'html.pending': 'Rysowanie planu…',
    'html.warnings': 'Ostrzeżenia kontroli ({count})',
    'preview.placeholder': 'Otwórz plik .rql, żeby zobaczyć jego plan.',
    'preview.notPlanFile': 'RQL: podgląd planu działa tylko dla pliku .rql na dysku.',
    'preview.detecting': 'RQL: podgląd planu niedostępny - wykrywanie w toku.',
    'preview.unavailable': 'Podgląd planu niedostępny.',
    'preview.viewFailed': 'RQL: nie udało się pokazać widoku planu: {message}',
    'settings.saveFailed': 'RQL: nie udało się zapisać {key}: {message}',
    'pick.variant': 'Wariant rysunku planu',
    'pick.language': 'Język tekstów rozszerzenia',
    'language.auto': 'według języka VS Code',
    'language.pl': 'polski',
    'language.en': 'angielski (English)',
  },
  en: {
    'detect.windows':
      'RQL: plan preview unavailable in a local Windows window - RetractorDB runs on Linux; open the folder in WSL (WSL: Connect to WSL) or in a container (Dev Containers) with RetractorDB installed.',
    'detect.hintCheckXretractor': 'check rql.preview.xretractorPath',
    'detect.hintInstall': 'install RetractorDB or set rql.preview.xretractorPath',
    'detect.xretractorFailed': 'RQL: plan preview unavailable - xretractor ({xretractor}) does not respond: {failure}; {hint}.',
    'detect.versionUnknown': 'unknown',
    'detect.tooOld': 'RQL: plan preview unavailable - rql2svg ({candidate}) is version {seen}, {min} or newer is required; update RetractorDB.',
    'detect.available': 'RQL: plan preview available - rql2svg {version} ({candidate}), xretractor ({xretractor}).',
    'detect.rql2svgFailed': 'RQL: plan preview unavailable - rql2svg does not respond ({tried}); check rql.preview.rql2svgPath.',
    'detect.rql2svgMissing':
      'RQL: plan preview unavailable - xretractor is present but rql2svg is missing ({tried}); update RetractorDB to {min} or newer, or set rql.preview.rql2svgPath.',
    'detect.error': 'RQL: plan preview unavailable - detection error: {message}',
    'failure.noResponse': 'no response',
    'failure.code': 'exit code {code}',
    'run.startFailed': 'Could not start rql2svg: {error}',
    'run.timeout': 'rql2svg exceeded the {seconds} s time limit',
    'run.exited': 'rql2svg ended: {status}',
    'variant.current': 'current',
    'variant.colors': 'Colors',
    'variant.view': 'Drawing kind',
    'variant.accent': 'Accent colors',
    'colors.auto': 'follow the VS Code theme',
    'colors.light': 'light',
    'colors.dark': 'dark',
    'view.plan': 'plan',
    'view.cards': 'field and rule cards',
    'view.alphabet': 'alphabet only',
    'mono.off': 'with accent colors',
    'mono.on': 'mono (no accent colors)',
    'html.zoomHint': 'Wheel: zoom, drag: pan, double-click or 0: 100%',
    'html.pending': 'Drawing the plan…',
    'html.warnings': 'Check warnings ({count})',
    'preview.placeholder': 'Open a .rql file to see its plan.',
    'preview.notPlanFile': 'RQL: the plan preview works only for a .rql file on disk.',
    'preview.detecting': 'RQL: plan preview unavailable - detection in progress.',
    'preview.unavailable': 'Plan preview unavailable.',
    'preview.viewFailed': 'RQL: could not show the plan view: {message}',
    'settings.saveFailed': 'RQL: could not save {key}: {message}',
    'pick.variant': 'Plan drawing variant',
    'pick.language': 'Language of the extension texts',
    'language.auto': 'follow the VS Code language',
    'language.pl': 'Polish (polski)',
    'language.en': 'English',
  },
};

// `auto` idzie za jezykiem wyswietlania VS Code (vscode.env.language, np. `pl`, `en-us`):
// polski dla `pl`, angielski dla kazdego innego.
function resolveLanguage(setting, uiLanguage) {
  if (LANGUAGES.includes(setting)) return setting;
  return /^pl(-|$)/i.test(String(uiLanguage || '')) ? 'pl' : 'en';
}

// Tekst `key` w jezyku `lang` (nieznany jezyk = polski) ze wstawkami `{nazwa}` z `params`.
function t(lang, key, params) {
  const table = MESSAGES[lang] || MESSAGES.pl;
  const text = table[key] !== undefined ? table[key] : MESSAGES.pl[key];
  if (text === undefined) return key;
  return text.replace(/\{(\w+)\}/g, (m, name) => (params && params[name] !== undefined ? String(params[name]) : m));
}

module.exports = { LANGUAGES, MESSAGES, resolveLanguage, t };
