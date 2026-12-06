## Treści stron (kopia tekstów z apps/web/src/content/pl/ i packages/ui/src/i18n/pl.json)

### home.md

Tytuł karty: Anonimizator: usuń dane osobowe z dokumentu przed wysłaniem do AI
Opis: Bezpłatne narzędzie open source. Zamienia nazwiska, PESEL, NIP, adresy i numery kont w plikach DOCX, PDF i TXT na znaczniki. Działa w przeglądarce albo jako program na komputer. Plik nie trafia na żaden serwer.

H1: Usuń dane osobowe z dokumentu, zanim wyślesz go do AI
Lead: Wgraj plik DOCX, PDF albo TXT. Narzędzie znajdzie imiona i nazwiska, numery PESEL i NIP, adresy, telefony oraz numery kont i zamieni je na znaczniki w rodzaju [OSOBA_1]. Całość dzieje się na twoim komputerze. Nie mamy serwera, który mógłby przyjąć twój plik.
Przyciski: Anonimizuj w przeglądarce | Pobierz program na Windows
Pod przyciskami: Bezpłatnie, bez rejestracji. Kod źródłowy na GitHubie.
Podpisy pól: seiji „1 Wgraj / DOCX, ODT, PDF, TXT / do 50 MB w przeglądarce”; matsuba „2 Sprawdź / każde trafienie podświetlone / dodasz lub odznaczysz fragment”; sora „3 Pobierz / plik ze znacznikami / mapa do przywrócenia danych”.

01 Twój plik zostaje u ciebie
Strona ładuje się raz. Potem cała praca odbywa się w przeglądarce, w osobnym wątku na twoim komputerze.
- Nasz serwer wysyła tylko pliki strony: HTML, skrypty i fonty. Nie ma na nim kodu, który przyjmuje dokumenty.
- Po załadowaniu strona nie może nawiązać żadnego połączenia sieciowego. Zakaz ustawia nagłówek Content-Security-Policy, a egzekwuje go twoja przeglądarka.
- Nie używamy ciasteczek ani narzędzi analitycznych. Nie wiemy, kto korzysta z narzędzia i jakie pliki wgrywa.
- Kod strony i programu jest publiczny. Instalator powstaje automatycznie na serwerach GitHuba z tego samego kodu, a do każdego wydania publikujemy sumę kontrolną.

02 Bez sztucznej inteligencji
Nie używamy modeli językowych ani uczenia maszynowego. Numery PESEL, NIP, REGON i numery kont sprawdzamy sumą kontrolną, tak jak robią to systemy bankowe i urzędowe. Imiona i nazwiska porównujemy ze słownikami zbudowanymi z publicznych danych rejestru PESEL i uwzględniamy odmianę: „Kowalski”, „Kowalskiego” i „Kowalskiemu” dostają ten sam znacznik. Ten sam plik daje za każdym razem ten sam wynik.

03 Co wykrywamy (tabela „Rodzaj danych | Jak rozpoznajemy”)
Numer PESEL | suma kontrolna i data urodzenia zapisana w numerze
NIP, REGON, KRS | suma kontrolna; z etykietą obok także numer z błędną sumą; przy KRS słowo „KRS” obok numeru
Numer konta (IBAN, NRB) | suma kontrolna; 26 cyfr w układzie 2 + 6 × 4 także bez „PL” i z błędną sumą
Dowód osobisty, paszport, prawo jazdy | format numeru, suma kontrolna i słowa obok, także w sąsiedniej komórce tabeli
Imię i nazwisko | słowniki, odmiana, słowa obok („powód”, „świadek”, „pan”); popularne imiona angielskie; imię i nazwisko w adresie strony („/jan-kowalski/”)
Adres | ulica z numerem, kod pocztowy, nazwa miejscowości, adres angielski („742 Evergreen Terrace”)
Nazwa firmy | forma prawna, np. „sp. z o.o.”, „S.A.”; nazwa w cudzysłowie po „pod firmą”
Telefon, e-mail, adres IP i MAC | format; telefony zagraniczne z prefiksem kraju
Numer rejestracyjny, VIN, księga wieczysta | format i słowa obok
Karta płatnicza | algorytm Luhna; z kodem CVV albo datą ważności obok także numer z błędną cyfrą kontrolną
Hasło, login, klucz API, kod CVV | etykieta („hasło:”, „login:”, „klucz API:”) i znane formaty kluczy
Dane o zdrowiu | rozpoznanie, kod ICD-10, grupa krwi, alergia, nazwy chorób, numer zwolnienia ZUS ZLA, numer PWZ lekarza
Partia, związek zawodowy, wyznanie | słowa obok („partii”, „związku zawodowego”, „wyznania”)
Numer SSN (USA) | format i reguły ważności numeru
Sygnatura akt | format; zamianę włączasz w ustawieniach

04 Czego narzędzie nie zrobi za ciebie
Żaden automat nie znajdzie wszystkich danych. Rzadkie nazwisko bez imienia, pseudonim, opis w rodzaju „sąsiad z trzeciego piętra” albo nietypowo zapisany numer mogą przejść niezauważone. Dlatego przed pobraniem pokazujemy cały tekst z zaznaczonymi trafieniami, a pominięty fragment dodasz jednym zaznaczeniem.
Zamiana nazwisk i numerów nie zawsze wystarczy, żeby nikt nie rozpoznał osoby. Jeśli dokument opisuje rzadkie zdarzenie, miejsce albo funkcję, sam kontekst może ją wskazać. Profil standardowy zamienia nazwę miejscowości tylko wtedy, gdy wiąże się z osobą albo umową („ur. w Krakowie”, „z siedzibą we Wrocławiu”). Profil ścisły zamienia też daty i każdą nazwę miejscowości.
Narzędzie nie odczytuje tekstu ze zdjęć ani skanów. Jeśli PDF jest skanem, zobaczysz ostrzeżenie, a te strony zostaną pominięte.

05 Sprawdź sam, że plik nie wychodzi z komputera
1. Otwórz narzędzie i poczekaj na komunikat „Gotowe. Możesz odłączyć internet”.
2. Wyłącz Wi-Fi albo odłącz kabel sieciowy.
3. Wgraj dokument, sprawdź wynik i pobierz go. Wszystko zadziała bez sieci.
Możesz też nacisnąć F12, otworzyć zakładkę Sieć i patrzeć na nią w trakcie pracy. Po załadowaniu strony nie pojawi się tam żadne nowe żądanie.

06 Program na komputer
Program robi to samo co strona, ale działa bez internetu od pierwszego uruchomienia, przetwarza całe foldery i zapisuje wyniki obok oryginałów.
Przycisk: Pobierz dla Windows 10 i 11. Linki: macOS, Linux, Wszystkie wersje na GitHubie.
Pod przyciskiem: Program nie ma jeszcze podpisu cyfrowego, więc przy pierwszym uruchomieniu Windows pokaże ostrzeżenie. Na stronie pobierania wyjaśniamy, jak sprawdzić, że plik pochodzi z naszego repozytorium.

07 Pytania i odpowiedzi (elementy details; pytanie | odpowiedź)
Czy wynik jest zgodny z RODO? | Narzędzie ogranicza dane osobowe, które przekazujesz dalej, ale nie ocenia, czy twój sposób przetwarzania jest zgodny z RODO. Wynik pseudonimizacji z mapą nadal jest daną osobową. Ocenę prawną zostaw osobie, która zna twoją sytuację.
Czym różni się anonimizacja od pseudonimizacji? | Anonimizacja zamienia dane na znaczniki i nie zostawia sposobu, żeby je odtworzyć. Pseudonimizacja tworzy też plik mapy. Dzięki niemu po odpowiedzi od AI przywrócisz prawdziwe nazwiska i numery. Mapę zapisujesz tylko u siebie.
Jak przywrócić dane w odpowiedzi od AI? | Otwórz stronę „Przywróć”, wklej odpowiedź i wczytaj plik mapy. Znaczniki takie jak [OSOBA_1] wrócą do pierwotnej postaci. Jeśli AI użyje znacznika, którego nie ma w mapie, pokażemy go na liście.
Dlaczego nie używacie AI do wykrywania danych? | Model językowy w przeglądarce ważyłby setki megabajtów i działałby wolno na słabszym komputerze. Reguły i słowniki dają ten sam wynik za każdym razem, a każdą z nich można przeczytać w kodzie.
Czy formatowanie dokumentu Word zostanie zachowane? | Tak. Tekst zamieniamy w miejscu, więc style, tabele i pogrubienia zostają. Domyślnie usuwamy komentarze, akceptujemy śledzone zmiany i czyścimy autora w metadanych, bo tam też bywają dane osobowe.
Co z plikami PDF? | Z PDF-a odczytujemy tekst i zapisujemy wynik jako TXT albo DOCX. Możesz też pobrać PDF z czarnymi paskami. Każda strona jest w nim obrazem, więc spod paska nie da się skopiować tekstu.
Ile to kosztuje? | Nic. Projekt jest na licencji Apache 2.0.
Narzędzie pominęło jakieś dane. Co zrobić? | Zgłoś to na GitHubie. Nie wklejaj prawdziwych danych: zastąp je zmyślonymi w tym samym formacie, na przykład innym nazwiskiem w tej samej odmianie.

Stopka: Anonimizator · wersja {version} ({commit}) · licencja Apache 2.0 · kod na GitHubie · prywatność · bez ciasteczek i analityki · motyw: jasny, ciemny, systemowy

### pl.json (narzędzie /app)

Tytuł karty: Anonimizuj dokument · Anonimizator
Stan: „Ładuję narzędzie…” → „Gotowe. Wszystko działa na tym urządzeniu, możesz odłączyć internet.”
Krok 1: Upuść pliki tutaj | albo wybierz je z dysku (na telefonie i tablecie sam przycisk: Wybierz pliki) | DOCX, ODT, PDF, TXT, MD, do 50 MB na plik
Krok 2: Tryb: Anonimizacja (dane zamieniamy na znaczniki, nie da się ich przywrócić) | Pseudonimizacja (dostajesz też plik mapy, żeby przywrócić dane w odpowiedzi od AI). Profil: Standardowy | Ścisły (zamienia dodatkowo daty, każdą nazwę miejscowości i sygnatury) | Do czatu AI (profil ścisły, kwoty, znaki spraw, sygnatury i nazwa pliku bez danych; pokazuje ostrzeżenie o poufności). Oznaczenie: [OSOBA_1] (zalecane do AI) | Inicjały J.K. | Czarny pasek. Opcje: Zamieniaj sygnatury akt | Ukrywaj kwoty | Ukrywaj parametry instalacji (moc, ilości, objętości) | Usuń obrazy z wyniku | Akceptuj śledzone zmiany (Word) | Usuń komentarze (Word). Nazwa pliku wynikowego: Zamień dane w nazwie | Nazwa neutralna (dokument-1.anon.docx). Lista własna: Frazy, które ukrywamy albo pomijamy w każdym dokumencie, np. nazwy klientów, projektów i dostawców. Lista działa w tej karcie, dopóki jej nie zapiszesz do pliku. | Wczytaj listę | Hasło do listy (opcjonalnie) | Otwórz listę | Zapisz listę | Na liście: {h} do ukrycia, {i} do pominięcia. | Do pliku trafiają też decyzje „Ukryj wszędzie” i „To nie są dane osobowe” z tej sesji. Z hasłem plik jest zaszyfrowany. | Lista jest zaszyfrowana. Wpisz hasło i kliknij „Otwórz listę”. | Hasło nie pasuje do tej listy. | To nie jest plik listy z Anonimizatora. Wybierz plik z końcówką .lista.json. Przycisk: Znajdź dane. Postęp: Czytam plik… → Szukam danych… → Gotowe: {n} trafień w {g} grupach
Krok 3: Sprawdź, co znaleźliśmy | Kliknij zaznaczenie, żeby je odznaczyć. Zaznacz tekst myszą, żeby ukryć pominięty fragment. Zmiana obejmuje wszystkie wystąpienia. | Grupy: Osoby, Identyfikatory, Adresy, Firmy, Kontakt, Inne | Wiersz: {nazwa} · {n} wystąpień | Menu: Ukryj wszędzie „{tekst}” · To nie są dane osobowe · Zmień typ
Baner poufności (nieblokujący, nad podglądem): Dokument zawiera oznaczenia poufności. Anonimizacja nie zwalnia z umowy o poufności. Przed wklejeniem do AI sprawdź, czy wolno to zrobić. | Znaleźliśmy {n} oznaczeń: | {dokument}, akapit {p}: „{cytat}” | {dokument}, nazwa pliku: „{cytat}” | i {n} w innych miejscach. Przypomnienie w kroku 4: Dokument ma oznaczenia poufności. Sprawdź, czy wolno go wkleić do AI.
Krok 4: Pobierz wynik | Kopiuj tekst | Pobierz mapę | Hasło do mapy (opcjonalnie) | Bez mapy nie przywrócisz danych. Nie wysyłaj jej do AI i nie dołączaj do wiadomości z dokumentem. | Skopiowano {n} znaków. | Nazwa pliku wyniku: {name} | Podgląd wyniku: Zaznacz fragment myszą albo klawiaturą i skopiuj tylko go. Fragment też sprawdzamy pod kątem pozostałości. | Kopiuj zaznaczony fragment | Najpierw zaznacz fragment w podglądzie wyniku. | W zaznaczonym fragmencie zostało „{word}”, które pasuje do ukrytych danych {tag}. Nie skopiowaliśmy go. Ukryj to słowo w kroku „Sprawdź” i zaznacz fragment jeszcze raz. | Przeglądarka nie pozwoliła skopiować tekstu. Kliknij w okno strony i spróbuj jeszcze raz. | Wyczyść wszystko → Usunąć pliki i wyniki z tej karty? Tej operacji nie da się cofnąć.
Komunikaty:
- doc: Nie obsługujemy formatu .doc. Otwórz plik w Wordzie, zapisz go jako .docx i wgraj ponownie.
- tooLarge: Ten plik ma {size} MB, a w przeglądarce limit wynosi 50 MB. Program na komputer nie ma tego limitu.
- scan: Strony {pages} nie zawierają tekstu i wyglądają na skan. Tych stron nie anonimizujemy.
- images: Dokument zawiera {n} obrazy. Nie sprawdzamy, co na nich jest. [Usuń obrazy z wyniku]
- broken: Nie udało się otworzyć pliku. Może być uszkodzony albo zabezpieczony hasłem.
- zipLimit: Plik po rozpakowaniu przekracza 200 MB. Przerwaliśmy odczyt, żeby nie zawiesić przeglądarki.
- gate: W wyniku zostało słowo „{word}” (akapit {p}), które pasuje do ukrytej osoby {tag}. Ukryj je albo oznacz jako inne słowo, a potem pobierz plik.
- gateName: W nazwie pliku zostało „{word}”, które pasuje do ukrytych danych {tag}. Wybierz nazwę neutralną albo ukryj to słowo.
- none: Nie znaleźliśmy danych osobowych. Przejrzyj tekst przed wysłaniem: rzadkie nazwiska mogą zostać nierozpoznane.
Liczebniki odmieniaj przez Intl.PluralRules("pl"): 1 obraz, 2–4 obrazy, 5 obrazów.

### przywroc.md

H1: Przywróć dane w odpowiedzi od AI
Wklej odpowiedź albo wgraj plik i dodaj mapę zapisaną przy pseudonimizacji. Podmiana dzieje się na tym urządzeniu.
Pola: Odpowiedź od AI | Plik mapy (.mapa-pii.json) | Hasło do mapy | Przywróć
Wynik: Przywrócono {n} znaczników. {k} znacznika nie ma w mapie: {lista}. Mógł go wymyślić model.
Błędne hasło: Hasło nie pasuje do tej mapy.

### pobierz.md

H1: Pobierz program
Program robi to samo co strona, ale działa bez internetu i przetwarza całe foldery.
Tabela „System | Plik | Uwagi”: Windows 10 i 11 (64-bit) | Anonimizator_{v}_x64-setup.exe | instalacja bez uprawnień administratora. Windows w firmie | Anonimizator_{v}_x64_pl-PL.msi | dla administratorów IT. macOS (Apple Silicon i Intel) | Anonimizator_{v}.dmg | przy pierwszym uruchomieniu kliknij ikonę prawym przyciskiem i wybierz „Otwórz”. Linux | .AppImage, .deb | bez dodatkowych wymagań.
H2: Ostrzeżenie Windows SmartScreen
Program nie ma jeszcze podpisu cyfrowego. Przy pierwszym uruchomieniu Windows może pokazać okno „System Windows ochronił ten komputer”. Kliknij „Więcej informacji”, a potem „Uruchom mimo to”.
Zanim to zrobisz, sprawdź plik:
1. Otwórz PowerShell w folderze Pobrane.
2. Wpisz `Get-FileHash .\Anonimizator_{v}_x64-setup.exe`.
3. Porównaj wynik z linijką w pliku SHA256SUMS.txt na stronie wydania na GitHubie. Oba ciągi muszą być identyczne.
Jeśli używasz GitHub CLI, sprawdź też atestację poleceniem `gh attestation verify Anonimizator_{v}_x64-setup.exe --repo {owner}/anonimizator-pl`. Potwierdza ona, że plik zbudował GitHub z kodu w tym repozytorium.
Odinstalowanie: Ustawienia → Aplikacje → Anonimizator → Odinstaluj.

### jak-to-dziala.md

H2: Co się dzieje po wgraniu pliku
1. Przeglądarka czyta plik z dysku. Nic nie jest wysyłane.
2. Z pliku wyciągamy tekst i zapamiętujemy, gdzie stał każdy fragment, żeby później podmienić go w tym samym miejscu.
3. Szukamy danych: numery sprawdzamy sumą kontrolną, nazwiska słownikiem i regułami odmiany, adresy, numery działek, kwoty i znaki spraw wzorcami.
4. Łączymy odmiany tej samej osoby w jeden wpis i szukamy wszystkich jej wystąpień.
5. Pokazujemy wynik do sprawdzenia.
6. Podmieniamy dane i jeszcze raz przeszukujemy wynik. Jeśli zostało cokolwiek z oryginału, blokujemy pobranie i pokazujemy to miejsce.
H2: Dlaczego strona nie może wysłać pliku
Serwer wysyła razem ze stroną nagłówek Content-Security-Policy z regułą `connect-src 'none'`. Przeglądarka odrzuca wtedy każdą próbę połączenia ze strony: zapytanie, wysyłkę formularza, połączenie WebSocket. Pełną regułę zobaczysz w narzędziach deweloperskich, w zakładce Sieć, w nagłówkach odpowiedzi dla dokumentu strony.
H2: Skąd są słowniki
Imiona i nazwiska pochodzą z publicznych wykazów rejestru PESEL w portalu dane.gov.pl, a nazwy miejscowości i ulic z rejestru TERYT prowadzonego przez GUS. Daty pobrania i licencje są w pliku DATA_SOURCES.md w repozytorium.
H2: Gdzie jest kod (tabela): packages/core | wykrywanie i podmiana danych; packages/formats | odczyt i zapis plików; apps/web | ta strona; apps/desktop | program na komputer; .github/workflows | jak powstaje instalator
H2: Kolory
Strona ma jasne, szarozielone tło, grafitowy tekst i jeden kolor akcentu: ciemną zieleń, którą oznaczamy przyciski, linki i znaczniki. W trybie ciemnym tło jest grafitowe, a zieleń jaśniejsza. Kolory i ich kontrast opisuje plik docs/DESIGN.md w repozytorium.

### prywatnosc.md

H1: Polityka prywatności
Nie zbieramy danych o tobie ani o twoich plikach.
Dokumenty, które wgrywasz, przetwarza wyłącznie twoja przeglądarka albo program na twoim komputerze. Nie trafiają do nas ani do nikogo innego.
Serwer strony wysyła tylko pliki strony i nie prowadzi dziennika odwiedzin. [Do uzupełnienia, jeśli hosting zapisuje adresy IP: nazwa dostawcy, cel i okres przechowywania.]
Nie używamy ciasteczek. W pamięci przeglądarki zapisujemy tylko ustawienia, na przykład wybrany motyw. Treści dokumentów tam nie trafiają.
Program na komputer nie łączy się z internetem i sam nie sprawdza aktualizacji. Nową wersję znajdziesz na stronie pobierania.
Administrator strony: [imię i nazwisko albo nazwa], [adres], [e-mail]. Ostatnia zmiana: [data].
(Zostaw placeholdery w nawiasach i dodaj w PROGRESS.md zadanie: przegląd prawny przed publikacją.)

### 404.md

Nie ma takiej strony. Przejdź do narzędzia albo na stronę główną.

### README (początek)

PL: Anonimizator usuwa dane osobowe z dokumentów DOCX, PDF, ODT i TXT, zanim wyślesz je do czatu AI. Działa w przeglądarce albo jako program na komputer. Nie używa AI ani serwera: wszystko dzieje się na twoim komputerze.
EN: Anonimizator removes personal data from Polish DOCX, PDF, ODT and TXT documents before you paste them into an AI chat. It runs in the browser or as a desktop app. It uses no AI models and no server; all processing happens on your machine.
