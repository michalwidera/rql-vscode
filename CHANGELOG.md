# Change Log

All notable changes to the "rql" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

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
