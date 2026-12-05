# Architektura

Anonimizator to jeden silnik TypeScript i dwie powłoki: statyczna strona (`apps/web`) i program Tauri (`apps/desktop`). Treść dokumentu krąży tylko między plikiem a silnikiem na komputerze użytkownika. Serwer i GitHub dostarczają wyłącznie kod.

## Pakiety

| Katalog | Odpowiedzialność | Gdzie działa |
|---|---|---|
| `packages/core` | normalizacja, tokenizacja, detektory, odmiana, łączenie bytów, propagacja, podmiana, bramka, mapa, przywracanie | Web Worker w przeglądarce i w oknie programu |
| `packages/formats` | odczyt i zapis DOCX, ODT, PDF, TXT, MD, limity bezpieczeństwa | jak wyżej |
| `packages/dictionaries` | słowniki imion, nazwisk, miejscowości i ulic jako moduły JS (gzip + base64) | build; wynik ładowany przez `import()` |
| `packages/ui` | komponenty Svelte 5, `tokens.css`, teksty `i18n/pl.json`, worker silnika | strona i program |
| `apps/web` | podstrony statyczne, ekran `/app`, `/przywroc`, nagłówki bezpieczeństwa | dowolny serwer plików |
| `apps/desktop` | okno Tauri 2, wybór plików i folderów, zapis obok oryginału | Windows, macOS, Linux |
| `test/corpus` | generator syntetycznego korpusu z `.gold.json`, metryki i progi | Node, CI |
| `test/e2e` | Playwright + axe-core | CI |

Zależności płyną w jedną stronę: `dictionaries` ← `core` ← `formats` ← `ui` ← `apps/*`. Silnik nie zna DOM, Node'a ani sieci.

## Potok silnika

Wejście to `DocumentModel`: nazwa pliku, lista segmentów (zwykle akapitów) i ostrzeżenia. Każdy segment ma identyfikator, po którym adapter formatu wie, gdzie wpisać wynik.

1. **Normalizacja** (`normalize.ts`). NFC, twarde i wąskie spacje, miękkie łączniki, znaki zerowej szerokości, ligatury z PDF, różne myślniki i apostrofy. Dla każdego znaku wyniku trzymamy zakres w oryginale (`starts`, `ends`), więc trafienia wracają na właściwe miejsce.
2. **Tokenizacja** (`tokenize.ts`). Słowa z łącznikiem i apostrofem są jednym tokenem. Kropka po skrócie z listy (`ul.`, `sygn.`, `art.`, `r.pr.`, `adw.`, `s.`, `c.`…) i po inicjale nie kończy zdania. Token wie, czy zaczyna zdanie.
3. **Detektory** (`detectors/`). Każdy zwraca `{start, end, type, confidence, source}`. Identyfikatory sprawdzamy sumą kontrolną; kontekst przed trafieniem („PESEL”, „NIP”, „tel.”, „ur.”, „nr rej.”) podnosi pewność albo jest warunkiem.
4. **Nakładania** (`resolve.ts`). Wygrywa wyższa pewność (zaokrąglona do 0,05), potem dłuższy fragment, potem priorytet typu. Adres i firma dostają premię, żeby osoba w nazwie ulicy („ul. Jana Pawła II”) nie wygrała z adresem.
5. **Decyzje użytkownika**. „Ukryj wszędzie” dodaje trafienia dla wszystkich wystąpień, „To nie są dane osobowe” usuwa trafienia o tym tekście, przełącznik włącza lub wyłącza cały byt, „Zmień typ” zmienia typ bytu.
6. **Łączenie w byty** (`pipeline.ts`, `assignKeys`). Osoby: klucz z lematu nazwiska i imienia. Samo nazwisko albo samo imię dołączamy do pełnej osoby, gdy jest tylko jedna pasująca. Numery porównujemy bez spacji i myślników.
7. **Propagacja**. Automat Aho-Corasick z wszystkimi formami bytów (dla osób także wygenerowana odmiana nazwiska) przeszukuje każdy segment każdego dokumentu w paczce. Numery szukamy wyrażeniem, które dopuszcza dowolne spacje i myślniki między cyframi.
8. **Znaczniki**. Numeracja per typ w kolejności pierwszego wystąpienia w paczce: `[OSOBA_1]`, `[PESEL_1]`. Inne oznaczenia: inicjały (`J.K.`), pasek (`█████`), usunięcie.
9. **Podmiana** w oryginalnym tekście segmentu, od lewej do prawej.
10. **Bramka szczątkowa**. Wynik każdego segmentu, z zamaskowanymi znacznikami, przeszukujemy pod kątem wszystkich form włączonych bytów, odmiany nazwisk i wersji „same cyfry”. Każde trafienie to `Leak`; interfejs blokuje wtedy pobranie i kopiowanie.
11. **Raport** i, w trybie pseudonimizacji, **mapa** (`PiiMap`).

### Detektory

| Typ | Metoda | Pewność |
|---|---|---|
| PESEL | 11 cyfr, wagi 1-3-7-9, data z kodem stulecia | 0,99; bez sumy, ale z „PESEL” obok 0,75 |
| NIP | 10 cyfr, formaty z myślnikami, prefiks PL, wagi 6-5-7-2-3-4-5-6-7 | 0,85–0,99 |
| REGON | 9 cyfr tylko ze słowem „REGON”; 14 cyfr także bez niego; z etykietą także błędna suma | 0,75–0,98 |
| KRS | 10 cyfr ze słowem „KRS” albo zaczynające się od 0000 | 0,8–0,97 |
| IBAN, NRB | mod 97, długość kraju; bez sumy: etykieta („konta”, „rachunku”) albo układ 2 + 6 × 4 | 0,75–0,99 |
| Dowód osobisty | 3 litery + 6 cyfr, wagi 7-3-1-9-7-3-1-7-3 | 0,93–0,99 |
| Paszport | 2 litery + 7 cyfr i słowo „paszport” (ADR 0003) | 0,92 |
| Karta | Luhn, 16 cyfr albo słowo „karta”; bez Luhna tylko 4-4-4-4 z CVV/„exp.” zaraz za numerem | 0,8–0,95 |
| VIN | 17 znaków bez I, O, Q; kontekst albo cyfra kontrolna | 0,85–0,97 |
| Nr rejestracyjny | wyróżnik województwa + kontekst („nr rej.”, „pojazd”) | 0,9 |
| Księga wieczysta | `XXXX/NNNNNNNN/C` (ADR 0003) | 0,96 |
| E-mail, URL, IP, telefon | wyrażenia regularne, kontekst | 0,4–0,99 |
| Data urodzenia | data + „ur.”, „urodzony”, „data urodzenia” | 0,96 |
| Data | tylko profil ścisły | 0,85–0,9 |
| Miejscowość | ścisły: każda ze słownika; standardowy: po „w/we/z/ur./zam./siedzibą w/lokalizacja:”, bez nazw instytucji („Sąd Rejonowy w …”); wszystkie formy propagowane | 0,8–0,85 |
| Osoba | słowniki, odmiana, inicjały, wyzwalacze ról, wielka litera | 0,5–0,97 |
| Adres | `ul./al./pl./os.` + nazwa + numer, kod pocztowy + miejscowość, znane ulice po „przy” | 0,85–0,95 |
| Firma | forma prawna + nazwa wstecz, prefiksy P.H.U. i podobne | 0,88–0,92 |
| Prawo jazdy | `NNNNN/RR/NNNN` + „prawa jazdy” (bez etykiety tylko zgłoszenie) | 0,45–0,95 |
| Numer dokumentu | ZUS ZLA (`AZ 1234567`), PWZ (7 cyfr) po etykiecie | 0,93–0,95 |
| Numer zagraniczny | SSN `NNN-NN-NNNN` z regułami ważności, słowo „SSN” podnosi pewność | 0,6–0,97 |
| Adres MAC | 6 par heksadecymalnych z `:`/`-` albo `xxxx.xxxx.xxxx` | 0,95 |
| Hasło lub klucz | etykieta („hasło:”, „login:”, „klucz API:”), formaty kluczy (Stripe, GitHub, AWS, Google, Slack, JWT, PEM), CVV | 0,92–0,97 |
| Dane o zdrowiu | „rozpoznanie:”, ICD-10 po etykiecie, grupa krwi, lista chorób, „alergia na …” | 0,85–0,92 |
| Dane szczególne | partia, związek zawodowy, wyznanie po słowach kluczowych | 0,8–0,85 |
| Osoba zagraniczna | lista popularnych imion angielskich + nazwisko; imię i nazwisko w ścieżce URL | 0,85–0,9 |
| Adres zagraniczny | numer + nazwa + Street/Avenue/Terrace…, opcjonalnie miasto, stan i ZIP | 0,9 |
| Sygnatura akt | repertorium z listy + numer/rok, cyfra rzymska albo „sygn.” | 0,85–0,96 |

Trafienia poniżej `minConfidence` (domyślnie 0,5) pokazujemy w podglądzie jako odznaczone.

Komórki tabel trafiają do silnika jako osobne segmenty, więc etykieta („Numer dowodu”) leży w poprzednim segmencie. Detektory numerów dostają tekst dwóch poprzednich segmentów jako lewy kontekst (`DetectContext.lead`); sięga on tylko do trafień blisko początku segmentu.

### Odmiana

`inflection.ts` opisuje paradygmaty: końcówkę lematu i listę końcówek form. Generacja: temat + każda końcówka. Lematyzacja: dla każdej końcówki, którą kończy się forma, temat + końcówka lematu jest kandydatem; kandydata sprawdzamy w słowniku i potwierdzamy, że generacja z niego daje tę formę. Reguły mogą więc nadgenerować, a słownik i potwierdzenie usuwają szum.

Obsługiwane: nazwiska przymiotnikowe `-ski/-cki/-dzki` i `-y/-i` (oba rodzaje), rzeczowniki spółgłoskowe z oboczności miejscownika (Piotrze, Pawle, Mazurze), ruchome „e” (Marek, Paweł, Wróbel, Stępień), męskie i żeńskie na `-a` z obocznościami (Agnieszce, Oldze, Marcie), `-ja` po samogłosce (Mai), liczba mnoga nazwisk (Nowakowie, Kowalscy), nieodmienne żeńskie nazwiska spółgłoskowe (Anna Nowak). Nazwiska podwójne odmieniamy częściami.

Nazwiska będące słowami pospolitymi (`common-word-surnames.txt`: Wilk, Zając, Sobota) liczą się tylko z imieniem, inicjałem albo wyzwalaczem obok.

## Formaty

Adapter ma dwie funkcje: `extract(bytes) → DocumentModel` i `apply(bytes, result, options) → bytes`. `apply` ponownie wyciąga segmenty w tej samej kolejności i wpisuje zamiany według identyfikatorów, więc wynik nie zależy od stanu z poprzedniego wywołania.

- **DOCX**: tekst akapitu sklejany z `w:t` z mapą offset → (węzeł, pozycja). Znacznik trafia do pierwszego węzła zakresu, reszta znaków znika z kolejnych. Części: dokument, nagłówki, stopki, przypisy, przypisy końcowe, komentarze, pola tekstowe, `w:instrText`, teksty alternatywne, cele hiperłączy, `docProps/*`, `word/people.xml`. Śledzone zmiany domyślnie akceptujemy, komentarze usuwamy, autorów czyścimy.
- **ODT**: `content.xml`, `styles.xml`, `meta.xml`; `text:p`, `text:h`, `text:span`, `text:s`, `text:tab`; adnotacje i śledzone zmiany jak w DOCX.
- **TXT, MD**: UTF-8, przy błędzie Windows-1250, potem ISO-8859-2. Zapis w UTF-8.
- **PDF**: pdf.js w tym samym workerze (bez zagnieżdżonego workera), `isEvalSupported: false`, bez skryptów. Wynik jako TXT, DOCX albo PDF z obrazów stron z czarnymi prostokątami (canvas + pdf-lib).

Limity: 50 MB na plik w przeglądarce, ZIP do 200 MB po rozpakowaniu, 5 000 wpisów, kompresja do 100:1. XML z `DOCTYPE` lub `ENTITY` odrzucamy przed parsowaniem.

## Strona i program

Strona to Vite + Svelte 5, wiele punktów wejścia (`/`, `/app/`, `/przywroc/`, `/pobierz/`, `/jak-to-dziala/`, `/prywatnosc/`, `404.html`). Podstrony informacyjne powstają w czasie budowania z `apps/web/src/content/pl/*.md`. Ekran `/app` po otwarciu ładuje worker silnika, słowniki i moduły formatów, a dopiero potem pokazuje „Gotowe”.

CSP (nagłówek i `<meta>`):

```
default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob: data:;
font-src 'self'; manifest-src 'self'; connect-src 'none'; form-action 'none'; frame-ancestors 'none';
base-uri 'none'; object-src 'none'; upgrade-insecure-requests
```

Program Tauri 2 używa tego samego interfejsu. Rust otwiera okna, pliki i foldery. Uprawnienia: `dialog`, `fs` zawężony do wybranych ścieżek, `opener` z listą dozwolonych adresów. Bez `http`, `shell`, `updater` i lokalnego serwera.

## Decyzje

Zobacz `docs/adr/`.
