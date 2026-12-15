# Change Log

All notable changes to the "rql" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [0.1.0]

- Podglad planu zapytania `.rql` jako SVG rysowany przez `rql2svg` (RetractorDB #680, #681). Polecenie `rql.showPlan` („RQL: Pokaż plan zapytania”) w menu `explorer/context`, `editor/context`, `editor/title/context` i w palecie poleceń, z warunkiem `resourceExtname == .rql && rql.planPreviewAvailable`. Jeden panel webview obok edytora na okno; idzie za aktywnym edytorem z plikiem `.rql` (tytul `Plan: <plik>.rql`, obserwator przenoszony na nowy plik, rysunek poprzedniego pliku nie zostaje na ekranie), a edytor innego typu zostawia ostatni plan. Obserwator tej jednej sciezki odswieza rysunek ok. 300 ms po zapisie na dysk, nowy przebieg przerywa poprzedni (SIGTERM, limit 30 s).
- Kody `rql2svg`: 0 - rysunek; 1 - rysunek i lista ostrzezen kontroli, domyslnie zwinieta (`<details>`); 2 - ostatni poprawny rysunek i pasek z bledem ze stderr.
- Przyciski w pasku tytulu podgladu (`editor/title`, `when: activeWebviewPanelId == 'rql.planPreview'`) z ikonami codicons: kolory `auto` -> `light` -> `dark` (`$(color-mode)`, `$(circle-large-outline)`, `$(circle-large-filled)`), mono (`$(symbol-color)`, `$(paintcan)`), rodzaj rysunku `plan` -> `cards` -> `alphabet` (`$(type-hierarchy)`, `$(credit-card)`, `$(case-sensitive)`). Jedno polecenie na stan, ikona z warunku `config.rql.preview.*`; zapis ustawienia tam, gdzie jest okreslone, inaczej w ustawieniach uzytkownika. Polecenie palety „RQL: Wariant podglądu planu…” z lista wyboru.
- Miejsce podgladu: ustawienie `rql.preview.location` (`editor` - karta obok edytora, domyslnie; `panel` - widok `rql.planView` „Plan” w kontenerze „Plan RQL” panelu dolnego, z warunkiem `rql.planPreviewAvailable && rql.planInPanel`). Przyciski `rql.preview.moveToPanel` (`$(layout-panel)`, ostatni w `editor/title`) i `rql.preview.moveToEditor` (`$(window)`, ostatni w `view/title`) zapisuja ustawienie; przyciski kolorow, mono i rodzaju rysunku maja kopie w `view/title` z warunkiem `view == rql.planView`. Stan podgladu (plik, rysunek, obserwator) przechodzi przy przenosinach bez nowego przebiegu `rql2svg`; widok mozna przeciagnac jak kazdy widok VS Code. Karta edytora nie daje sie przeciagnac do panelu dolnego (ograniczenie VS Code), stad widok `WebviewView`. Widok bez pliku `.rql` pokazuje zachete do otwarcia pliku (opcja `placeholder` w `renderHtml`).
- Jezyk polski i angielski: teksty z `package.json` jako `%klucze%` w `package.nls.json` (angielski, domyslny dla kazdego jezyka VS Code bez wlasnego pliku) i `package.nls.pl.json` (polski); VS Code wybiera je wedlug swojego jezyka wyswietlania. Teksty wypisywane w trakcie dzialania (panel, kanal „RQL”, listy wyboru, komunikaty wykrywania i bledow) sa w `lib/i18n.js` i ida za ustawieniem `rql.language` (`auto` - wedlug `vscode.env.language`, `pl`, `en`). Przycisk `$(globe)` w pasku podgladu (`rql.language.toEnglish` / `rql.language.toPolish`, klucz kontekstu `rql.lang`) i polecenie palety `rql.pickLanguage`. Zmiana jezyka przerysowuje panel i powtarza wykrywanie. Testy: kazdy klucz w obu jezykach z tymi samymi wstawkami, kazdy `%klucz%` w obu plikach nls.
- Naprawa skalowania kolkiem powyzej 100%: domyslny arkusz webview VS Code ma `img, video { max-width: 100%; max-height: 100%; }`, a styl rysunku znosil tylko `max-width`; rysunek wyzszy niz widok przestawal rosnac, a skalowanie wokol kursora tylko go przesuwalo (w niskim panelu dolnym zaraz powyzej 100%). Styl `.view img` ma teraz tez `max-height: none`. Dodatkowo przeciaganie konczy sie przy ruchu bez wcisnietego lewego przycisku, `lostpointercapture` i utracie fokusu okna, bo puszczenie przycisku poza webview nie dociera jako `pointerup`.
- Skalowanie rysunku kolkiem myszy wokol kursora (0,1x-20x), przesuwanie przeciaganiem, dwuklik albo `0` = 100%, `+` i `-`; skala, przesuniecie i rozwiniecie listy ostrzezen przezywaja odswiezenie (`setState`). Panel ma wlaczone skrypty tylko dla tego jednego skryptu z nonce (CSP `script-src 'nonce-...'`); SVG zostaje w `<img>` z `data:`, wiec jego skrypty sie nie wykonuja, `enableCommandUris: false`, `localResourceRoots: []`.
- Wykrywanie przy aktywacji i po zmianie ustawien: `xretractor -h` i `rql2svg --version` (co najmniej 0.1.15), bez `python3`, bo `rql2svg` jest samodzielnym programem (D46 w README narzedzia). Brak ktoregos daje jeden wiersz w kanale wyjscia „RQL”, bez okien bledow; w oknie lokalnym Windows rozszerzenie niczego nie uruchamia.
- Ustawienia `rql.preview.xretractorPath`, `rql.preview.rql2svgPath` (zakres `machine`), `rql.preview.view` (`plan`, `cards`, `alphabet`; jedno ustawienie, bo `rql2svg` odrzuca `--alphabet` z `--cards`), `rql.preview.colors` (`auto` - wedlug trybu VS Code, `light`, `dark` = `--invert`) i `rql.preview.mono` (`--mono`, laczy sie z jasnym i ciemnym).
- `extensionKind: ["workspace"]`: w WSL, kontenerach i przez SSH rozszerzenie dziala tam, gdzie leza pliki i `xretractor`. Aktywacja takze przez `workspaceContains:**/*.rql`, zeby menu w Eksploratorze bylo dostepne przed otwarciem pierwszego pliku `.rql`.
- Kod w `extension.js` i `lib/preview-logic.js` (CommonJS, bez zaleznosci npm); testy logiki: `node --test test/*.test.js`. `build.py` pakuje nowe pliki, ma typ zawartosci `.js`, `ExtensionKind` = `workspace` i przerywa budowanie, gdy brakuje pliku paczki.

## [0.0.11]

- Skroty z RetractorDB 2026-12-05: `BFILE`/`bfile` = `BINFILE` i `TFILE`/`tfile` = `TEXTFILE` maja zakres `keyword.rql`, a `INT` = `INTEGER` zakres `storage.type.rql` - w `DECLARE` i w jawnym typie `LET`/`VAR`. Typem jest tylko `INT` wielkimi literami: `int(...)` i `Int(...)` zostaja skrotem funkcji `to_integer` (`support.function.rql`), a `INT(...)` dostaje kolor typu, tak jak w lekserze, gdzie nie jest juz wywolaniem.
- Slowo kluczowe `LOOP`/`loop` w `DECLARE` (RetractorDB #659): zrodlo zawijane zawsze, takze przy `--until-eof`.
- Typ `RATIONAL`/`Rational` podswietlany w planie RQL (zakres `storage.type.rql`), nie tylko w deskryptorach: jawny typ zmiennej `VAR NAZWA : TYP = literal` (RetractorDB #546).
- Jawny typ w deklaracji `LET NAZWA : TYP = literal` i `VAR NAZWA : TYP = literal` (RetractorDB #546, #547): `:` ma zakres `keyword.operator.rql`, typ dozwolony w RQL (`INTEGER`, `UINT`, `FLOAT`, `DOUBLE`, `RATIONAL` w formie wielkimi literami lub z wielkiej litery) ma zakres `storage.type.rql`, a kazdy inny wyraz w tym miejscu (np. `STRING`, `BYTE`, `integer`) ma zakres `invalid.illegal.rql`.

## [0.0.10]

- Dodano slowa kluczowe `VAR`/`var` i `SET`/`set` dla zmiennych planu RetractorDB #531: nazwa w deklaracji `VAR NAZWA = wartosc` ma zakres `variable.other.readwrite.rql`, a `SET` w akcji `RULE ... DO SET ?NAZWA = wyrazenie` ma zakres `keyword.rql`.
- Odwolanie `?NAZWA` ma jeden zakres `variable.other.constant.rql` dla stalych `LET` i zmiennych `VAR` (wspolny znacznik `?`, decyzja D5 w #531); stala od zmiennej odroznia tylko zakres nazwy w deklaracji.

## [0.0.9]

- Dodano slowo kluczowe `LET`/`let` i stale nazwane RetractorDB #440: nazwa w deklaracji `LET NAZWA = wartosc` oraz odwolanie `?NAZWA` maja zakres `variable.other.constant.rql`.
- Samotne `?`, `?` ze spacja przed nazwa oraz `?` z nazwa niedozwolona w RQL (z `$` albo zaczynajaca sie od cyfry) maja zakres `invalid.illegal.rql`; `?` w napisie i komentarzu pozostaje napisem lub komentarzem.

## [0.0.8]

- Wydzielono `AND`, `OR` i `NOT` do zakresu `keyword.operator.logical.rql`, aby umozliwic osobny kolor operatorow logicznych.

## [0.0.7]

- Dodano `TIMEOUT` i osobny kontekst deskryptorow z `TYPE`, `REF`, `RETMEMORY` oraz `RATIONAL`.
- Poprawiono podswietlanie sciezek `REF "..."`, podwojonych apostrofow i zagniezdzonych komentarzy blokowych.
- Uzupelniono operatory i liczby, w tym `.5`, `5.` oraz tokeny z wykladnikiem `E`.
- Poprawiono komentarze `# ` w deskryptorach i identyfikatory zawierajace `$`.
- Agregatory przyrostkowe oznaczono jako przestarzale; usunieto `CACHE` i `NOCACHE` z listy slow kluczowych.
- Uaktualniono opis funkcji skalarnych i skladni komentarzy w README.

## [0.0.6]

- Rodzaje źródeł `DECLARE`: słowa kluczowe `BINFILE`, `TEXTFILE` i `DEVICE` (retractordb #346).
- `FILE` w `DECLARE` zaraz po interwale oznaczony zakresem `invalid.deprecated`; `FILE` w `SELECT` bez zmian.
- `DEVICE` i `TEXTSOURCE` usunięte z profili pamięci (nie są profilami `STORAGE`); `TEXTSOURCE` zostaje jako typ w plikach `.desc`.
- Initial release
