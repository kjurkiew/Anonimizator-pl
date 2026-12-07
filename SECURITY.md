# Bezpieczeństwo

## Zgłaszanie podatności

Podatności zgłaszaj prywatnie przez [GitHub Security Advisories](https://github.com/kjurkiew/Anonimizator-pl/security/advisories/new), nie w publicznym zgłoszeniu. Nie dołączaj prawdziwych dokumentów ani danych osobowych; przygotuj plik ze zmyślonymi danymi, który pokazuje problem.

Odpowiadamy w ciągu 7 dni. Poprawka trafia do kolejnego wydania, a opis podatności publikujemy po jego udostępnieniu.

## Co traktujemy jako podatność

- Każda droga, którą treść dokumentu może opuścić komputer użytkownika: żądanie sieciowe ze strony, obejście CSP, zapis treści w pamięci przeglądarki.
- Dane osobowe, które przechodzą przez bramkę szczątkową do pobranego pliku (np. w części DOCX, której nie przetwarzamy).
- Pliki, które zawieszają albo wywracają parser mimo limitów (bomby ZIP, encje XML, uszkodzone PDF).

Pominięte nazwisko w zwykłym tekście to błąd wykrywania, nie podatność. Zgłoś je szablonem „Pominięte albo błędnie wykryte dane”.

## Zabezpieczenia

- Strona: CSP bez `unsafe-inline`, `unsafe-eval` i `wasm-unsafe-eval`, `connect-src 'none'`, moduły ładowane przez `import()`, brak ciasteczek i analityki.
- Pliki wejściowe: limit 50 MB, ZIP do 200 MB po rozpakowaniu, 5000 wpisów i kompresji 100:1, odrzucanie XML z `DOCTYPE` i `ENTITY`, pdf.js bez `eval` i skryptów.
- Publikacja: stronę buduje i wdraża GitHub Actions z gałęzi `main`; stopka strony pokazuje commit, z którego powstała. Nie wydajemy instalatorów.
