# 0005. OCR jako punkt rozszerzeń (wersja 1.1)

Status: przyjęta

## Kontekst

tesseract.js wczytuje rdzeń WASM i dane języka przez `fetch` i potrzebuje `'wasm-unsafe-eval'`. To łamie CSP strony.

## Decyzja

W wersji 1.0 strony bez warstwy tekstu dają ostrzeżenie „skan” i są pomijane. `packages/formats` ma interfejs `OcrProvider`; domyślna implementacja nic nie robi. OCR pojawi się najpierw w programie na komputer, gdzie dane języka mogą leżeć w zasobach aplikacji. W przeglądarce dopiero wtedy, gdy da się go uruchomić bez luzowania CSP (np. dane `pol` jako moduł JS i rdzeń bez WASM).

## Konsekwencje

Skany trzeba na razie przepisać albo przepuścić przez OCR poza narzędziem.
