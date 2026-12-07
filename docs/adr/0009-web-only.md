# 0009. Tylko strona, bez programu na komputer

Status: przyjęta (2026-12-07)

## Kontekst

Anonimizator miał dwie powłoki: stronę (`apps/web`) i program Tauri 2 (`apps/desktop`) z instalatorami dla Windows, macOS i Linuksa w wydaniach na GitHubie. Program robił to samo co strona, a dokładał budowanie w Rust, workflow instalatorów, ostrzeżenia SmartScreen i Gatekeeper (brak podpisu kodu) oraz osobne ścieżki w interfejsie (wybór folderu, zapis obok oryginału, brak limitu rozmiaru). Strona działa bez instalacji i po załadowaniu także bez sieci.

## Decyzja

- Zostaje tylko strona. Usuwamy `apps/desktop`, `.github/workflows/desktop-release.yml`, zadanie `desktop` w CI, wpis Cargo w dependabocie i podstronę `/pobierz/`.
- `/pobierz` i `/pobierz/` przekierowują na stronę główną (`deploy/_redirects` dla Cloudflare Pages, `redir` w `deploy/Caddyfile`), żeby stare linki nie kończyły się błędem 404.
- Z wydań na GitHubie usuwamy pliki instalatorów. Wydania z opisem zmian i tagi zostają, bo release-please liczy od nich kolejną wersję.
- `Platform` w `packages/ui` ma tylko limity i zapis pliku. Limit 50 MB obowiązuje zawsze.

## Konsekwencje

- Jeden sposób uruchomienia i jedna ścieżka testów; CI nie potrzebuje Rusta ani bibliotek WebKitGTK.
- Pliki powyżej 50 MB trzeba podzielić. Całych folderów nie przetworzymy jednym kliknięciem, ale można wgrać wiele plików naraz.
- Kto pobrał wcześniej instalator, zostaje przy swojej wersji; nowych nie publikujemy.
