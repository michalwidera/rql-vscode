# RQL Code HighLight

Rozszerzenie VS Code dodające podświetlanie składni dla języka zapytań **RQL** (RetractorDB Query Language) używanego przez silnik bazy danych [RetractorDB](https://github.com/michalwidera/retractordb).

## Funkcje

Rozszerzenie obsługuje pliki `.rql` oraz `.desc` i podświetla:

| Kategoria | Przykłady |
|---|---|
| Słowa kluczowe | `SELECT`, `DECLARE`, `RULE`, `FROM`, `STREAM`, `WHEN`, `DO`, `DUMP` |
| Rodzaje źródeł `DECLARE` | `BINFILE` (skrót `BFILE`), `TEXTFILE` (skrót `TFILE`), `DEVICE`, opcje `TIMEOUT` i `LOOP` |
| Formy przestarzałe | `FILE` w `DECLARE` zaraz po interwale oraz agregatory przyrostkowe (`s.min`, `s.max`, `s.avg`, `s.sumc`) - zakres `invalid.deprecated` |
| Dyrektywy kompilatora | `STORAGE`, `ROTATION`, `SUBSTRAT` |
| Stałe nazwane | `LET` jako słowo kluczowe; nazwa w deklaracji `LET NAZWA = wartość` i odwołanie `?NAZWA` - zakres `variable.other.constant.rql` |
| Zmienne planu | `VAR` i `SET` jako słowa kluczowe; nazwa w deklaracji `VAR NAZWA = wartość` - zakres `variable.other.readwrite.rql`; odwołanie `?NAZWA`, także po `DO SET`, ma ten sam zakres co odwołanie do stałej |
| Błędne odwołania do stałej lub zmiennej | samotne `?`, `? NAZWA` ze spacją, `?A$B`, `?1` - zakres `invalid.illegal.rql` |
| Operatory logiczne | `AND`, `OR`, `NOT` - osobny zakres `keyword.operator.logical.rql` |
| Pozostałe operatory | `=`, `!=`, `<`, `<=`, `>`, `>=`, `+`, `-`, `*`, `/`, `~`, `^`, `#`, `&`, `%`, `@`, `$`, `:` |
| Typy danych | `INTEGER` (skrót `INT`, tylko wielkimi literami - `int` i `Int` to skrót funkcji `to_integer`), `FLOAT`, `DOUBLE`, `STRING`, `BYTE`, `CHAR`, `UINT`, `RATIONAL` (w planie tylko w adnotacji `VAR NAZWA : RATIONAL = ...`, w deskryptorach jako typ pola) |
| Polecenia deskryptorów | `TYPE`, `REF`, `RETENTION`, `RETMEMORY` wewnątrz `{ ... }` |
| Profile pamięci | `MEMORY`, `DIRECT`, `POSIX`, `POSIXSHD`, `GENERIC` (oraz typ `TEXTSOURCE` w plikach `.desc`) |
| Agregatory | `MIN`, `MAX`, `AVG`, `SUMC` |
| Funkcje wbudowane | `Sqrt`, `Ceil`, `Floor`, `Abs`, `round`, `trunc`, `sin`, `cos`, `exp`, `tan`, `log`, `log2`, `isnull`, `null2zero`, `IsZero`, `IsNonZero`, `Length`, `to_integer`, `to_float`, `to_double`, `to_string`; skróty `int`, `float`, `real`, `str` |

Dodatkowo obsługiwane są:

- komentarze liniowe `//`; w RQL komentarzem `#` jest cały wiersz, którego pierwszym niebiałym znakiem jest `#`, a w deskryptorach `# ` może zaczynać komentarz także po poleceniu
- zagnieżdżone komentarze blokowe `/* ... */`
- napisy RQL `'...'` z podwojonym apostrofem `''` oraz ścieżki deskryptorów `REF "..."`
- liczby całkowite i tokeny zmiennoprzecinkowe, w tym `.5`, `5.` i zapis z wykładnikiem `E`; podświetlanie tokenu nie oznacza, że parser dopuszcza go w każdym miejscu
- identyfikatory zawierające `$` bez kolorowania ich fragmentów jako słów kluczowych lub liczb
- odwołania do stałych i zmiennych w każdym miejscu, np. `src@(?STEP, ?WIDTH)`, `src[?LAST-$]`, `-?OFFSET`; `?` wewnątrz napisu lub komentarza pozostaje częścią napisu lub komentarza
- automatyczne zamykanie nawiasów `()`, `[]`, `{}`
- automatyczne zamykanie cudzysłowów `'...'`

## Podgląd planu zapytania

Polecenie **„RQL: Pokaż plan zapytania”** rysuje plan zapytania z pliku `.rql` jako SVG w panelu obok edytora. Jest w menu kontekstowym pliku w Eksploratorze, w menu kontekstowym edytora, w menu karty edytora i w palecie poleceń. Panel podglądu jest jeden na okno i ma tytuł `Plan: <plik>.rql`. Idzie za aktywnym edytorem: po przejściu do innego pliku `.rql` (karta, podział okna, `Ctrl+Tab`) pokazuje plan tego pliku, a edytor innego typu (np. `.desc`) zostawia ostatni plan. Polecenie wywołane na pliku w Eksploratorze przełącza panel na ten plik. Po zmianie pliku skala wraca do 100%.

Rysunek tworzy polecenie `rql2svg`, instalowane razem z `xretractor` w RetractorDB 0.1.15 i nowszych. Panel pokazuje plik zapisany na dysku: odświeża się ok. 300 ms po zapisie w edytorze albo po zmianie pliku z zewnątrz, a nowy przebieg przerywa poprzedni. Niezapisane zmiany w edytorze nie trafiają do rysunku.

| Wynik `rql2svg` | Panel |
|---|---|
| kod 0 | rysunek planu |
| kod 1 | rysunek i pod nim zwinięta lista „Ostrzeżenia kontroli (N)”, rozwijana kliknięciem |
| kod 2, limit 30 s, brak programu | ostatni poprawny rysunek i nad nim pasek z błędem (np. błąd składni w trakcie edycji); poprawka pliku usuwa pasek |

**Przyciski w prawym górnym rogu podglądu** (pasek tytułu karty „Plan: …”, widoczne tylko przy aktywnym podglądzie) zmieniają ustawienia `rql.preview.*`, a ikona pokazuje bieżący stan:

| Przycisk | Kliknięcie | Ikony |
|---|---|---|
| Kolory | według motywu VS Code → jasny → ciemny → według motywu | półkole (według motywu), puste koło (jasny), pełne koło (ciemny) |
| Kolory akcentu | z kolorami ↔ mono | paleta (z kolorami), wiadro farby (mono) |
| Rodzaj rysunku | plan → karty pól i reguł → sam alfabet → plan | hierarchia (plan), karta (karty), `Aa` (alfabet) |
| Język PL\|EN | polski ↔ angielski | glob (stan w podpowiedzi przycisku) |

Ustawienie zmienia się tam, gdzie jest określone (obszar roboczy), a jeśli nigdzie - w ustawieniach użytkownika. W palecie poleceń to samo daje „RQL: Wariant podglądu planu…”.

**Miejsce podglądu: karta edytora albo panel dolny.** Domyślnie podgląd jest kartą obok edytora. Ostatni przycisk w pasku tytułu karty (ikona układu z panelem dolnym, „Przenieś podgląd planu do panelu dolnego”) przenosi go do widoku „Plan” w panelu dolnym, obok Terminal, Problems i Output. Nazwa pliku jest wtedy obok tytułu widoku, a te same przyciski kolorów, mono i rodzaju rysunku są w pasku widoku. Ostatni przycisk widoku (ikona okna, „Przenieś podgląd planu do edytora”) przywraca kartę. Przyciski zapisują ustawienie `rql.preview.location` (`editor` albo `panel`), więc miejsce zostaje zapamiętane; to samo dają polecenia palety i zmiana ustawienia ręcznie. Widok w panelu dolnym idzie za aktywnym edytorem `.rql` tak samo jak karta, a dodatkowo można go przeciągnąć za nagłówek na pasek boczny albo drugi pasek boczny, jak każdy widok VS Code. Karty edytora VS Code nie pozwala przeciągnąć do panelu dolnego, dlatego służy do tego przycisk. Po przeniesieniu skala wraca do 100%. Widok w panelu jest widoczny tylko wtedy, gdy wybrano to miejsce i podgląd jest dostępny.

**Język (PL|EN).** Ustawienie `rql.language` (`auto`, `pl`, `en`, domyślnie `auto`) wybiera język tekstów, które rozszerzenie wypisuje w trakcie działania: panel podglądu, komunikaty w kanale wyjścia „RQL” i listy wyboru. `auto` daje polski przy polskim języku VS Code i angielski przy każdym innym. Przycisk z globem w pasku podglądu przełącza polski ↔ angielski, a polecenie palety „RQL: Język tekstów rozszerzenia…” pozwala wrócić do `auto`. Nazwy poleceń, podpowiedzi przycisków i opisy ustawień VS Code wybiera tylko według swojego języka wyświetlania (`Configure Display Language`), więc ustawienie ich nie zmienia: przy angielskim VS Code są po angielsku, przy polskim (polska paczka językowa) po polsku. Ostrzeżenia i błędy `rql2svg` i `xretractor` są w języku tych programów.

**Obsługa rysunku myszą i klawiaturą.** Kółko myszy skaluje rysunek wokół kursora (od 0,1× do 20×), przeciąganie lewym przyciskiem go przesuwa, a dwuklik albo klawisz `0` wraca do 100%; klawisze `+` i `-` też skalują. Rysunek zmienia rozmiar zamiast być powiększany jak obraz, więc zostaje ostry. Skala, przesunięcie i rozwinięcie listy ostrzeżeń zostają po odświeżeniu panelu.

**Warunek dostępności.** Przy aktywacji i po zmianie ustawień ścieżek rozszerzenie sprawdza `xretractor -h` i `rql2svg --version` (co najmniej 0.1.15). Gdy czegoś brakuje, polecenie i pozycje menu się nie pokazują, kolorowanie składni działa jak dotąd, a przyczyna trafia jednym wierszem do kanału wyjścia **RQL** (`View` → `Output` → `RQL`), bez okien błędów. Starszy RetractorDB bez `rql2svg` daje wiersz z prośbą o aktualizację. Python nie jest potrzebny: `rql2svg` jest samodzielnym programem.

**Windows, WSL i kontenery.** RetractorDB działa w Linuksie (natywnie albo w WSL2), nie w Windows. Rozszerzenie jest typu `workspace`, więc w oknie VS Code połączonym z WSL (`WSL: Connect to WSL`), z kontenerem (Dev Containers) albo przez SSH działa po tamtej stronie i uruchamia `xretractor` i `rql2svg` z tamtego systemu. Rozszerzenie trzeba zainstalować w tym środowisku (w panelu rozszerzeń: `Install in WSL: ...` albo `Install in Dev Container: ...`), a kontener musi mieć zainstalowany RetractorDB. W oknie lokalnym Windows podgląd jest niedostępny i rozszerzenie niczego nie uruchamia. Starszą kopię rozszerzenia (0.0.x) zainstalowaną lokalnie w Windows trzeba odinstalować (panel rozszerzeń, `@installed rql`, sekcja **Local - Installed**): przy tym samym identyfikatorze VS Code uruchamia kopię lokalną, a kopia 0.1.0 w WSL lub kontenerze jest wtedy pomijana - kolorowanie działa, ale podglądu nie ma. Po odinstalowaniu kopii lokalnej zainstaluj 0.1.0 w WSL lub kontenerze ponownie, jeśli zniknęła.

### Ustawienia

| Ustawienie | Domyślnie | Znaczenie |
|---|---|---|
| `rql.preview.xretractorPath` | puste (`xretractor` z `PATH`) | ścieżka do `xretractor`; trafia do `rql2svg` przez zmienną `RQL2SVG_XRETRACTOR` |
| `rql.preview.rql2svgPath` | puste | ścieżka do `rql2svg`; puste: `rql2svg` z katalogu `xretractor` z poprzedniego ustawienia, potem z `PATH` |
| `rql.preview.view` | `plan` | rodzaj rysunku: `plan` - plan przepływu ze stanem, O/W i literami portów; `cards` - z kartami pól i reguł (`--cards`); `alphabet` - sam alfabet przepływu (`--alphabet`) |
| `rql.preview.colors` | `auto` | `auto` - według trybu VS Code: ciemny (`--invert`, biel na czarnej płycie) przy ciemnym motywie i ciemnym wysokim kontraście, jasny przy jasnym motywie i jasnym wysokim kontraście, z przerysowaniem po zmianie motywu; `light`, `dark` - zawsze ten wariant |
| `rql.preview.mono` | `false` | rysunek bez kolorów akcentu (`--mono`); łączy się z wariantem jasnym i ciemnym oraz z każdym rodzajem rysunku |

VS Code uruchomiony z pulpitu często nie ma `~/.local/bin` w `PATH`; wtedy wystarczy ustawić `rql.preview.xretractorPath` na `~/.local/bin/xretractor` podane pełną ścieżką, a `rql2svg` zostanie znalezione obok. Ustawienia ścieżek mają zakres `machine`: obowiązują tylko w ustawieniach użytkownika lub zdalnej maszyny, więc plik `.vscode/settings.json` w otwartym folderze nie może wskazać innego programu do uruchomienia. Zmiana ustawień działa bez przeładowania okna.

**Bezpieczeństwo panelu.** SVG trafia do panelu jako obraz `<img src="data:image/svg+xml;base64,...">`, więc skrypty w SVG się nie wykonują. Jedynym skryptem panelu jest skrypt rozszerzenia do skalowania i przesuwania, dopuszczony polityką CSP `default-src 'none'; img-src data:; script-src 'nonce-...'` z jednorazowym nonce; panel nie ma poleceń w linkach ani dostępu do plików. Programy są uruchamiane bez powłoki, z argumentami jako tablica.

## Wymagania

- Visual Studio Code w wersji **1.81.0** lub nowszej
- dla podglądu planu (opcjonalnie): RetractorDB 0.1.15 lub nowszy z poleceniami `xretractor` i `rql2svg`, w Linuksie albo w WSL2 lub kontenerze (zob. [Podgląd planu zapytania](#podgląd-planu-zapytania))

## Instalacja

### Metoda 1 — z pliku `.vsix` (zalecana)

1. Pobierz plik `rql-<wersja>.vsix` z sekcji [Releases](../../releases) tego repozytorium.

2. Otwórz VS Code i przejdź do panelu rozszerzeń:
   - skrót: `Ctrl+Shift+X` (Windows/Linux) lub `Cmd+Shift+X` (macOS)

3. Kliknij ikonę `...` (menu kontekstowe) w prawym górnym rogu panelu rozszerzeń i wybierz:
   ```
   Install from VSIX...
   ```

4. Wskaż pobrany plik `.vsix` i potwierdź instalację.

5. Przeładuj okno VS Code (`Ctrl+Shift+P` → `Developer: Reload Window`).

### Metoda 2 — instalacja z linii poleceń

Jeśli masz zainstalowany interfejs `code` w PATH:

```bash
code --install-extension rql-<wersja>.vsix
```

### Metoda 3 — budowanie ze źródeł

**Wariant A — przez `vsce`** (wymaga Node.js v16+ i npm; nie działa w WSL jeśli npm pochodzi z Windows):

```bash
git clone https://github.com/michalwidera/rql-vscode.git
cd rql-vscode
npm install -g @vscode/vsce
vsce package
code --install-extension rql-*.vsix
```

**Wariant B — przez Python 3** (działa wszędzie, bez zależności):

```bash
git clone https://github.com/michalwidera/rql-vscode.git
cd rql-vscode
python3 build.py
code --install-extension rql-*.vsix
```

Skrypt `build.py` jest dołączony do repozytorium i tworzy poprawne archiwum `.vsix` bez żadnych zewnętrznych narzędzi.

### Metoda 4 — tryb deweloperski (bez pakowania)

Aby edytować i testować rozszerzenie bez budowania paczki:

1. Sklonuj repozytorium do katalogu `~/.vscode/extensions/`:
   ```bash
   git clone https://github.com/michalwidera/rql-vscode.git \
       ~/.vscode/extensions/rql-vscode
   ```

2. Przeładuj VS Code (`Ctrl+Shift+P` → `Developer: Reload Window`).

## Weryfikacja instalacji

Otwórz dowolny plik z rozszerzeniem `.rql` lub `.desc`. W prawym dolnym rogu paska stanu VS Code powinno pojawić się `RQL`. Składnia powinna być kolorowana zgodnie z kategorią tokenów.

Jeśli kolorowanie nie działa, upewnij się że wybrany motyw kolorystyczny obsługuje zakresy TextMate (`keyword`, `type`, `comment`, `string`, `constant`).

## Kolory w jasnym i ciemnym motywie

Od wersji **0.0.8** operatory logiczne `AND`, `OR` i `NOT` mają osobny zakres TextMate. Można dzięki temu nadać im kolor różny od poleceń i typów danych. Napisy w apostrofach oraz ścieżki deskryptorów w cudzysłowach także mają własne zakresy. Od wersji **0.0.9** osobny zakres mają również stałe nazwane `LET` i `?NAZWA`, a od wersji **0.0.10** nazwa w deklaracji zmiennej `VAR`.

Gramatyka klasyfikuje tokeny, a konkretne kolory wybiera motyw lub ustawienia VS Code. Wartości `color` w `rql.iro` nie ustawiają kolorów w VS Code. Poniższa paleta wymaga dodania konfiguracji do `settings.json`; instalacja rozszerzenia sama jej nie włącza.

| Kategoria | Zakres TextMate | Jasny motyw | Ciemny motyw |
|---|---|---|---|
| Polecenia, np. `SELECT`, `DECLARE` | `keyword.rql` | `#A31515` - ciemnoczerwony | `#F48771` - jasnoczerwony |
| Typy, np. `INTEGER`, `BYTE`, `STRING` | `storage.type.rql` | `#006B75` - ciemny turkus | `#4EC9B0` - jasny turkus |
| Operatory logiczne `AND`, `OR`, `NOT` | `keyword.operator.logical.rql` | `#795E00` - ochra | `#DCDCAA` - jasnożółty |
| Napisy `'...'` oraz ścieżki `REF "..."` | `string.quoted.single.rql`, `string.quoted.double.rql` | `#7A3E9D` - ciemnofioletowy | `#CE9FF2` - jasnofioletowy |
| Stałe nazwane: nazwa po `LET` i `?NAZWA` | `variable.other.constant.rql` | `#0451A5` - ciemnoniebieski | `#4FC1FF` - jasnoniebieski |
| Zmienne planu: nazwa po `VAR` | `variable.other.readwrite.rql` | `#A0007A` - ciemnoróżowy | `#FF8AD8` - jasnoróżowy |

Paletę sprawdzono dla `Light 2026`, `Dark 2026`, `Light Modern`, `Dark Modern`, `Light+` i `Dark+`. Kontrast wszystkich sześciu kategorii względem tła edytora tych motywów przekracza 6:1. Ciemny turkus w jasnym motywie zastępuje jaskrawy `#33FFFF`, który jest słabo widoczny na białym tle.

Otwórz **Preferences: Open User Settings (JSON)** i dodaj poniższą konfigurację. W WSL można użyć **Preferences: Open Remote Settings (JSON)**. Jeśli `editor.tokenColorCustomizations` już istnieje, połącz wpisy z obecną konfiguracją.

```json
{
  "editor.tokenColorCustomizations": {
    "[*Light*][*light*]": {
      "textMateRules": [
        {
          "scope": "keyword.rql",
          "settings": { "foreground": "#A31515" }
        },
        {
          "scope": "storage.type.rql",
          "settings": { "foreground": "#006B75" }
        },
        {
          "scope": "keyword.operator.logical.rql",
          "settings": { "foreground": "#795E00" }
        },
        {
          "scope": ["string.quoted.single.rql", "string.quoted.double.rql"],
          "settings": { "foreground": "#7A3E9D" }
        },
        {
          "scope": "variable.other.constant.rql",
          "settings": { "foreground": "#0451A5" }
        },
        {
          "scope": "variable.other.readwrite.rql",
          "settings": { "foreground": "#A0007A" }
        }
      ]
    },
    "[*Dark*][*dark*][Monokai][Monokai Dimmed][Abyss][Red][Tomorrow Night Blue][Default High Contrast]": {
      "textMateRules": [
        {
          "scope": "keyword.rql",
          "settings": { "foreground": "#F48771" }
        },
        {
          "scope": "storage.type.rql",
          "settings": { "foreground": "#4EC9B0" }
        },
        {
          "scope": "keyword.operator.logical.rql",
          "settings": { "foreground": "#DCDCAA" }
        },
        {
          "scope": ["string.quoted.single.rql", "string.quoted.double.rql"],
          "settings": { "foreground": "#CE9FF2" }
        },
        {
          "scope": "variable.other.constant.rql",
          "settings": { "foreground": "#4FC1FF" }
        },
        {
          "scope": "variable.other.readwrite.rql",
          "settings": { "foreground": "#FF8AD8" }
        }
      ]
    }
  }
}
```

Reguły wybierają paletę według nazwy motywu: `Light` lub `light` dla jasnej i `Dark` lub `dark` dla ciemnej. Dodatkowo wymieniono kilka ciemnych motywów bez tych słów w nazwie. Motywy niepasujące do żadnego wpisu zachowują własną paletę; aby zastosować powyższe kolory, dopisz ich nazwę w odpowiedniej grupie. Kolory zmieniają się wraz z wyborem pasującego motywu, bez ponownego budowania rozszerzenia. Szczegóły opisuje [dokumentacja konfiguracji motywów VS Code](https://code.visualstudio.com/docs/configure/themes#_editor-syntax-highlighting).

Zakres `invalid.illegal.rql` dla błędnych odwołań `?` koloruje sam motyw - większość motywów wyróżnia go bez dodatkowej konfiguracji.

Kolorowanie napisów, np. `'dane.txt'`, dotyczy literałów tekstowych. Nazwy pól zadeklarowanych jako `STRING` nadal mają zakres `variable.other.rql`, tak jak pozostałe identyfikatory. Rozróżnianie ich według typu wymagałoby dodania analizy semantycznej do rozszerzenia.

## Aktualizacja gramatyki

Gramatyka jest utrzymywana w pliku `syntaxes/rql.iro` (format [Iro](https://eeyo.io/iro/)) i synchronizowana z `RQL.g4` oraz `DESC.g4` projektu RetractorDB. Nazwy funkcji skalarnych pochodzą z `src/include/rqlFunctions.hpp`. Wygenerowany plik `syntaxes/rql.tmLanaguage` jest gotowy do użycia bez dodatkowych kroków. Deskryptory mają osobny kontekst podświetlania wewnątrz `{ ... }`.

Aby przeregenerować `tmLanguage` po zmianie `rql.iro`:

```bash
./build.sh install-iro   # instalacja gotowego wydania CLI
./build.sh compile-iro   # eksport syntaxes/rql.iro do syntaxes/rql.tmLanaguage
```

`compile-iro` szuka polecenia `iro` w `PATH`, a następnie w katalogu instalatora (`IRO_INSTALL_DIR`, domyślnie `~/.local/bin`). Sprawdza wynik kompilacji przed zastąpieniem używanej gramatyki. W razie braku CLI wskazuje polecenie instalacji.

Alternatywnie można wkleić plik do [Iro online](https://eeyo.io/iro/), wybrać eksport **TextMate** i zapisać wynik jako `syntaxes/rql.tmLanaguage`.

## Znane problemy

- Podgląd planu pokazuje plik zapisany na dysku, nie niezapisaną zawartość edytora, i działa tylko dla plików lokalnych (schemat `file`) z rozszerzeniem `.rql`.
- Nazwa pliku gramatyki (`rql.tmLanaguage`) zawiera literówkę — zachowana dla zgodności wstecznej z `package.json`.
- Oznaczanie przestarzałego `DECLARE ... FILE` wymaga interwału i `FILE` w tym samym fizycznym wierszu.
- Nazwa stałej po `LET` jest oznaczana tylko wtedy, gdy stoi w tym samym fizycznym wierszu co `LET`. Rozszerzenie nie sprawdza, czy stała `?NAZWA` została zadeklarowana - robi to dopiero parser RetractorDB.
- Nazwa zmiennej po `VAR` jest oznaczana tylko wtedy, gdy stoi w tym samym fizycznym wierszu co `VAR`. Odwołanie `?NAZWA` ma jeden zakres dla stałych `LET` i zmiennych `VAR`: gramatyka TextMate nie zna deklaracji, więc oba rodzaje odróżnia tylko zakres nazwy w deklaracji.

## Historia zmian

### 0.1.0

- Podgląd planu zapytania jako SVG z `rql2svg` (RetractorDB #681): polecenie „RQL: Pokaż plan zapytania” w menu kontekstowym `.rql`, odświeżanie po zapisie na dysk, dostępne tylko przy `xretractor` z `rql2svg` 0.1.15+. Rozszerzenie ma teraz kod JavaScript (bez zależności npm) i działa po stronie obszaru roboczego (WSL, kontener, SSH).

### 0.0.11

- Dodano skróty z RetractorDB: `BFILE`/`bfile` (= `BINFILE`) i `TFILE`/`tfile` (= `TEXTFILE`) jako słowa kluczowe oraz `INT` (= `INTEGER`) jako typ - w `DECLARE` i w jawnym typie `LET`/`VAR`. Typem jest tylko `INT` wielkimi literami; `int(...)` i `Int(...)` pozostają skrótem funkcji `to_integer`.
- Dodano słowo kluczowe `LOOP`/`loop` w `DECLARE` (RetractorDB #659).
- Dodano jawny typ w deklaracji `LET NAZWA : TYP = literał` i `VAR NAZWA : TYP = literał` (RetractorDB #546, #547): typ dozwolony w RQL ma zakres `storage.type.rql`, każdy inny wyraz w tym miejscu - `invalid.illegal.rql`. `RATIONAL` jest podświetlany jako typ także w planie RQL.

### 0.0.10

- Dodano słowa kluczowe `VAR`/`var` i `SET`/`set` oraz zakres `variable.other.readwrite.rql` dla nazwy w deklaracji `VAR NAZWA = wartość` (RetractorDB #531).
- Odwołanie `?NAZWA` pozostaje wspólne dla stałych i zmiennych (`variable.other.constant.rql`).
- Dodano kolory zmiennych planu do palety jasnego i ciemnego motywu.

### 0.0.9

- Dodano słowo kluczowe `LET`/`let` oraz zakres `variable.other.constant.rql` dla nazwy w deklaracji `LET NAZWA = wartość` i odwołań `?NAZWA` (RetractorDB #440).
- Błędne odwołania (`?` samotne, ze spacją, z `$` w nazwie lub z cyfrą na początku) oznaczono zakresem `invalid.illegal.rql`.
- Dodano kolory stałych nazwanych do palety jasnego i ciemnego motywu.

### 0.0.8

- Wydzielono `AND`, `OR` i `NOT` do zakresu `keyword.operator.logical.rql`.
- Opisano konfigurację osobnych kolorów poleceń, typów, operatorów logicznych i napisów dla jasnych oraz ciemnych motywów.

### 0.0.7

- Dodano opcję `TIMEOUT` oraz osobny kontekst deskryptorów z `TYPE`, `REF`, `RETMEMORY` i `RATIONAL`.
- Poprawiono podświetlanie ścieżek `REF "..."`, podwojonych apostrofów i zagnieżdżonych komentarzy blokowych.
- Uzupełniono operatory i liczby, w tym `.5`, `5.` oraz tokeny z wykładnikiem `E`.
- Poprawiono komentarze `# ` w deskryptorach i identyfikatory zawierające `$`.
- Agregatory przyrostkowe oznaczono jako przestarzałe; usunięto `CACHE` i `NOCACHE` z listy słów kluczowych.
- Uaktualniono opis funkcji skalarnych i składni komentarzy.

### 0.0.6

- Dodano rodzaje źródeł `DECLARE`: `BINFILE`, `TEXTFILE` i `DEVICE` (RetractorDB #346).
- Oznaczono `FILE` w `DECLARE` zaraz po interwale zakresem `invalid.deprecated`; `FILE` w `SELECT` zachowuje dotychczasowe podświetlanie.
- Usunięto `DEVICE` i `TEXTSOURCE` z profili `STORAGE`; `TEXTSOURCE` pozostaje typem w plikach `.desc`.

### 0.0.2

- Dodano słowa kluczowe `DISPOSABLE`, `ONESHOT`, `HOLD`, `ROTATION`, `TO`, `NOT`
- Dodano funkcję `isnull`
- Usunięto tokeny nieistniejące w gramatyce (`RATIONAL`, `REF`, `RETMEMORY`)
- Poprawiono regex komentarzy — nie wymagają początku linii

### 0.0.1

- Pierwsze wydanie z podstawowym podświetlaniem składni RQL
