# Anonimizator

Anonimizator usuwa dane osobowe z dokumentów DOCX, PDF, ODT i TXT, zanim wyślesz je do czatu AI. Działa w przeglądarce albo jako program na komputer. Nie używa AI ani serwera: wszystko dzieje się na twoim komputerze.

[English version](README.en.md)

## Co robi

- Znajduje imiona i nazwiska (z odmianą: „Kowalski”, „Kowalskiego”, „Kowalskiemu” to jedna osoba), numery PESEL, NIP, REGON, KRS, kont, dowodów, praw jazdy, kart, adresy (także angielskie), firmy, telefony (także zagraniczne), e-maile, adresy IP i MAC, numery rejestracyjne, VIN, księgi wieczyste, sygnatury akt, hasła i klucze API, dane o zdrowiu (rozpoznanie, ICD-10, ZUS ZLA, PWZ) oraz przynależność do partii i związku zawodowego.
- Numery sprawdza sumą kontrolną. Numer z błędną sumą zamienia, gdy obok (także w sąsiedniej komórce tabeli) stoi etykieta. Nazwiska porównuje ze słownikami i regułami odmiany.
- Zamienia dane na znaczniki `[OSOBA_1]`, inicjały albo czarny pasek. W trybie pseudonimizacji zapisuje mapę, dzięki której przywrócisz dane w odpowiedzi od AI.
- Przed pobraniem pokazuje cały tekst z zaznaczonymi trafieniami. Pominięty fragment dodasz jednym zaznaczeniem.
- Po podmianie przeszukuje wynik jeszcze raz. Jeśli zostało cokolwiek z oryginału, blokuje pobranie i wskazuje to miejsce.

Żaden automat nie znajdzie wszystkich danych. Rzadkie nazwisko bez imienia albo opis w rodzaju „sąsiad z trzeciego piętra” mogą przejść niezauważone, więc wynik zawsze przejrzyj.

## Jak korzystać

- Strona: otwórz `/app`, poczekaj na komunikat „Gotowe”, wgraj plik, sprawdź trafienia, pobierz wynik.
- Program: pobierz instalator ze strony [Releases](https://github.com/kjurkiew/Anonimizator-pl/releases). Program działa bez internetu, przetwarza foldery i zapisuje wyniki obok oryginałów.

## Dlaczego plik nie wychodzi z komputera

Serwer wysyła tylko pliki strony. Nagłówek `Content-Security-Policy` z regułą `connect-src 'none'` zabrania stronie każdego połączenia sieciowego po załadowaniu. Test Playwright w CI sprawdza, że w trakcie pracy nie powstaje żadne żądanie. Szczegóły: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Budowanie

Wymagania: Node 22, pnpm 10; do programu na komputer także Rust i biblioteki Tauri dla twojego systemu.

```sh
pnpm install
pnpm test          # testy jednostkowe i korpus
pnpm corpus        # metryki wykrywania z progami
pnpm build         # strona w apps/web/dist
pnpm e2e           # Playwright (najpierw: pnpm --filter @anonimizator/e2e exec playwright install chromium)
pnpm --filter @anonimizator/desktop tauri build   # instalator dla bieżącego systemu
```

## Struktura

| Katalog | Zawartość |
|---|---|
| `packages/core` | wykrywanie, odmiana, łączenie, podmiana, bramka, mapa |
| `packages/formats` | DOCX, ODT, PDF, TXT, MD i limity bezpieczeństwa |
| `packages/dictionaries` | słowniki imion, nazwisk, miejscowości i ulic |
| `packages/ui` | interfejs Svelte wspólny dla strony i programu |
| `apps/web` | strona statyczna |
| `apps/desktop` | program Tauri |
| `test/corpus`, `test/e2e` | korpus syntetyczny i testy w przeglądarce |
| `deploy` | konfiguracja serwera i nagłówków |
| `docs` | architektura, wygląd, styl tekstów, decyzje (ADR), stan prac |

## Licencja

Apache 2.0, zobacz [LICENSE](LICENSE) i [NOTICE](NOTICE). Źródła danych słowników opisuje [DATA_SOURCES.md](DATA_SOURCES.md). Zgłaszanie podatności: [SECURITY.md](SECURITY.md). Jak pomóc: [CONTRIBUTING.md](CONTRIBUTING.md).
