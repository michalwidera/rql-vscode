# RetractorDB RQL

**English** | [Polski](README.pl.md)

A VS Code extension for **RQL** (RetractorDB Query Language), the query language of the [RetractorDB](https://github.com/michalwidera/retractordb) stream-processing engine. It highlights RQL query plans (`.rql`) and data descriptors (`.desc`) and, when RetractorDB is installed, shows the query plan of a `.rql` file as a drawing next to the editor.

## Features

The extension handles `.rql` and `.desc` files and highlights:

| Category | Examples |
|---|---|
| Keywords | `SELECT`, `DECLARE`, `RULE`, `FROM`, `STREAM`, `WHEN`, `DO`, `DUMP` |
| `DECLARE` source kinds | `BINFILE` (short form `BFILE`), `TEXTFILE` (short form `TFILE`), `DEVICE`, options `TIMEOUT` and `LOOP` |
| Deprecated forms | `FILE` in `DECLARE` right after the interval, and suffix aggregators (`s.min`, `s.max`, `s.avg`, `s.sumc`) - scope `invalid.deprecated` |
| Compiler directives | `STORAGE`, `ROTATION`, `SUBSTRAT` |
| Named constants | `LET` as a keyword; the name in `LET NAME = value` and the reference `?NAME` - scope `variable.other.constant.rql` |
| Plan variables | `VAR` and `SET` as keywords; the name in `VAR NAME = value` - scope `variable.other.readwrite.rql`; the reference `?NAME`, also after `DO SET`, has the same scope as a constant reference |
| Invalid constant or variable references | a lone `?`, `? NAME` with a space, `?A$B`, `?1` - scope `invalid.illegal.rql` |
| Logical operators | `AND`, `OR`, `NOT` - a separate scope `keyword.operator.logical.rql` |
| Other operators | `=`, `!=`, `<`, `<=`, `>`, `>=`, `+`, `-`, `*`, `/`, `~`, `^`, `#`, `&`, `%`, `@`, `$`, `:` |
| Data types | `INTEGER` (short form `INT`, upper case only - `int` and `Int` are the short form of the `to_integer` function), `FLOAT`, `DOUBLE`, `STRING`, `BYTE`, `CHAR`, `UINT`, `RATIONAL` (in a plan only in the annotation `VAR NAME : RATIONAL = ...`, in descriptors as a field type) |
| Descriptor commands | `TYPE`, `REF`, `RETENTION`, `RETMEMORY` inside `{ ... }` |
| Storage profiles | `MEMORY`, `DIRECT`, `POSIX`, `POSIXSHD`, `GENERIC` (and the `TEXTSOURCE` type in `.desc` files) |
| Aggregators | `MIN`, `MAX`, `AVG`, `SUMC` |
| Built-in functions | `Sqrt`, `Ceil`, `Floor`, `Abs`, `round`, `trunc`, `sin`, `cos`, `exp`, `tan`, `log`, `log2`, `isnull`, `null2zero`, `IsZero`, `IsNonZero`, `Length`, `to_integer`, `to_float`, `to_double`, `to_string`; short forms `int`, `float`, `real`, `str` |

The extension also handles:

- line comments `//`; in RQL a `#` comment is a whole line whose first non-blank character is `#`, while in descriptors `# ` can also start a comment after a command
- nested block comments `/* ... */`
- RQL strings `'...'` with a doubled apostrophe `''`, and descriptor paths `REF "..."`
- integers and floating-point tokens, including `.5`, `5.` and the `E` exponent form; a highlighted token does not mean the parser accepts it in every position
- identifiers containing `$`, without colouring their parts as keywords or numbers
- constant and variable references anywhere, e.g. `src@(?STEP, ?WIDTH)`, `src[?LAST-$]`, `-?OFFSET`; a `?` inside a string or comment stays part of the string or comment
- auto-closing of brackets `()`, `[]`, `{}`
- auto-closing of quotes `'...'`

## Query plan preview

The **"RQL: Show query plan"** command draws the query plan of a `.rql` file as SVG in a panel next to the editor. It is in the file context menu in the Explorer, in the editor context menu, in the editor tab menu and in the Command Palette. There is one preview panel per window, titled `Plan: <file>.rql`. It follows the active editor: switching to another `.rql` file (tab, split view, `Ctrl+Tab`) shows the plan of that file, while an editor of another type (e.g. `.desc`) leaves the last plan in place. Running the command on a file in the Explorer switches the panel to that file. After a file switch the zoom returns to 100%.

The drawing is made by the `rql2svg` command, installed together with `xretractor` in RetractorDB 0.1.15 and later. The panel shows the file as saved on disk: it refreshes about 300 ms after a save in the editor or an external change of the file, and a new run cancels the previous one. Unsaved changes in the editor are not drawn.

| `rql2svg` result | Panel |
|---|---|
| exit code 0 | the plan drawing |
| exit code 1 | the drawing with a collapsed "Check warnings (N)" list below it, expanded with a click |
| exit code 2, 30 s time limit, program missing | the last valid drawing with an error bar above it (e.g. a syntax error while editing); fixing the file removes the bar |

**Buttons in the top right corner of the preview** (the title bar of the "Plan: …" tab, visible only while the preview is active) change the `rql.preview.*` settings, and the icon shows the current state:

| Button | Click | Icons |
|---|---|---|
| Colors | follow the VS Code theme → light → dark → follow the theme | half circle (follow the theme), empty circle (light), filled circle (dark) |
| Accent colors | with colors ↔ mono | palette (with colors), paint bucket (mono) |
| Drawing kind | plan → field and rule cards → alphabet only → plan | hierarchy (plan), card (cards), `Aa` (alphabet) |
| Language PL\|EN | Polish ↔ English | globe (the state is in the button tooltip) |

A setting is changed where it is defined (workspace), and if it is defined nowhere, in the user settings. In the Command Palette, "RQL: Plan preview variant…" does the same.

**Preview location: editor tab or bottom panel.** By default the preview is a tab next to the editor. The last button in the tab title bar (the layout icon with a bottom panel, "Move the plan preview to the bottom panel") moves it to the "Plan" view in the bottom panel, next to Terminal, Problems and Output. The file name is then shown next to the view title, and the same color, mono and drawing-kind buttons are in the view toolbar. The last button of the view (the window icon, "Move the plan preview to the editor") brings the tab back. The buttons write the `rql.preview.location` setting (`editor` or `panel`), so the location is remembered; the palette commands and a manual change of the setting do the same. The view in the bottom panel follows the active `.rql` editor just like the tab, and it can also be dragged by its header to the side bar or the secondary side bar, like any VS Code view. VS Code does not let an editor tab be dragged to the bottom panel, which is why there is a button for it. After a move the zoom returns to 100%. The panel view is visible only when that location is selected and the preview is available.

**Language (PL|EN).** The `rql.language` setting (`auto`, `pl`, `en`, default `auto`) selects the language of the texts the extension writes while running: the preview panel, messages in the "RQL" output channel and pick lists. `auto` gives Polish when VS Code is in Polish and English for any other language. The globe button in the preview toolbar switches Polish ↔ English, and the palette command "RQL: Language of the extension texts…" lets you go back to `auto`. VS Code chooses command names, button tooltips and setting descriptions only by its display language (`Configure Display Language`), so this setting does not change them: with English VS Code they are in English, with Polish VS Code (Polish language pack) in Polish. Warnings and errors from `rql2svg` and `xretractor` are in the language of those programs.

**Mouse and keyboard.** The mouse wheel zooms the drawing around the cursor (from 0.1× to 20×), dragging with the left button pans it, and a double-click or the `0` key returns to 100%; the `+` and `-` keys also zoom. The drawing is resized rather than magnified like a bitmap, so it stays sharp. Zoom, pan and the expanded state of the warnings list survive a panel refresh.

**Availability.** On activation and after a change of the path settings the extension checks `xretractor -h` and `rql2svg --version` (0.1.15 or later). When something is missing, the command and menu items are hidden, syntax highlighting works as before, and the reason goes as one line to the **RQL** output channel (`View` → `Output` → `RQL`), without error pop-ups. An older RetractorDB without `rql2svg` gives a line asking for an update. Python is not needed: `rql2svg` is a standalone program.

**Windows, WSL and containers.** RetractorDB runs on Linux (natively or in WSL2), not on Windows. The extension is a `workspace` extension, so in a VS Code window connected to WSL (`WSL: Connect to WSL`), to a container (Dev Containers) or over SSH it runs on that side and starts `xretractor` and `rql2svg` from that system. The extension has to be installed in that environment (in the Extensions view: `Install in WSL: ...` or `Install in Dev Container: ...`), and the container must have RetractorDB installed. In a local Windows window the preview is unavailable and the extension starts nothing. An older copy of the extension (0.0.x) installed locally on Windows has to be uninstalled (Extensions view, `@installed rql`, section **Local - Installed**): with the same identifier VS Code runs the local copy and skips version 0.1.0 in WSL or the container - highlighting works, but there is no preview. After uninstalling the local copy, install 0.1.0 in WSL or the container again if it has disappeared.

### Settings

| Setting | Default | Meaning |
|---|---|---|
| `rql.language` | `auto` | language of the texts written while running: `auto` - follow the VS Code display language (Polish for `pl`, English for any other); `pl`; `en` |
| `rql.preview.xretractorPath` | empty (`xretractor` from `PATH`) | path to `xretractor`; passed to `rql2svg` through the `RQL2SVG_XRETRACTOR` variable |
| `rql.preview.rql2svgPath` | empty | path to `rql2svg`; empty: `rql2svg` from the directory of `xretractor` in the previous setting, then from `PATH` |
| `rql.preview.view` | `plan` | drawing kind: `plan` - flow plan with state, O/W and port letters; `cards` - with field and rule cards (`--cards`); `alphabet` - flow alphabet only (`--alphabet`) |
| `rql.preview.colors` | `auto` | `auto` - follow the VS Code mode: dark (`--invert`, white on a black plate) with a dark theme and dark high contrast, light with a light theme and light high contrast, redrawn after a theme change; `light`, `dark` - always that variant |
| `rql.preview.mono` | `false` | drawing without accent colors (`--mono`); combines with the light and dark variants and with every drawing kind |
| `rql.preview.location` | `editor` | where the preview is shown: `editor` - a tab next to the `.rql` editor; `panel` - the "Plan" view in the bottom panel |

VS Code started from the desktop often does not have `~/.local/bin` in `PATH`; in that case set `rql.preview.xretractorPath` to the full path of `~/.local/bin/xretractor`, and `rql2svg` will be found next to it. The path settings have `machine` scope: they apply only in user or remote-machine settings, so a `.vscode/settings.json` file in an opened folder cannot point to a different program to run. Changes to the settings take effect without reloading the window.

**Panel security.** The SVG goes into the panel as an image `<img src="data:image/svg+xml;base64,...">`, so scripts in the SVG do not run. The only script in the panel is the extension's own zoom and pan script, allowed by the CSP `default-src 'none'; img-src data:; script-src 'nonce-...'` with a one-time nonce; the panel has no command links and no file access. Programs are started without a shell, with arguments passed as an array.

## Requirements

- Visual Studio Code **1.81.0** or later
- for the plan preview (optional): RetractorDB 0.1.15 or later with the `xretractor` and `rql2svg` commands, on Linux, in WSL2 or in a container (see [Query plan preview](#query-plan-preview))

## Installation

### Method 1 — from the Visual Studio Marketplace (recommended)

In the Extensions view (`Ctrl+Shift+X`, on macOS `Cmd+Shift+X`) search for **RetractorDB RQL** and click **Install**. From the command line:

```bash
code --install-extension michalwidera.rql
```

In a window connected to WSL, a container or SSH, VS Code installs the extension on that side (see [Query plan preview](#query-plan-preview)).

### Method 2 — from a `.vsix` file

A `rql-<version>.vsix` file built with method 3 is installed from the Extensions view: the `...` menu in the top right corner → **Install from VSIX...**, or from the command line:

```bash
code --install-extension rql-<version>.vsix
```

After installation reload the window (`Ctrl+Shift+P` → `Developer: Reload Window`).

### Method 3 — build from source

**Option A — with `vsce`** (needs Node.js 22+ and npm; in WSL use a Linux npm, not the one from Windows):

```bash
git clone https://github.com/michalwidera/rql-vscode.git
cd rql-vscode
npx @vscode/vsce package
code --install-extension rql-*.vsix
```

**Option B — with Python 3** (works everywhere, no dependencies):

```bash
git clone https://github.com/michalwidera/rql-vscode.git
cd rql-vscode
python3 build.py
code --install-extension rql-*.vsix
```

The `build.py` script is part of the repository and creates a valid `.vsix` archive without any external tools.

### Method 4 — development mode (no packaging)

To edit and test the extension without building a package:

1. Clone the repository into `~/.vscode/extensions/`:
   ```bash
   git clone https://github.com/michalwidera/rql-vscode.git \
       ~/.vscode/extensions/rql-vscode
   ```

2. Reload VS Code (`Ctrl+Shift+P` → `Developer: Reload Window`).

Alternatively open the repository folder in VS Code and press `F5` to start an Extension Development Host window with the extension loaded.

The preview logic has unit tests that need only Node.js:

```bash
npm test
```

## Checking the installation

Open any file with the `.rql` or `.desc` extension. The VS Code status bar should show `RQL` in the bottom right corner, and the syntax should be coloured by token category.

If highlighting does not work, make sure the selected color theme supports TextMate scopes (`keyword`, `type`, `comment`, `string`, `constant`).

## Colors in light and dark themes

The logical operators `AND`, `OR` and `NOT` have their own TextMate scope, so they can be given a color different from commands and data types. Strings in apostrophes and descriptor paths in double quotes also have their own scopes, and so do the named constants `LET` and `?NAME` and the name in a `VAR` declaration.

The grammar classifies tokens; the actual colors are chosen by the theme or by the VS Code settings. The `color` values in `rql.iro` do not set colors in VS Code. The palette below needs a configuration added to `settings.json`; installing the extension does not turn it on.

| Category | TextMate scope | Light theme | Dark theme |
|---|---|---|---|
| Commands, e.g. `SELECT`, `DECLARE` | `keyword.rql` | `#A31515` - dark red | `#F48771` - light red |
| Types, e.g. `INTEGER`, `BYTE`, `STRING` | `storage.type.rql` | `#006B75` - dark teal | `#4EC9B0` - light teal |
| Logical operators `AND`, `OR`, `NOT` | `keyword.operator.logical.rql` | `#795E00` - ochre | `#DCDCAA` - light yellow |
| Strings `'...'` and paths `REF "..."` | `string.quoted.single.rql`, `string.quoted.double.rql` | `#7A3E9D` - dark purple | `#CE9FF2` - light purple |
| Named constants: the name after `LET` and `?NAME` | `variable.other.constant.rql` | `#0451A5` - dark blue | `#4FC1FF` - light blue |
| Plan variables: the name after `VAR` | `variable.other.readwrite.rql` | `#A0007A` - dark pink | `#FF8AD8` - light pink |

The palette was checked with `Light 2026`, `Dark 2026`, `Light Modern`, `Dark Modern`, `Light+` and `Dark+`. The contrast of all six categories against the editor background of these themes exceeds 6:1. The dark teal in the light theme replaces the bright `#33FFFF`, which is hard to see on a white background.

Open **Preferences: Open User Settings (JSON)** and add the configuration below. In WSL you can use **Preferences: Open Remote Settings (JSON)**. If `editor.tokenColorCustomizations` already exists, merge the entries with the existing configuration.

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

The rules pick the palette by the theme name: `Light` or `light` for the light palette and `Dark` or `dark` for the dark one. A few dark themes without these words in their names are listed as well. Themes that match no entry keep their own palette; to apply the colors above, add the theme name to the matching group. The colors change together with the selection of a matching theme, without rebuilding the extension. See the [VS Code theme documentation](https://code.visualstudio.com/docs/configure/themes#_editor-syntax-highlighting) for details.

The `invalid.illegal.rql` scope for invalid `?` references is coloured by the theme itself - most themes highlight it without extra configuration.

String colouring, e.g. `'data.txt'`, applies to text literals. The names of fields declared as `STRING` still have the `variable.other.rql` scope, like other identifiers. Distinguishing them by type would need semantic analysis in the extension.

## Updating the grammar

The grammar is maintained in `syntaxes/rql.iro` ([Iro](https://eeyo.io/iro/) format) and kept in sync with `RQL.g4` and `DESC.g4` of the RetractorDB project. The scalar function names come from `src/include/rqlFunctions.hpp`. The generated `syntaxes/rql.tmLanaguage` file is ready to use without extra steps. Descriptors have a separate highlighting context inside `{ ... }`.

To regenerate the `tmLanguage` file after changing `rql.iro`:

```bash
./build.sh install-iro   # install a prebuilt CLI release
./build.sh compile-iro   # export syntaxes/rql.iro to syntaxes/rql.tmLanaguage
```

`compile-iro` looks for the `iro` command in `PATH` and then in the installer directory (`IRO_INSTALL_DIR`, default `~/.local/bin`). It checks the compilation result before replacing the grammar in use. If the CLI is missing, it prints the installation command.

Alternatively, paste the file into [Iro online](https://eeyo.io/iro/), choose the **TextMate** export and save the result as `syntaxes/rql.tmLanaguage`.

## Known issues

- The plan preview shows the file saved on disk, not unsaved editor content, and works only for local files (`file` scheme) with the `.rql` extension.
- The grammar file name (`rql.tmLanaguage`) contains a typo - kept for backward compatibility with `package.json`.
- Marking the deprecated `DECLARE ... FILE` needs the interval and `FILE` on the same physical line.
- The constant name after `LET` is marked only when it is on the same physical line as `LET`. The extension does not check whether the constant `?NAME` was declared - the RetractorDB parser does that.
- The variable name after `VAR` is marked only when it is on the same physical line as `VAR`. The reference `?NAME` has one scope for `LET` constants and `VAR` variables: a TextMate grammar knows no declarations, so the two kinds are told apart only by the scope of the name in the declaration.

## Release notes

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT, see [LICENSE](LICENSE).
