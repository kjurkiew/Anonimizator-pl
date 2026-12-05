# 0004. pdf.js pod `connect-src 'none'`

Status: przyjęta

## Kontekst

pdf.js domyślnie pobiera mapy znaków (CMap) i standardowe fonty przez `fetch`, a dekodery obrazów JBIG2 i JPEG 2000 przez WebAssembly. CSP strony blokuje jedno i drugie.

## Decyzja

- pdf.js działa w workerze silnika przez „fake worker” (`globalThis.pdfjsWorker`), bez zagnieżdżonego workera.
- `isEvalSupported: false`, `useWasm: false`, `enableXfa: false`, skrypty PDF wyłączone.
- Fabryki CMap i standardowych fontów nie używają sieci: zwracają błąd, który pdf.js traktuje jako brak danych. Tekst z fontów z wbudowanym `ToUnicode` (typowe polskie PDF-y z Worda i LibreOffice) odczytujemy poprawnie.
- Gdy strona ma glify bez odwzorowania na Unicode, zgłaszamy ostrzeżenie `cmap`.

## Konsekwencje

PDF-y z fontami CID bez `ToUnicode` (rzadkie, głównie azjatyckie) mogą dać pusty tekst. Rozwiązanie na później: dołączyć potrzebne pliki `.bcmap` jako moduły JS i wczytywać je przez `import()`.
