---
title: Anonimizator: usuń dane osobowe z dokumentu przed wysłaniem do AI
description: Bezpłatne narzędzie open source. Zamienia nazwiska, PESEL, NIP, adresy i numery kont w plikach DOCX, PDF i TXT na znaczniki. Działa w przeglądarce albo jako program na komputer. Plik nie trafia na żaden serwer.
h1: Usuń dane osobowe z dokumentu, zanim wyślesz go do AI
lead: Wgraj plik DOCX, PDF albo TXT. Narzędzie znajdzie imiona i nazwiska, numery PESEL i NIP, adresy, telefony oraz numery kont i zamieni je na znaczniki w rodzaju [OSOBA_1]. Całość dzieje się na twoim komputerze. Nie mamy serwera, który mógłby przyjąć twój plik.
primary: Anonimizuj w przeglądarce
secondary: Pobierz program na Windows
note: Bezpłatnie, bez rejestracji. Kod źródłowy na GitHubie.
seiji: 1 Wgraj | DOCX, ODT, PDF, TXT | do 50 MB w przeglądarce
matsuba: 2 Sprawdź | każde trafienie podświetlone | dodasz lub odznaczysz fragment
sora: 3 Pobierz | plik ze znacznikami | mapa do przywrócenia danych
---

## 01 Twój plik zostaje u ciebie

Strona ładuje się raz. Potem cała praca odbywa się w przeglądarce, w osobnym wątku na twoim komputerze.

- Nasz serwer wysyła tylko pliki strony: HTML, skrypty i fonty. Nie ma na nim kodu, który przyjmuje dokumenty.
- Po załadowaniu strona nie może nawiązać żadnego połączenia sieciowego. Zakaz ustawia nagłówek Content-Security-Policy, a egzekwuje go twoja przeglądarka.
- Nie używamy ciasteczek ani narzędzi analitycznych. Nie wiemy, kto korzysta z narzędzia i jakie pliki wgrywa.
- Kod strony i programu jest publiczny. Instalator powstaje automatycznie na serwerach GitHuba z tego samego kodu, a do każdego wydania publikujemy sumę kontrolną.

## 02 Bez sztucznej inteligencji

Nie używamy modeli językowych ani uczenia maszynowego. Numery PESEL, NIP, REGON i numery kont sprawdzamy sumą kontrolną, tak jak robią to systemy bankowe i urzędowe. Imiona i nazwiska porównujemy ze słownikami zbudowanymi z publicznych danych rejestru PESEL i uwzględniamy odmianę: „Kowalski”, „Kowalskiego” i „Kowalskiemu” dostają ten sam znacznik. Ten sam plik daje za każdym razem ten sam wynik.

## 03 Co wykrywamy

| Rodzaj danych | Jak rozpoznajemy |
|---|---|
| Numer PESEL | suma kontrolna i data urodzenia zapisana w numerze |
| NIP, REGON, KRS | suma kontrolna; z etykietą obok także numer z błędną sumą; przy KRS słowo „KRS” obok numeru |
| Numer konta (IBAN, NRB) | suma kontrolna; 26 cyfr w układzie 2 + 6 × 4 także bez „PL” i z błędną sumą |
| Dowód osobisty, paszport, prawo jazdy | format numeru, suma kontrolna i słowa obok, także w sąsiedniej komórce tabeli |
| Imię i nazwisko | słowniki, odmiana, słowa obok („powód”, „świadek”, „pan”); popularne imiona angielskie; imię i nazwisko w adresie strony („/jan-kowalski/”) |
| Adres | ulica z numerem, kod pocztowy, nazwa miejscowości, adres angielski („742 Evergreen Terrace”) |
| Nazwa firmy | forma prawna, np. „sp. z o.o.”, „S.A.”; nazwa w cudzysłowie po „pod firmą” |
| Telefon, e-mail, adres IP i MAC | format; telefony zagraniczne z prefiksem kraju |
| Numer rejestracyjny, VIN, księga wieczysta | format i słowa obok |
| Karta płatnicza | algorytm Luhna; z kodem CVV albo datą ważności obok także numer z błędną cyfrą kontrolną |
| Hasło, login, klucz API, kod CVV | etykieta („hasło:”, „login:”, „klucz API:”) i znane formaty kluczy |
| Dane o zdrowiu | rozpoznanie, kod ICD-10, grupa krwi, alergia, nazwy chorób, numer zwolnienia ZUS ZLA, numer PWZ lekarza |
| Partia, związek zawodowy, wyznanie | słowa obok („partii”, „związku zawodowego”, „wyznania”) |
| Numer SSN (USA) | format i reguły ważności numeru |
| Sygnatura akt | format; zamianę włączasz w ustawieniach |

## 04 Czego narzędzie nie zrobi za ciebie

Żaden automat nie znajdzie wszystkich danych. Rzadkie nazwisko bez imienia, pseudonim, opis w rodzaju „sąsiad z trzeciego piętra” albo nietypowo zapisany numer mogą przejść niezauważone. Dlatego przed pobraniem pokazujemy cały tekst z zaznaczonymi trafieniami, a pominięty fragment dodasz jednym zaznaczeniem.

Zamiana nazwisk i numerów nie zawsze wystarczy, żeby nikt nie rozpoznał osoby. Jeśli dokument opisuje rzadkie zdarzenie, miejsce albo funkcję, sam kontekst może ją wskazać. Profil standardowy zamienia nazwę miejscowości tylko wtedy, gdy wiąże się z osobą albo umową („ur. w Krakowie”, „z siedzibą we Wrocławiu”). Profil ścisły zamienia też daty i każdą nazwę miejscowości.

Narzędzie nie odczytuje tekstu ze zdjęć ani skanów. Jeśli PDF jest skanem, zobaczysz ostrzeżenie, a te strony zostaną pominięte.

## 05 Sprawdź sam, że plik nie wychodzi z komputera

1. Otwórz narzędzie i poczekaj na komunikat „Gotowe. Możesz odłączyć internet”.
2. Wyłącz Wi-Fi albo odłącz kabel sieciowy.
3. Wgraj dokument, sprawdź wynik i pobierz go. Wszystko zadziała bez sieci.

Możesz też nacisnąć F12, otworzyć zakładkę Sieć i patrzeć na nią w trakcie pracy. Po załadowaniu strony nie pojawi się tam żadne nowe żądanie.

## 06 Program na komputer

Program robi to samo co strona, ale działa bez internetu od pierwszego uruchomienia, przetwarza całe foldery i zapisuje wyniki obok oryginałów.

[Pobierz dla Windows 10 i 11](/pobierz/ "przycisk")

[macOS](/pobierz/#macos) · [Linux](/pobierz/#linux) · [Wszystkie wersje na GitHubie]({releases})

Program nie ma jeszcze podpisu cyfrowego, więc przy pierwszym uruchomieniu Windows pokaże ostrzeżenie. Na stronie pobierania wyjaśniamy, jak sprawdzić, że plik pochodzi z naszego repozytorium.

## 07 Pytania i odpowiedzi

<!-- lint-copy:ignore pytanie z FAQ cytuje obawę użytkownika, odpowiedź wyjaśnia, że narzędzie tego nie ocenia -->
### Czy wynik jest zgodny z RODO?

<!-- lint-copy:ignore odpowiedź zaprzecza obietnicy zgodności, nie składa jej -->
Narzędzie ogranicza dane osobowe, które przekazujesz dalej, ale nie ocenia, czy twój sposób przetwarzania jest zgodny z RODO. Wynik pseudonimizacji z mapą nadal jest daną osobową. Ocenę prawną zostaw osobie, która zna twoją sytuację.

### Czym różni się anonimizacja od pseudonimizacji?

Anonimizacja zamienia dane na znaczniki i nie zostawia sposobu, żeby je odtworzyć. Pseudonimizacja tworzy też plik mapy. Dzięki niemu po odpowiedzi od AI przywrócisz prawdziwe nazwiska i numery. Mapę zapisujesz tylko u siebie.

### Jak przywrócić dane w odpowiedzi od AI?

Otwórz stronę „Przywróć”, wklej odpowiedź i wczytaj plik mapy. Znaczniki takie jak [OSOBA_1] wrócą do pierwotnej postaci. Jeśli AI użyje znacznika, którego nie ma w mapie, pokażemy go na liście.

### Dlaczego nie używacie AI do wykrywania danych?

Model językowy w przeglądarce ważyłby setki megabajtów i działałby wolno na słabszym komputerze. Reguły i słowniki dają ten sam wynik za każdym razem, a każdą z nich można przeczytać w kodzie.

### Czy formatowanie dokumentu Word zostanie zachowane?

Tak. Tekst zamieniamy w miejscu, więc style, tabele i pogrubienia zostają. Domyślnie usuwamy komentarze, akceptujemy śledzone zmiany i czyścimy autora w metadanych, bo tam też bywają dane osobowe.

### Co z plikami PDF?

Z PDF-a odczytujemy tekst i zapisujemy wynik jako TXT albo DOCX. Możesz też pobrać PDF z czarnymi paskami. Każda strona jest w nim obrazem, więc spod paska nie da się skopiować tekstu.

### Ile to kosztuje?

Nic. Projekt jest na licencji Apache 2.0.

### Narzędzie pominęło jakieś dane. Co zrobić?

Zgłoś to na GitHubie. Nie wklejaj prawdziwych danych: zastąp je zmyślonymi w tym samym formacie, na przykład innym nazwiskiem w tej samej odmianie.
