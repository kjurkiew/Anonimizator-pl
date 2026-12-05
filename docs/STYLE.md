# Przewodnik stylu tekstów

Te reguły obowiązują we wszystkich tekstach strony, programu i dokumentacji dla użytkownika.

1. Pierwsze zdanie mówi, co się dzieje albo co zrobić. Bez wstępów.
2. Liczby, nazwy i metody zamiast przymiotników: „do 50 MB”, „suma kontrolna”, a nie „szybko i bezpiecznie”.
3. Krótkie zdania o różnej długości. Jedna myśl w zdaniu.
4. Żadnych obietnic bez pokrycia. Nie piszemy, że wynik jest w pełni anonimowy, bezpieczny w stu procentach ani zgodny z przepisami.
5. Zwracamy się na „ty”, małą literą („twój plik”). Bez wykrzykników.
6. Nagłówki to zwykłe zdania: wielka litera tylko na początku, bez etykiet z dwukropkiem.
7. Półpauza tylko w zakresach liczb (5–8 MB). Zamiast myślnika retorycznego: kropka, przecinek albo dwukropek.
8. Bez emoji, pogrubień w zdaniu i list, w których każdy punkt zaczyna się pogrubioną etykietą.
9. Bez pytań retorycznych na otwarcie, bez „wyobraź sobie”, bez zakończeń o przyszłości.
10. Jedno słowo na jedną rzecz: znacznik, mapa, trafienie, wynik.
11. Komunikat o błędzie mówi, co się stało, dlaczego i co zrobić dalej.
12. Wyliczanki po trzy tylko wtedy, gdy rzeczy są naprawdę trzy.

## Lista zakazanych słów

`scripts/lint-copy.mjs` sprawdza w CI pliki `apps/web/src/content/pl/*.md` i `packages/ui/src/i18n/pl.json`. Pełna lista jest w skrypcie. Zamienniki:

| Unikaj | Zamiast tego |
|---|---|
| słowa oceniające zakres i nowość (np. „wszechstronny”, „nowoczesny”) | wymień, co obejmuje, opisz, co robi |
| słowa o wygodzie (np. „intuicyjny”) | „trzy kroki”, „bez rejestracji” |
| słowa o sile (np. „zaawansowany”) | liczba albo metoda |
| ozdobniki na początku zdania (np. „ponadto”) | „też”, „i” albo nowe zdanie |
| konstrukcja „nie tylko X, ale także Y” | powiedz wprost, czym jest |
| zapewnienia (np. „gwarantujemy”) | opisz mechanizm i ograniczenie |
| „służy jako”, „stanowi” | jest, ma |
| tag, token | znacznik |

Wyjątek od listy wymaga komentarza `<!-- lint-copy:ignore powód -->` w linii nad tekstem.

Angielski README sprawdzamy osobną listą (m.in. słowa-wytrychy i znak „—”).

## Proces

1. Napisz tekst według reguł.
2. Uruchom `pnpm lint:copy`.
3. Zapisz zmianę commitem `docs(web): …` albo `feat(web): …`.

Teksty z `docs/CONTENT.md` wstawiamy do strony bez zmian treści; poprawiać wolno tylko literówki.
