# Changelog

All notable changes to the RetractorDB RQL extension are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/). Issue numbers such as `#681` refer to the [RetractorDB](https://github.com/michalwidera/retractordb) repository.

## [0.1.0]

### Added

- Query plan preview: the "RQL: Show query plan" command draws the plan of a `.rql` file as SVG with `rql2svg` (RetractorDB #680, #681). It is available in the Explorer context menu, the editor context menu, the editor tab menu and the Command Palette, and only when `xretractor` and `rql2svg` 0.1.15 or later are found.
- One preview per window that follows the active `.rql` editor (title `Plan: <file>.rql`); an editor of another type leaves the last plan in place. The drawing refreshes about 300 ms after the file is saved to disk, and a new run cancels the previous one (30 s time limit).
- `rql2svg` exit codes in the panel: 0 - the drawing; 1 - the drawing with a collapsed list of check warnings; 2 - the last valid drawing with an error bar showing the `rql2svg` error output.
- Buttons in the preview title bar: colors (follow the VS Code theme → light → dark), accent colors (with colors ↔ mono) and drawing kind (plan → field and rule cards → alphabet only). The icon shows the current state; a click writes the setting where it is defined, otherwise in the user settings. The palette command "RQL: Plan preview variant…" offers the same choices in a pick list.
- Preview location: the `rql.preview.location` setting (`editor` - a tab next to the editor, default; `panel` - the "Plan" view in the bottom panel). Buttons move the preview between the editor and the bottom panel without redrawing; the panel view can be dragged like any VS Code view.
- Zoom and pan: the mouse wheel zooms around the cursor (0.1×-20×), dragging pans, a double-click or `0` resets to 100%, `+` and `-` zoom. Zoom, pan and the expanded warnings list survive a refresh.
- Polish and English texts: command names, button tooltips and setting descriptions follow the VS Code display language; texts written while running (the panel, the "RQL" output channel, pick lists) follow the new `rql.language` setting (`auto`, `pl`, `en`). A globe button in the preview toolbar switches between Polish and English, and "RQL: Language of the extension texts…" returns to `auto`.
- Settings `rql.preview.xretractorPath` and `rql.preview.rql2svgPath` (`machine` scope, so a workspace cannot point to a different program), `rql.preview.view` (`plan`, `cards`, `alphabet`), `rql.preview.colors` (`auto`, `light`, `dark`) and `rql.preview.mono`.
- Detection on activation and after a change of the path settings: `xretractor -h` and `rql2svg --version`. A missing program gives one line in the "RQL" output channel instead of an error pop-up; in a local Windows window the extension starts nothing.
- The extension runs on the workspace side (`extensionKind: workspace`), so in WSL, containers and over SSH it runs where the files and `xretractor` are. It also activates when the workspace contains a `.rql` file, so the Explorer menu is available before the first `.rql` file is opened.
- Extension icon, MIT license, English README with a Polish translation in `README.pl.md`.

### Security

- The SVG is shown as an `<img>` with a `data:` URL, so scripts in the SVG do not run. The only script in the panel is the extension's zoom script, allowed by a nonce in the content security policy; command links and local resources are disabled. Programs are started without a shell.

### Fixed

- Zooming with the wheel above 100% now grows the drawing instead of only moving it (the default webview style limited the image height). Dragging stops when the mouse button is released outside the panel.
- The language alias is now `RQL`, so the status bar shows `RQL` instead of `rql`.
- `build.py` writes the real publisher name into the package manifest and packs the license and icon.

### Changed

- The display name is now "RetractorDB RQL", as the extension does more than syntax highlighting.

## [0.0.11]

### Added

- Short forms from RetractorDB: `BFILE`/`bfile` (= `BINFILE`) and `TFILE`/`tfile` (= `TEXTFILE`) as keywords, and `INT` (= `INTEGER`) as a type - in `DECLARE` and in the explicit `LET`/`VAR` type. Only upper-case `INT` is a type: `int(...)` and `Int(...)` remain the short form of the `to_integer` function.
- The `LOOP`/`loop` keyword in `DECLARE` (RetractorDB #659): the source always wraps around, also with `--until-eof`.
- Explicit types in `LET NAME : TYPE = literal` and `VAR NAME : TYPE = literal` (RetractorDB #546, #547): `:` has the `keyword.operator.rql` scope, a type allowed in RQL (`INTEGER`, `UINT`, `FLOAT`, `DOUBLE`, `RATIONAL`, upper case or capitalised) has the `storage.type.rql` scope, and any other word in that position (e.g. `STRING`, `BYTE`, `integer`) has the `invalid.illegal.rql` scope.
- `RATIONAL`/`Rational` is highlighted as a type in RQL plans as well, not only in descriptors.

## [0.0.10]

### Added

- The `VAR`/`var` and `SET`/`set` keywords for plan variables (RetractorDB #531): the name in `VAR NAME = value` has the `variable.other.readwrite.rql` scope, and `SET` in `RULE ... DO SET ?NAME = expression` has the `keyword.rql` scope.
- Plan variable colors in the suggested light and dark palette.

### Changed

- The reference `?NAME` has one scope, `variable.other.constant.rql`, for `LET` constants and `VAR` variables (they share the `?` marker); a constant and a variable are told apart only by the scope of the name in the declaration.

## [0.0.9]

### Added

- The `LET`/`let` keyword and named constants (RetractorDB #440): the name in `LET NAME = value` and the reference `?NAME` have the `variable.other.constant.rql` scope.
- Invalid references - a lone `?`, `?` followed by a space, and `?` with a name not allowed in RQL (containing `$` or starting with a digit) - have the `invalid.illegal.rql` scope; `?` in a string or comment stays part of the string or comment.
- Named constant colors in the suggested light and dark palette.

## [0.0.8]

### Changed

- `AND`, `OR` and `NOT` moved to their own `keyword.operator.logical.rql` scope, so logical operators can have a separate color.
- The README describes separate colors for commands, types, logical operators and strings in light and dark themes.

## [0.0.7]

### Added

- `TIMEOUT` and a separate descriptor context with `TYPE`, `REF`, `RETMEMORY` and `RATIONAL`.
- More operators and numbers, including `.5`, `5.` and tokens with an `E` exponent.

### Fixed

- Highlighting of `REF "..."` paths, doubled apostrophes and nested block comments.
- `# ` comments in descriptors and identifiers containing `$`.

### Changed

- Suffix aggregators are marked as deprecated; `CACHE` and `NOCACHE` removed from the keyword list.
- Updated description of scalar functions and comment syntax in the README.

## [0.0.6]

### Added

- `DECLARE` source kinds: the `BINFILE`, `TEXTFILE` and `DEVICE` keywords (RetractorDB #346).

### Changed

- `FILE` in `DECLARE` right after the interval has the `invalid.deprecated` scope; `FILE` in `SELECT` is unchanged.
- `DEVICE` and `TEXTSOURCE` removed from the storage profiles (they are not `STORAGE` profiles); `TEXTSOURCE` stays as a type in `.desc` files.

## [0.0.2]

### Added

- The keywords `DISPOSABLE`, `ONESHOT`, `HOLD`, `ROTATION`, `TO`, `NOT`.
- The `isnull` function.

### Fixed

- Removed tokens that did not exist in the grammar at the time (`RATIONAL`, `REF`, `RETMEMORY`).
- The comment regular expression no longer requires the start of a line.

## [0.0.1]

- First release with basic RQL syntax highlighting.
