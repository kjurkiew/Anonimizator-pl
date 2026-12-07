# 0001. Monorepo pnpm, TypeScript, Svelte 5, Tauri 2

> Program Tauri usunięty 2026-12-07, zobacz [ADR 0009](0009-web-only.md). Reszta decyzji obowiązuje.

Status: przyjęta

## Kontekst

Ten sam silnik ma działać w przeglądarce i w programie na komputer. Wynik musi być identyczny w obu miejscach.

## Decyzja

Jedno repozytorium z pnpm workspaces. Silnik i formaty w TypeScript (`strict`), interfejs w Svelte 5 + Vite, program w Tauri 2. TypeScript w wersji 6.0, bo typescript-eslint i svelte-check nie obsługują jeszcze 7.x. Playwright przypięty do wersji z przeglądarką dostępną w środowisku budowania.

## Konsekwencje

Rust w programie obsługuje tylko okna, pliki i foldery. Każda zmiana silnika trafia jednocześnie do strony i programu.
