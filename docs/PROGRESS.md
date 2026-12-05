# Stan prac

Ostatnia aktualizacja: 2026-12-05.

## Zrobione

- Nowa paleta, etap 1 z 4 (2026-12-05): tokeny semantyczne dla trybu jasnego i ciemnego (mgła #F3F5F4, grafit #131817, akcent #116A5B; w ciemnym #101514, #EDF1EF, #3FB69E), obramowania pól, przycisków motywu i kart dokumentów z kontrastem co najmniej 3:1, nagłówki w kolorze tekstu, nowe kolory trafień, znak marki i favicon jako pasek zaczernienia, `theme-color` dla obu trybów, nowy obraz OG. Pola barw na stronie głównej, pasek kroków i strefa upuszczania zmienią się w kolejnych etapach.
- Audyt wyglądu i telefonu (2026-12-05): nagłówek na telefonie w dwóch wierszach zamiast trzech, sekcje strony głównej z nagłówkiem w lewej kolumnie zamiast ozdobnych numerów, niższy pasek pól barw, przyciski hero na całą szerokość, stopka bez wiszących kropek. Narzędzie: przycisk „Wybierz pliki” na ekranach dotykowych, kroki bez łamania wiersza, przewinięcie do wyników po wyszukaniu, większe pola wyboru i karty dokumentów.

- M0 Szkielet: monorepo pnpm, TypeScript `strict`, ESLint + Prettier, Vitest, lefthook + commitlint, LICENSE, NOTICE, dokumentacja (ARCHITECTURE, DESIGN, STYLE, CONTENT, PROGRESS, ADR), `ci.yml`.
- M1 Walidatory (PESEL z datą, NIP, REGON 9/14, IBAN/NRB, dowód, Luhn, VIN) i detektory wzorców; generator syntetycznych numerów.
- M2 Słowniki próbne + importery PESEL/TERYT, loader `import()` + `DecompressionStream`, odmiana w dwie strony, osoby, adresy, firmy, miejscowości.
- M3 Potok: łączenie bytów, propagacja Aho-Corasick w paczce, decyzje użytkownika, znaczniki/inicjały/pasek/usunięcie, profile, bramka szczątkowa, raport, mapa z szyfrowaniem (PBKDF2 600 000 + AES-256-GCM), przywracanie. 100 stron w < 3 s.

- M4 Korpus syntetyczny (pozwy, umowy, protokoły, wyroki, notatki; 120 dokumentów, ~1500 trafień wzorcowych), recall/precision per kategoria w podsumowaniu CI, progi w `test/corpus/src/evaluate.ts`. Korpus wykrył błąd: `+48` + 11 cyfr jako PESEL (naprawione).

- M5 `packages/formats`: DOCX (runy, nagłówki, stopki, przypisy, komentarze, śledzone zmiany, pola, tekst alternatywny, hiperłącza, metadane, `people.xml`, usuwanie obrazów), ODT, TXT/MD z wykrywaniem Windows-1250/ISO-8859-2, PDF przez pdf.js bez sieci (tekst + pozycje, ostrzeżenie „skan”), zaczernianie PDF (canvas + pdf-lib), zapis DOCX z tekstu. Limity: 50 MB, ZIP 200 MB / 5000 wpisów / 100:1, odrzucanie DOCTYPE/ENTITY, oczyszczanie nazw plików, fuzzing.

- M6 `packages/ui`: `tokens.css` (seiji, matsuba, sora, bengara; tryb ciemny), fonty woff2 (176 KB), komponenty Svelte 5 (narzędzie, podgląd z oznaczeniami, panel bytów, przywracanie), `pl.json` z liczebnikami przez `Intl.PluralRules`, worker silnika.
- M7 `apps/web`: wszystkie podstrony z treściami z `docs/CONTENT.md` budowane z Markdownu, CSP w nagłówkach i `<meta>`, `deploy/_headers` i `deploy/Caddyfile`, Playwright (pełny przepływ, zero żądań po „Gotowe”, nasłuch naruszeń CSP, axe AA w obu motywach, układ przy 375/768/1280 px, obsługa klawiaturą, zaczernianie PDF, przywracanie z mapą).

- M8 `apps/desktop`: Tauri 2 z tym samym interfejsem i silnikiem, CSP z `connect-src` tylko dla IPC, uprawnienia `dialog`, `fs` (ścieżki z okien dialogowych), `opener` tylko do strony Releases; wybór plików i folderów, zapis obok oryginału przez komendę Rust z kontrolą nazw (testy `cargo test`), bez limitu rozmiaru. Lokalny build `.deb` z profilem release przeszedł (3,4 MB).
- M9 CI/CD: `ci.yml` (commitlint, lint, lint-copy, typecheck, testy, korpus, build, Playwright, Rust fmt/clippy/test), `release-please.yml` (wydanie wywołuje budowę instalatorów), `desktop-release.yml` (Windows NSIS + MSI, macOS universal DMG, Linux AppImage + deb, `SHA256SUMS.txt`, atestacja pochodzenia, wyłączony krok podpisu), `deploy-web.yml` (po każdym pushu do `main`: rsync na VPS albo Cloudflare Pages, gdy są sekrety), dependabot, szablony zgłoszeń, `deploy/README.md`.

- M10 Dokumentacja: README (PL) i README.en.md, SECURITY, CONTRIBUTING (commity i teksty), CODE_OF_CONDUCT, THIRD_PARTY_INSPIRATIONS, DATA_SOURCES, `deploy/README.md`; przegląd pod kątem założeń projektu (bez LLM, bez sieci, bez prawdziwych danych, bez obietnic pełnej anonimizacji) i stylu tekstów.

- M11 Luki z testu DLP (dokument kontrolny z tabelą): kontekst z poprzednich komórek tabeli dla detektorów numerów; REGON, NRB bez „PL”, dowód i karta (4-4-4-4 z CVV) z błędną sumą przy etykiecie; nowe typy: prawo jazdy, numer dokumentu (ZUS ZLA, PWZ), SSN, adres MAC, hasło lub klucz (etykiety, formaty kluczy, CVV), dane o zdrowiu (rozpoznanie, ICD-10, grupa krwi, choroby, alergie), dane szczególne (partia, związek zawodowy, wyznanie); imiona angielskie, adresy angielskie, telefony zagraniczne, imię i nazwisko w ścieżce URL; nazwa firmy po „pod firmą”; wspólny znacznik dla odmienionego nazwiska dwuczłonowego; miejscowość związana z osobą albo umową także w profilu standardowym. Korpus: szablon „incydent”.

## Podsumowanie

Działa: strona (7 podstron) i program Tauri z tym samym silnikiem; DOCX, ODT, PDF, TXT, MD; anonimizacja i pseudonimizacja z mapą (opcjonalnie szyfrowaną) i przywracaniem; profile standardowy i ścisły; bramka szczątkowa blokuje pobranie i kopiowanie. Testy: 218 jednostkowych i korpusowych (Vitest), 31 w przeglądarce (Playwright + axe), 2 w Rust. Korpus: wszystkie kategorie powyżej progów.

## Znane ograniczenia

- Słowniki to zestaw próbny (ADR 0002). Nazwiska spoza słownika łapią reguły końcówek, sąsiedztwo imienia, inicjału albo wyzwalacza roli; samo rzadkie nazwisko bez tych wskazówek może zostać pominięte.
- Korpus jest syntetyczny i powstał z tych samych założeń co reguły, więc wyniki 1,0 są górną granicą. Prawdziwe dokumenty dadzą niższe liczby.
- PDF: brak OCR (ADR 0005); fonty CID bez `ToUnicode` mogą dać pusty tekst (ADR 0004); wynik PDF z paskami to obrazy stron, bez warstwy tekstu. Nazwisko podzielone między linie PDF może nie zostać połączone.
- Paszport i księga wieczysta bez sumy kontrolnej (ADR 0003).
- Odmiana miejscowości spoza listy z formami jest przybliżona.
- Dane o zdrowiu i dane szczególne rozpoznajemy po liście chorób i słowach kluczowych; opis stanu zdrowia własnymi słowami może przejść. Imiona angielskie to krótka lista popularnych imion.
- Program na komputer nie ma podpisu cyfrowego (SmartScreen, Gatekeeper ostrzegą).
- Instalatory Windows i macOS nie były uruchamiane ręcznie; GitHub Actions zbudował wszystkie pakiety v0.1.0, lokalnie sprawdzono tylko `.deb`.
- Atestacja pochodzenia (`gh attestation verify`) działa tylko dla publicznego repozytorium; dla prywatnego GitHub jej nie zapisuje, więc krok jest wtedy pomijany.

## Decyzje (ADR)

- 0001 Monorepo pnpm, TypeScript 6, Svelte 5, Tauri 2
- 0002 Słowniki próbne w repozytorium, pełne dane z importu
- 0003 Paszport i księga wieczysta bez sumy kontrolnej
- 0004 pdf.js pod `connect-src 'none'`
- 0005 OCR jako punkt rozszerzeń (wersja 1.1)
- 0006 Silnik i formaty w jednym Web Workerze

## Do zrobienia

1. Token dla release-please: sekret `RELEASE_PLEASE_TOKEN` (fine-grained, Contents i Pull requests „Read and write”). Bez niego PR wydania otwarty przez `GITHUB_TOKEN` nie uruchamia CI.
2. Ochrona gałęzi `main`: wymagany PR i statusy CI (commitlint, pr-title, check, e2e, desktop).
3. Hosting strony: wariant z `deploy/README.md` i jego sekrety.
4. Polityka prywatności: dane administratora, hosting i data w `apps/web/src/content/pl/prywatnosc.md`.
5. Pełne słowniki: import z `DATA_SOURCES.md`, sprawdzenie licencji i zatwierdzenie `data/full/`.
6. Podpis kodu instalatorów (SignPath Foundation, Azure Trusted Signing albo certyfikat OV).
7. Kolory: porównanie wartości z `packages/ui/src/theme/tokens.css` z drukowanym wzornikiem.
8. Domena: rekord A/AAAA na VPS albo CNAME na Cloudflare Pages; domena w `deploy/Caddyfile`.
