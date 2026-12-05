# 0006. Silnik i formaty w jednym Web Workerze

Status: przyjęta

## Kontekst

Długie akta nie mogą blokować interfejsu. pdf.js potrzebuje workera, a `@xmldom/xmldom` działa także bez DOM.

## Decyzja

Jeden moduł workera (`packages/ui/src/worker/engine.worker.ts`) ładuje słowniki, silnik i adaptery formatów od razu po otwarciu `/app`. Komunikacja przez `postMessage` z identyfikatorem żądania. Tylko zaczernianie PDF-u (canvas) działa w wątku głównym, bo potrzebuje renderowania stron.

„Wyczyść wszystko” kończy workera (`terminate()`) i tworzy nowego, więc pamięć z treścią dokumentów jest zwalniana.

## Konsekwencje

Wszystkie dane dokumentu przechodzą przez `postMessage` jako `ArrayBuffer` z transferem, bez kopiowania.
