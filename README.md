<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/banner-light.svg">
  <img src="docs/assets/banner-light.svg" alt="Anonimizator: przykład tekstu, w którym imię i nazwisko, PESEL i telefon zamieniono na znaczniki, a adres zakryto paskiem">
</picture>

<p>Anonimizator zamienia nazwiska, numery PESEL, NIP, adresy i numery kont w dokumentach na znaczniki, zanim wyślesz je do czatu AI. Działa w przeglądarce albo jako program na komputer, bez serwera i bez modeli językowych.</p>

[![CI](https://img.shields.io/github/actions/workflow/status/kjurkiew/Anonimizator-pl/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/kjurkiew/Anonimizator-pl/actions/workflows/ci.yml)
[![Wersja](https://img.shields.io/github/package-json/v/kjurkiew/Anonimizator-pl?style=flat-square&label=wersja)](https://github.com/kjurkiew/Anonimizator-pl/releases)
[![Licencja](https://img.shields.io/github/license/kjurkiew/Anonimizator-pl?style=flat-square&label=licencja)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.base.json)
[![Node](https://img.shields.io/badge/Node-22-5fa04e?style=flat-square&logo=nodedotjs&logoColor=white)](.nvmrc)
[![Ostatni commit](https://img.shields.io/github/last-commit/kjurkiew/Anonimizator-pl?style=flat-square&label=ostatni%20commit)](https://github.com/kjurkiew/Anonimizator-pl/commits/main)

[Demo](#demo) · [Funkcje](#funkcje) · [Typy danych](#obsługiwane-typy-danych) · [Szybki start](#szybki-start) · [Przykłady](#przykłady-użycia) · [Konfiguracja](#konfiguracja) · [Jak to działa](#jak-to-działa) · [English](README.en.md)

</div>

## Demo

<p align="center">
  <img src="docs/assets/demo.gif" alt="Nagranie ekranu: wgranie pliku pozew.txt, przycisk Znajdź dane, podgląd z podświetlonymi trafieniami i panelem bytów, menu trafienia Kowalskiego jako OSOBA_1, pobranie wyniku i plik pozew.anon.txt ze znacznikami" width="900">
</p>

Ten sam tekst przed i po anonimizacji. Wynik pochodzi z silnika projektu przy ustawieniach domyślnych; wszystkie dane są zmyślone.

**Przed**

```text
Powód Jan Kowalski, PESEL 69041961279, zam. ul. Długa 5, 00-950 Warszawa, tel. 598 970 994, e-mail jan.kowalski@example.com.

Pozwana: Budmax sp. z o.o. z siedzibą we Wrocławiu, NIP 495-022-79-96, rachunek PL69 1722 4268 3900 3773 9663 0919.

Kowalskiego reprezentuje adw. Anna Nowak. Dowód osobisty powoda: UGL619687.
```

**Po**

```text
Powód [OSOBA_1], PESEL [PESEL_1], zam. [ADRES_1], tel. [TELEFON_1], e-mail [EMAIL_1].

Pozwana: [FIRMA_1] z siedzibą we [MIEJSCOWOSC_1], NIP [NIP_1], rachunek [KONTO_1].

[OSOBA_1] reprezentuje adw. [OSOBA_2]. Dowód osobisty powoda: [DOWOD_1].
```

„Kowalskiego” w trzecim akapicie dostał ten sam znacznik co „Jan Kowalski” w pierwszym, bo silnik rozpoznaje odmianę nazwisk.

## Funkcje

- Przetwarza pliki DOCX, ODT, PDF, TXT i MD. W DOCX i ODT zamienia tekst w miejscu, więc style, tabele i pogrubienia zostają. Czyści też nagłówki, stopki, przypisy, komentarze i metadane autora.
- Rozpoznaje 37 typów danych. PESEL, NIP, REGON, IBAN, dowód osobisty, kartę płatniczą i VIN sprawdza sumą kontrolną. W dokumentach inwestycji budowlanych i energetycznych znajduje też numery działek, obręby, gminy, kwoty, znaki spraw, numery umów i wniosków, współrzędne i moc instalacji.
- Odmienia nazwiska: „Kowalski”, „Kowalskiego” i „Kowalskiemu” to jedna osoba i jeden znacznik w całej paczce plików.
- Nie używa sieci. Strona po załadowaniu ma zakaz połączeń (`connect-src 'none'`), a program Tauri nie ma uprawnień `http` ani `shell`.
- Nie używa modeli językowych. Reguły, sumy kontrolne i słowniki dają ten sam wynik dla tego samego pliku.
- Przed pobraniem pokazuje cały tekst z podświetlonymi trafieniami. Trafienie odznaczysz kliknięciem, a pominięty fragment dodasz, zaznaczając go myszą.
- Po podmianie przeszukuje wynik jeszcze raz. Jeśli zostało cokolwiek z oryginału, blokuje pobranie i kopiowanie, i wskazuje akapit.
- W trybie pseudonimizacji zapisuje mapę `.mapa-pii.json`, opcjonalnie zaszyfrowaną hasłem (AES-256-GCM). Dzięki niej przywrócisz dane w odpowiedzi od AI.
- Ustawienie „Do czatu AI” włącza jednym wyborem profil ścisły, kwoty, sygnatury i nazwę pliku bez danych. Ostrzega, gdy dokument ma oznaczenia poufności („tajemnica przedsiębiorstwa”, „NDA”), bo anonimizacja nie zwalnia z umowy o poufności.
- Lista własna zapamiętuje frazy do ukrycia i do pominięcia (nazwy klientów, projektów, kryptonimy) w pliku JSON, opcjonalnie zaszyfrowanym hasłem.
- Dane w nazwie pliku też zamienia: `Umowa_dzierzawy_Kowalski.docx` → `Umowa_dzierzawy_OSOBA_1.anon.docx`.

> [!WARNING]
> Żaden automat nie znajdzie wszystkich danych. Rzadkie nazwisko bez imienia, pseudonim albo opis w rodzaju „sąsiad z trzeciego piętra” mogą przejść niezauważone, więc wynik zawsze przejrzyj. Narzędzie nie odczytuje tekstu ze skanów i zdjęć: strony PDF bez warstwy tekstowej zostaną pominięte z ostrzeżeniem.

## Obsługiwane typy danych

Przykłady poniżej to prawdziwe wyniki silnika dla zmyślonych danych. Słowo przed numerem („PESEL”, „nr rej.”) jest częścią przykładu, bo przy części typów kontekst podnosi pewność albo jest warunkiem.

| Typ | Przykład wejścia | Wynik |
|---|---|---|
| Osoba | `Pozew wniósł Jan Kowalski. Kowalskiemu doręczono odpis.` | `Pozew wniósł [OSOBA_1]. [OSOBA_1] doręczono odpis.` |
| PESEL | `PESEL 69041961279` | `PESEL [PESEL_1]` |
| NIP | `NIP 495-022-79-96` | `NIP [NIP_1]` |
| REGON | `REGON 645775693` | `REGON [REGON_1]` |
| KRS | `KRS 0000301099` | `KRS [KRS_1]` |
| Numer konta (IBAN, NRB) | `rachunek PL69 1722 4268 3900 3773 9663 0919` | `rachunek [KONTO_1]` |
| Dowód osobisty | `dowód osobisty UGL619687` | `dowód osobisty [DOWOD_1]` |
| Paszport | `paszport nr EA1234567` | `paszport nr [PASZPORT_1]` |
| Prawo jazdy | `numer prawa jazdy 01234/24/0123` | `numer prawa jazdy [PRAWO_JAZDY_1]` |
| Karta płatnicza | `karta 4114 5298 0968 2555` | `karta [KARTA_1]` |
| Numer dokumentu (ZUS ZLA, PWZ) | `zwolnienie ZUS ZLA AZ 1234567` | `zwolnienie ZUS ZLA [DOKUMENT_1]` |
| Numer zagraniczny (SSN) | `SSN 123-45-6789` | `SSN [ID_ZAGRANICZNY_1]` |
| Adres | `zam. ul. Długa 5, 00-950 Warszawa` | `zam. [ADRES_1]` |
| Adres zagraniczny | `742 Evergreen Terrace, Springfield` | `[ADRES_1]` |
| Miejscowość | `z siedzibą we Wrocławiu` | `z siedzibą we [MIEJSCOWOSC_1]` |
| Firma | `Budmax sp. z o.o.` | `[FIRMA_1]` |
| Telefon | `tel. +44 20 7946 0958` | `tel. [TELEFON_1]` |
| E-mail | `e-mail jan.kowalski@example.com` | `e-mail [EMAIL_1]` |
| Osoba w adresie strony | `https://example.com/jan-kowalski/` | `https://example.com/[OSOBA_1]/` |
| Adres IP | `adres IP 192.168.10.24` | `adres IP [IP_1]` |
| Adres MAC | `MAC 00:1A:2B:3C:4D:5E` | `MAC [MAC_1]` |
| Numer rejestracyjny | `nr rej. WA 12345` | `nr rej. [REJESTRACJA_1]` |
| VIN | `VIN 1HGCM82633A004352` | `VIN [VIN_1]` |
| Księga wieczysta | `księga wieczysta WA1M/00012345/6` | `księga wieczysta [KSIEGA_1]` |
| Data urodzenia | `ur. 19.04.1969 r.` | `ur. [DATA_UR_1]` |
| Data (profil ścisły) | `Umowę zawarto 12 marca 2024 r.` | `Umowę zawarto [DATA_1]` |
| Sygnatura akt (po włączeniu) | `sygn. akt I C 123/24` | `sygn. akt [SYGNATURA_1]` |
| Hasło lub klucz | `hasło: Lato2024!` | `hasło: [SEKRET_1]` |
| Dane o zdrowiu | `Rozpoznanie: astma oskrzelowa.` | `Rozpoznanie: [ZDROWIE_1].` |
| Dane szczególne | `członek związku zawodowego NSZZ „Solidarność”` | `członek [DANE_SZCZEGOLNE_1]` |
| Działka ewidencyjna | `dz. nr 123/4 i 123/5` | `dz. nr [DZIALKA_1] i [DZIALKA_2]` |
| Działka (identyfikator TERYT) | `identyfikator 141201_1.0001.123/4` | `identyfikator [DZIALKA_1]` |
| Obręb, arkusz mapy | `obręb 0012, ark. mapy 3` | `obręb [OBREB_1], ark. mapy [OBREB_2]` |
| Gmina, powiat, sołectwo (profil ścisły) | `Urząd Gminy Kobylnica` | `Urząd Gminy [MIEJSCOWOSC_1]` |
| Kwota (profil ścisły albo „Ukrywaj kwoty”) | `150 000,00 zł (słownie: sto pięćdziesiąt tysięcy złotych 00/100)` | `[KWOTA_1] (słownie: [KWOTA_1])` |
| Znak sprawy, numer decyzji, umowy, wniosku | `znak: RI.6733.5.2025`, `umowa nr 12/2025/BG` | `znak: [ZNAK_1]`, `umowa nr [ZNAK_1]` |
| Współrzędne | `współrzędne 52.229676, 21.012229` | `współrzędne [WSPOLRZEDNE_1]` |
| Numer producenta rolnego (ARiMR) | `nr producenta 061234567` | `nr producenta [PRODUCENT_1]` |
| Parametr instalacji (po włączeniu) | `moc 0,499 MWe` | `moc [PARAMETR_1]` |
| Nazwa z listy własnej | `Projekt Zefir wchodzi w etap budowy.` | `[NAZWA_1] wchodzi w etap budowy.` |

<details>
<summary>Jak rozpoznajemy każdy typ i z jaką pewnością</summary>

Pełna tabela metod jest w [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#detektory). W skrócie:

- PESEL: wagi 1-3-7-9 i poprawna data z kodem stulecia (pewność 0,99); bez poprawnej sumy tylko ze słowem „PESEL” obok (0,75).
- NIP, REGON, KRS, IBAN: suma kontrolna; numer z błędną sumą tylko z etykietą obok, także w sąsiedniej komórce tabeli.
- Karta płatnicza: algorytm Luhna; bez Luhna tylko układ 4-4-4-4 z CVV albo datą ważności zaraz za numerem.
- Osoba: słowniki imion i nazwisk z publicznych danych rejestru PESEL, reguły odmiany, inicjały, słowa obok („powód”, „świadek”, „pan”). Nazwiska będące zwykłymi słowami (Wilk, Zając, Sobota) liczą się tylko z imieniem albo inicjałem.
- Miejscowość: w profilu standardowym tylko po „w”, „z”, „ur.”, „zam.”, „z siedzibą w”, i nie w nazwach instytucji („Sąd Rejonowy w …”); w profilu ścisłym każda nazwa ze słownika oraz nazwa po „gmina”, „Urząd Gminy”, „sołectwo”, „powiat”.
- Działka: numer po „dz.”, „dz. nr”, „działka nr”, „nr ewid.”; listy („12/3, 12/4 i 15”) i zakresy („123/1–123/5”) dają osobne trafienia. Identyfikator TERYT także bez wyzwalacza. Ułamki bez wyzwalacza („art. 12/3”, „udział 1/2”) zostają.
- Kwota: tylko z walutą („zł”, „PLN”, „EUR”, „euro”), więc procenty zostają. Ta sama wartość w różnym zapisie („150 tys. zł”, „150 000,00 zł”) i kwota słownie dostają ten sam znacznik.
- Znak sprawy: wzorzec JRWA („RI.6733.5.2025”) bez etykiety z pewnością 0,85; inne numery tylko po etykiecie („znak:”, „decyzja nr”, „umowa nr”, „nr wniosku”). Sygnatury sądowe zostają sygnaturami.
- Współrzędne: bez etykiety tylko para liczb w granicach Polski z co najmniej czterema miejscami po przecinku.

Trafienia z pewnością poniżej 0,5 widać w podglądzie jako odznaczone. Włączysz je jednym kliknięciem.

</details>

## Szybki start

Najprościej: otwórz stronę projektu i przejdź do `/app`, albo pobierz program ze strony [Releases](https://github.com/kjurkiew/Anonimizator-pl/releases). Żeby uruchomić stronę z kodu, potrzebujesz Node 22 i pnpm 10.

```bash
git clone https://github.com/kjurkiew/Anonimizator-pl.git
cd Anonimizator-pl
pnpm install
pnpm build
pnpm --filter @anonimizator/e2e serve
```

Otwórz <http://localhost:4173/app/>. Gdy zobaczysz „Gotowe. Wszystko działa na tym urządzeniu”, wgraj plik i kliknij „Znajdź dane”. Serwer z ostatniego polecenia wysyła stronę z tymi samymi nagłówkami bezpieczeństwa co wersja produkcyjna ([deploy/_headers](deploy/_headers)).

> [!TIP]
> Sprawdź sam, że plik nie wychodzi z komputera. Po komunikacie „Gotowe” wyłącz Wi-Fi albo otwórz w przeglądarce narzędzia deweloperskie (F12) na zakładce Sieć. Anonimizacja zadziała bez internetu i nie pojawi się żadne nowe żądanie.

## Przykłady użycia

### Dokument przed wysłaniem do AI

1. Wgraj jeden albo kilka plików. Znaczniki są wspólne dla całej paczki: ta sama osoba w dwóch plikach dostaje ten sam `[OSOBA_1]`.
2. Kliknij „Znajdź dane” i przejrzyj podgląd. Kliknięte trafienie można odznaczyć we wszystkich wystąpieniach, oznaczyć jako „To nie są dane osobowe” albo zmienić mu typ.
3. Pobierz wynik. Dostajesz plik w tym samym formacie z dopiskiem `.anon`, np. `umowa.anon.docx`. Dane znalezione w nazwie pliku też są zamienione.
4. Chcesz wkleić do czatu tylko część? Zaznacz ją w „Podglądzie wyniku” i kliknij „Kopiuj zaznaczony fragment”. Fragment też przechodzi przez bramkę.

### Dokument inwestycji do czatu AI

Wybierz profil „Do czatu AI”. Przykład dla zmyślonej umowy w pliku `Dzierzawa_Kowalski.docx`:

```text
Wejście:
Umowa dzierżawy nr UD/3/2025. Wydzierżawiający Jan Kowalski oddaje dz. nr 123/4 w obrębie Nowej Wsi,
gmina Kobylnica, za 12 500,00 zł rocznie; kara umowna 10%. Znak sprawy RI.6733.5.2025.

Wynik (plik Dzierzawa_OSOBA_1.anon.docx):
Umowa dzierżawy nr [ZNAK_1]. Wydzierżawiający [OSOBA_1] oddaje dz. nr [DZIALKA_1] w obrębie [OBREB_1],
gmina [MIEJSCOWOSC_1], za [KWOTA_1] rocznie; kara umowna 10%. Znak sprawy [ZNAK_2].
```

Procent kary zostaje, żeby AI mogło ocenić zapis. Jeśli dokument ma oznaczenie „poufne”, „tajemnica przedsiębiorstwa” albo „NDA”, nad podglądem pojawi się ostrzeżenie z miejscami trafień. Nie blokuje pobrania: decyzję, czy dokument wolno wkleić do AI, podejmuje człowiek.

Nazwy klientów, projektów i kryptonimy, których reguły nie znają, ukryj raz („Ukryj wszędzie”) i zapisz listę własną przyciskiem „Zapisz listę”. Przy następnym dokumencie wczytaj ją przed „Znajdź dane”.

### Pseudonimizacja i przywracanie odpowiedzi

W trybie „Pseudonimizacja” oprócz wyniku pobierasz plik mapy. Wysyłasz do AI tekst ze znacznikami:

```text
Powód [OSOBA_1], PESEL [PESEL_1], wnosi o zapłatę 12 000 zł od [FIRMA_1]
```

Odpowiedź od AI wklejasz na stronie `/przywroc` i wczytujesz mapę. Znaczniki wracają do pierwotnej postaci:

```diff
- Pozew [OSOBA_1] przeciwko [FIRMA_1] jest zasadny. [OSOBA_1] powinien dołączyć potwierdzenie przelewu.
+ Pozew Jan Kowalski przeciwko Budmax sp. z o.o. jest zasadny. Jan Kowalski powinien dołączyć potwierdzenie przelewu.
```

Znacznik, którego nie ma w mapie (bo model go wymyślił), zostaje na miejscu i pojawia się na liście.

> [!NOTE]
> Tekst po pseudonimizacji razem z mapą nadal jest daną osobową. Mapę trzymaj tylko u siebie: nie wysyłaj jej do AI i nie dołączaj do wiadomości z dokumentem.

<details>
<summary>Format pliku mapy</summary>

Mapa bez hasła to JSON:

```json
{
  "format": "anonimizator-pii-map",
  "version": 1,
  "createdAt": "2026-12-06T16:56:51.656Z",
  "entries": [
    { "tag": "OSOBA_1", "type": "PERSON", "original": "Jan Kowalski", "forms": ["Jan Kowalski"] },
    { "tag": "PESEL_1", "type": "PESEL", "original": "69041961279", "forms": ["69041961279"] },
    { "tag": "FIRMA_1", "type": "COMPANY", "original": "Budmax sp. z o.o.", "forms": ["Budmax sp. z o.o."] }
  ]
}
```

Z hasłem treść jest szyfrowana AES-256-GCM kluczem z PBKDF2-SHA256 (600 000 iteracji). Kod: [packages/core/src/map.ts](packages/core/src/map.ts).

</details>

### Program na komputer

Program Tauri robi to samo co strona i działa bez internetu od pierwszego uruchomienia. Przetwarza całe foldery, nie ma limitu 50 MB i zapisuje wyniki obok oryginałów. Pliki z `.anon.` w nazwie pomija, więc ponowne przetworzenie folderu nie anonimizuje wyników drugi raz.

<details>
<summary>Silnik w kodzie TypeScript (wewnątrz monorepo)</summary>

Pakiety nie są publikowane w npm; w obrębie repozytorium silnik wywołasz tak:

```ts
import { createEngine } from '@anonimizator/core';

const engine = await createEngine(); // ładuje słowniki raz
const result = engine.run(
  [{ name: 'pozew.txt', warnings: [], segments: [{ id: '0', text: 'Powód Jan Kowalski, PESEL 69041961279.' }] }],
  { mode: 'pseudonymize', marker: 'tag' },
);

result.documents[0].segments[0].output; // 'Powód [OSOBA_1], PESEL [PESEL_1].'
result.documents[0].leaks;              // [] (wynik bramki szczątkowej)
result.map;                             // mapa do przywrócenia danych
```

Odczyt i zapis plików (`extract`, `apply`) jest w `@anonimizator/formats`.

</details>

## Konfiguracja

Ustawienia wybierasz na ekranie przed kliknięciem „Znajdź dane”. Domyślne wartości są pogrubione w kolumnie „Wartości”.

| Ustawienie | Wartości | Co zmienia |
|---|---|---|
| Tryb | **Anonimizacja**, Pseudonimizacja | pseudonimizacja tworzy też plik mapy |
| Profil | **Standardowy**, Ścisły, Do czatu AI | ścisły zamienia dodatkowo daty, kwoty, każdą nazwę miejscowości i gminy oraz sygnatury akt; „Do czatu AI” to profil ścisły z kwotami, sygnaturami, nazwą pliku bez danych i ostrzeżeniem o poufności ([ADR 0007](docs/adr/0007-ai-chat-preset.md)) |
| Oznaczenie | **`[OSOBA_1]`**, inicjały `J.K.`, czarny pasek `█████` | czym zastępujemy dane; znaczniki działają najlepiej z AI |
| Zamieniaj sygnatury akt | **wyłączone** | w profilu standardowym sygnatury zostają |
| Zostaw rok w datach | **wyłączone** | w profilu ścisłym zamienia datę na znacznik z rokiem, np. `[DATA_1 2024]` |
| Ukrywaj kwoty | **wyłączone** w standardowym, **włączone** w ścisłym i „Do czatu AI” | kwoty z walutą i kwoty słownie; procenty zostają |
| Ukrywaj parametry instalacji | **wyłączone** we wszystkich profilach | moc (`MWe`, `kWp`), energia (`MWh/rok`), przepływ (`Nm3/h`), ilości (`t/rok`), objętości (`m3`) |
| Nazwa pliku wynikowego | **Zamień dane w nazwie**, Nazwa neutralna | neutralna daje `dokument-1.anon.docx` |
| Lista własna | pusta | plik `.lista.json` z frazami do ukrycia (z typem) i do pominięcia; opcjonalnie szyfrowany hasłem ([ADR 0008](docs/adr/0008-custom-list-file.md)) |
| Usuń obrazy z wyniku | **wyłączone** | usuwa obrazy z DOCX i ODT |
| Akceptuj śledzone zmiany, usuń komentarze (Word) | **włączone** | śledzone zmiany i komentarze też zawierają dane i autorów |
| Wynik z PDF | **TXT**, DOCX, PDF z czarnymi paskami | PDF z paskami ma strony jako obrazy, więc spod paska nie da się skopiować tekstu |
| Hasło do mapy | puste | szyfruje mapę w trybie pseudonimizacji |

<details>
<summary>To samo przy oznaczeniach innych niż znaczniki</summary>

```text
Oznaczenie „Inicjały”:
Powód J.K., PESEL [PESEL_1], zam. [ADRES_1], tel. [TELEFON_1], e-mail [EMAIL_1].
K. reprezentuje adw. A.N.. Dowód osobisty powoda: [DOWOD_1].

Oznaczenie „Czarny pasek”:
Powód █████, PESEL █████, zam. █████, tel. █████, e-mail █████.
█████ reprezentuje adw. █████. Dowód osobisty powoda: █████.
```

Inicjały dotyczą tylko osób; pozostałe typy dostają znaczniki.

</details>

<details>
<summary>Limity i zabezpieczenia plików</summary>

| Limit | Wartość |
|---|---|
| Rozmiar pliku w przeglądarce | 50 MB (program na komputer: bez limitu) |
| Archiwum DOCX, ODT po rozpakowaniu | 200 MB, do 5 000 wpisów, kompresja do 100:1 |
| XML z `DOCTYPE` albo `ENTITY` | odrzucany przed parsowaniem |
| Kodowanie TXT, MD | UTF-8, a przy błędzie Windows-1250 i ISO-8859-2; zapis w UTF-8 |
| PDF | pdf.js bez `eval` i bez skryptów; skany bez tekstu pomijane z ostrzeżeniem |

</details>

## Jak to działa

Silnik działa w Web Workerze, w przeglądarce albo w oknie programu. Adapter formatu dzieli dokument na segmenty, zwykle akapity. Silnik szuka w nich danych, łączy trafienia w byty i podmienia je. Adapter wpisuje wynik z powrotem do oryginalnego pliku.

```mermaid
flowchart TD
    A["Plik: DOCX, ODT, PDF, TXT, MD"] --> B["Adapter formatu: extract<br/>dokument dzielony na segmenty"]

    subgraph W["Web Worker, bez dostępu do sieci"]
        B --> C["Normalizacja i tokenizacja"]
        C --> D["Detektory: sumy kontrolne,<br/>słowniki, odmiana, kontekst"]
        D --> E["Rozstrzyganie nakładań<br/>i decyzje użytkownika z podglądu"]
        E --> F["Łączenie w byty<br/>i propagacja Aho-Corasick"]
        F --> G["Znaczniki i podmiana<br/>OSOBA_1, PESEL_1"]
        G --> H{"Bramka szczątkowa:<br/>czy coś zostało?"}
    end

    H -- "tak" --> J["Pobranie zablokowane,<br/>wskazany akapit"]
    H -- "nie" --> K["Adapter formatu: apply<br/>plik wynikowy .anon"]
    G -. "pseudonimizacja" .-> L["Mapa .mapa-pii.json"]
```

<details>
<summary>Kroki potoku po kolei</summary>

1. Normalizacja (`normalize.ts`): NFC, twarde i wąskie spacje, miękkie łączniki, ligatury z PDF. Każdy znak pamięta pozycję w oryginale.
2. Tokenizacja (`tokenize.ts`): skróty takie jak `ul.`, `sygn.`, `adw.` nie kończą zdania.
3. Detektory (`detectors/`): każdy zwraca fragment, typ i pewność 0–1.
4. Nakładania (`resolve.ts`): wygrywa wyższa pewność, potem dłuższy fragment, potem priorytet typu.
5. Decyzje użytkownika: lista własna z pliku, potem „Ukryj wszędzie” (z odmianą osób i miejscowości), „To nie są dane osobowe”, przełącznik bytu, zmiana typu.
6. Łączenie w byty: osoby po lemacie nazwiska i imienia, numery bez spacji i myślników.
7. Propagacja: automat Aho-Corasick ze wszystkimi formami bytów, także z wygenerowaną odmianą nazwisk, przeszukuje wszystkie dokumenty w paczce.
8. Znaczniki: numeracja per typ w kolejności pierwszego wystąpienia.
9. Podmiana w oryginalnym tekście segmentu.
10. Bramka szczątkowa: wynik przeszukujemy pod kątem wszystkich form, odmian i wersji „same cyfry”. Nazwa pliku przechodzi przez detekcję, propagację i bramkę jak jeszcze jeden akapit.
11. Raport z liczbą oznaczeń poufności i, przy pseudonimizacji, mapa.

Szczegóły, w tym reguły odmiany i decyzje projektowe, są w [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) i [docs/adr/](docs/adr/).

</details>

## Rozwój i testy

Wymagania: Node 22 (`.nvmrc`) i pnpm 10. Do programu na komputer także Rust i biblioteki Tauri 2 dla twojego systemu.

```bash
pnpm install       # zależności i hooki lefthook (commitlint, prettier, lint-copy)
pnpm lint          # ESLint i Prettier
pnpm lint:copy     # zakazane słowa w tekstach strony i programu
pnpm typecheck
pnpm test          # Vitest: testy jednostkowe i korpus
pnpm corpus        # metryki wykrywania (dwa przebiegi); progi w test/corpus/src/evaluate.ts
pnpm build         # strona w apps/web/dist
pnpm e2e           # Playwright i axe-core
```

<details>
<summary>Więcej poleceń</summary>

```bash
pnpm --filter @anonimizator/web dev                         # strona w trybie deweloperskim (Vite)
pnpm --filter @anonimizator/e2e exec playwright install chromium   # przeglądarka do testów e2e
pnpm --filter @anonimizator/desktop tauri build             # instalator dla bieżącego systemu
pnpm --filter @anonimizator/e2e demo                        # nagrywa docs/assets/demo.gif (po pnpm build; wymaga Pythona z Pillow)
```

</details>

| Katalog | Zawartość |
|---|---|
| `packages/core` | wykrywanie, odmiana, łączenie, podmiana, bramka, mapa |
| `packages/formats` | DOCX, ODT, PDF, TXT, MD i limity bezpieczeństwa |
| `packages/dictionaries` | słowniki imion, nazwisk, miejscowości i ulic |
| `packages/ui` | interfejs Svelte 5 wspólny dla strony i programu |
| `apps/web` | strona statyczna |
| `apps/desktop` | program Tauri 2 |
| `test/corpus`, `test/e2e` | korpus syntetyczny z metrykami i testy w przeglądarce |
| `deploy` | konfiguracja serwera i nagłówków |
| `docs` | architektura, wygląd, styl tekstów, decyzje (ADR), stan prac |

## Jak pomóc

Zgłoszenia i poprawki są mile widziane. Najczęściej przydaje się przykład danych, których narzędzie nie znalazło: użyj szablonu [„Pominięte albo błędnie wykryte dane”](https://github.com/kjurkiew/Anonimizator-pl/issues/new/choose).

- Nie wklejaj prawdziwych danych osobowych. Zastąp je zmyślonymi w tym samym formacie, np. innym nazwiskiem w tej samej odmianie.
- Każda zmiana idzie na osobnej gałęzi i przez pull request; commity w formacie [Conventional Commits](https://www.conventionalcommits.org/).
- Poprawka błędu zaczyna się od testu, który go odtwarza. Spadek metryk korpusu to błąd do naprawy.

Szczegóły: [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Podatności zgłaszaj według [SECURITY.md](SECURITY.md).

## Licencja

Apache 2.0, zobacz [LICENSE](LICENSE) i [NOTICE](NOTICE). Źródła danych słowników opisuje [DATA_SOURCES.md](DATA_SOURCES.md), a projekty, z których czerpaliśmy pomysły, [THIRD_PARTY_INSPIRATIONS.md](THIRD_PARTY_INSPIRATIONS.md).
