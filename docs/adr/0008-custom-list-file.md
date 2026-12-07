# 0008. Lista własna w pliku, bez zapisu w przeglądarce

Status: przyjęta

## Kontekst

Decyzje „Ukryj wszędzie” i „To nie są dane osobowe” działały tylko w jednej paczce. Nazwy klientów, projektów, dostawców, kryptonimy technologii i nazwy gmin, w których toczą się inwestycje, trzeba było zaznaczać od nowa w każdym dokumencie. Narzędzie nie ma serwera ani konta, a strona nie zapisuje niczego w `localStorage`.

## Decyzja

- Lista to plik JSON `anonimizator.lista.json`: `{ format: 'anonimizator-custom-list', version: 1, hide: [{ text, type }], ignore: [text] }`. Typ frazy wybiera się z tych samych typów co w menu „Zmień typ”; dla kryptonimów i nazw projektów jest typ `TERM` (znacznik `[NAZWA_n]`).
- Z hasłem plik ma tę samą kopertę co zaszyfrowana mapa: PBKDF2-SHA256 (600 000 iteracji) i AES-256-GCM (`encryptJson`/`decryptJson` w `packages/core/src/map.ts`). Pole `format` odróżnia listę od mapy, więc żadnego z nich nie da się wczytać w miejsce drugiego.
- Lista żyje w pamięci karty. „Wczytaj listę” czyta plik przez `<input type="file">`, „Zapisz listę” zapisuje listę razem z decyzjami z bieżącej sesji przez `platform.save`. „Wyczyść wszystko” usuwa listę z pamięci.
- Silnik dostaje listę jako decyzje, przed decyzjami z sesji. „Ukryj” dla osoby obejmuje formy odmiany imienia i nazwiska, dla miejscowości formy ze słownika.
- (Do 2026-12-07, ADR 0009) Program Tauri używał istniejących uprawnień: okno „Zapisz jako” (`dialog:allow-save` + `fs:allow-write-file` na wybranej ścieżce). Pole `<input type="file">` w WebView nie potrzebuje `fs`. Nie dodajemy uprawnień ani sieci.

## Konsekwencje

- Kto chce używać listy na stałe, trzyma plik u siebie i wczytuje go na początku pracy. To jeden klik więcej, ale nic nie zostaje w przeglądarce po zamknięciu karty.
- Lista zawiera dane, które ma ukrywać. Zalecamy hasło, gdy plik leży na dysku współdzielonym.
- Bez hasła nie da się odzyskać listy zaszyfrowanej, tak jak mapy.
