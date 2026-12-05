# Jak pomóc

Dziękujemy za każde zgłoszenie i poprawkę. Najważniejsza zasada: w repozytorium, zgłoszeniach i PR-ach nie ma prawdziwych danych osobowych. Używaj danych zmyślonych w tym samym formacie.

## Przygotowanie

```sh
pnpm install     # instaluje też hooki lefthook (commitlint, prettier, lint-copy)
pnpm test
pnpm lint
pnpm lint:copy
```

## Przepływ pracy

1. Nie commituj bezpośrednio na `main`. Każda zmiana idzie na osobną gałąź `typ/krotki-opis`, np. `fix/core-regon-context`.
2. Jeden commit to jedna logiczna zmiana; kod, testy i dokumentacja tej samej zmiany idą razem.
3. Wypchnij gałąź i otwórz pull request według [szablonu](.github/pull_request_template.md). Scalanie po zielonym CI (`commitlint`, `pr-title`, `check`, `e2e`, `desktop`).
4. Zmiana zachowania aktualizuje też stronę i dokumentację: `apps/web/src/content/pl/*.md`, `packages/ui/src/i18n/pl.json`, `docs/CONTENT.md`, `docs/ARCHITECTURE.md`, oba README i `docs/PROGRESS.md`. Każde scalenie do `main` publikuje stronę.
5. Wersji i `CHANGELOG.md` nie edytujesz ręcznie: tworzy je release-please z historii commitów.

Przed commitem z kodem uruchom `pnpm lint`, `pnpm lint:copy`, `pnpm typecheck`, `pnpm test` i `pnpm corpus`; przy zmianach w `packages/ui`, `apps/web` i `packages/formats` także `pnpm build` i `pnpm e2e`. Poprawka błędu zaczyna się od testu, który go odtwarza. Spadek recall albo precision w korpusie to błąd do naprawy, nie powód do obniżenia progu.

## Commity

Format [Conventional Commits](https://www.conventionalcommits.org/): `typ(zakres): opis` po angielsku.

- Typy: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`.
- Zakresy: `core`, `formats`, `dicts`, `ui`, `web`, `desktop`, `ci`, `deploy`, `docs`.
- Zmiana łamiąca: `feat(core)!: …` i stopka `BREAKING CHANGE: …`.

Przykłady: `feat(core): add PESEL detector with checksum`, `fix(formats): keep run formatting in split names`.

Hook `commit-msg` sprawdza format lokalnie, CI sprawdza go w każdym PR. Tytuł PR też musi mieć ten format, bo przy „Squash and merge” staje się commitem na `main`. Wersje i CHANGELOG tworzy release-please z historii commitów.

## Teksty

Teksty strony i programu piszemy według [docs/STYLE.md](docs/STYLE.md): pierwsze zdanie mówi, co się dzieje; liczby i metody zamiast przymiotników; forma „ty”; bez wykrzykników, emoji i obietnic bez pokrycia. `pnpm lint:copy` odrzuca zakazane słowa w `apps/web/src/content/pl/`, `packages/ui/src/i18n/pl.json` i `README.en.md`.

## Wykrywanie

- Nowy detektor: test na poprawnych i zepsutych przykładach w `packages/core/test/`, przypadek w generatorze korpusu (`test/corpus/src/generate.ts`).
- Nowa reguła odmiany: pary forma → lemat w `packages/core/test/inflection.test.ts`.
- `pnpm corpus` musi przejść progi z `test/corpus/src/evaluate.ts`.

## Decyzje

Większa zmiana architektury to nowy plik w `docs/adr/` (kontekst, decyzja, konsekwencje).
