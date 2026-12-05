# Wygląd

Minimalistyczne narzędzie techniczne. Jasna mgła jako tło, grafitowy tekst i jedna zieleń (viridian), która oznacza tylko akcję i stan „zanonimizowane”. Jedynym motywem graficznym jest artefakt samego produktu: znacznik w rodzaju `[OSOBA_1]` i podświetlone trafienie. Bez cieni w trybie ciemnym, bez gradientów, zdjęć stockowych, ilustracji 3D i emoji. Implementacja: `packages/ui/src/theme/tokens.css`.

## Kolory

Paleta trzech barw w proporcji 90/9/1: powierzchnie, tekst, akcent. Kolory stanów i trafień to wyjątek funkcjonalny, używany w narzędziu i w przykładach.

Akcent pojawia się tylko na: przycisku głównym, linkach, pierścieniu fokusu, aktywnym kroku, znaczniku i stanie „gotowe”. Nagłówki mają kolor tekstu.

| Token | Jasny | Ciemny | Rola i kontrast |
|---|---|---|---|
| `--bg-canvas` | #F3F5F4 | #101514 | tło strony; tekst 16,4:1 / 16,2:1 |
| `--bg-surface` | #F9FAF9 | #161D1B | pola, karty |
| `--bg-surface-elevated` | #FFFFFF | #1D2624 | podgląd dokumentu, panele wysuwane (biel = kartka papieru) |
| `--bg-sunken` | #E6EBE9 | #0B0F0E | tło wciśnięte, wyłączone |
| `--border-subtle` | #D3DBD8 | #29332F | tylko linie ozdobne |
| `--border-strong` | #7A8783 | #6B7975 | obramowania kontrolek; co najmniej 3:1 |
| `--text-primary` | #131817 | #EDF1EF | tekst, nagłówki |
| `--text-secondary` | #3D4845 | #B8C3BF | tekst drugiego planu; 8,7:1 / 10,2:1 |
| `--text-muted` | #56625E | #95A29D | podpisy, stopka; 5,8:1 / 7,0:1 |
| `--accent-primary` | #116A5B | #3FB69E | przycisk główny, linki; 5,9:1 / 7,4:1 |
| `--accent-hover` | #0C5246 | #62CBB4 | najechanie |
| `--accent-pressed` | #093F36 | #36A08B | wciśnięcie |
| `--accent-subtle` | #DBEBE6 | #143A31 | tło znacznika, strefa upuszczania |
| `--on-accent` | #FFFFFF | #101514 | tekst na akcencie; 6,5:1 / 7,4:1 |
| `--focus-ring` | #116A5B | #62CBB4 | pierścień fokusu 2 px z odstępem 2 px |
| `--status-success` | #2E6A2A | #86CF86 | powodzenie |
| `--status-warning` | #8A5300 | #E2B45A | ostrzeżenie |
| `--status-error` | #A3301C | #F08F78 | błędy, blokada bramki |

Tryb ciemny: wyższa warstwa ma jaśniejsze tło, zamiast cieni są cienkie obramowania `--border-subtle`. W trybie jasnym cień (`--shadow-overlay`) ma tylko panel wysuwany i okno dialogowe.

Każda para tekst/tło ma kontrast co najmniej 4,5:1, a obramowania kontrolek co najmniej 3:1; axe sprawdza tekst w obu motywach.

Przejściowo: pola barw na stronie głównej, pasek kroków i strefa upuszczania w narzędziu korzystają jeszcze ze starych barw wzornika (`--seiji-500`, `--matsuba-700`, `--matsuba-100`, `--sora-500`, `--ink`, `--ink-strong`). Zmienią się w kolejnych etapach; nowy kod ich nie używa.

## Typografia

| Rola | Krój | Rozmiar |
|---|---|---|
| Nagłówki | Source Serif 4, 600 | H1 44/52 (telefon 32/40), H2 28/36, H3 20/28 |
| Tekst | Source Sans 3, 400 i 600 | 17/28, do 68 znaków w linii |
| Podpisy | Source Sans 3 | 14/20 |
| Znaczniki, kod | Source Code Pro | 15/24 |

Fonty: woff2, podzbiór latin + latin-ext, `font-display: swap`, z tego samego serwera.

## Układ

- Siatka 12 kolumn, maks. 1120 px, odstępy 24 px; telefon: jedna kolumna, margines 16 px.
- Odstępy co 8 px; między sekcjami 96 px (telefon 64 px).
- Sekcje strony głównej: cienka linia nad sekcją, nagłówek H2 (24/32) w pierwszych 4 kolumnach, treść w pozostałych 8. Bez ozdobnych numerów sekcji: numer pojawia się tylko tam, gdzie jest kolejność (kroki 1–3).
- Telefon (do 720 px): w nagłówku marka i przycisk „Otwórz narzędzie” w jednym wierszu, linki w drugim; przyciski hero na całą szerokość; pola barw jako niski pasek 72 px; stopka w dwóch wierszach bez kropek rozdzielających.
- Cele dotykowe co najmniej 40 px wysokości (linki nagłówka, przełącznik motywu, karty dokumentów, pola wyboru w ustawieniach).
- Narożniki 2 px, linie ozdobne 1 px `--border-subtle`, obramowania kontrolek 1 px `--border-strong`.
- Ruch tylko 150–200 ms (opacity, transform), wyłączany przez `prefers-reduced-motion`.

## Strona główna

Nagłówek: pasek zaczernienia i marka tekstowa „Anonimizator” (Source Serif), linki „Jak to działa”, „Pobierz”, „Kod na GitHubie”, przycisk „Otwórz narzędzie” (poza ekranem `/app`). Hero: po lewej H1, lead, przycisk główny i drugi obrysowany, notka; po prawej trzy przylegające pola seiji, matsuba, sora z trzywierszowymi podpisami. Dalej siedem sekcji i stopka.

## Ekran `/app`

Pasek stanu u góry; pasek kroków z trzech pól (aktywne wypełnione kolorem kroku, reszta obrysowana); strefa upuszczania z przerywaną ramką matsuba 2 px (na ekranie dotykowym bez napisu „Upuść”, z pełnym przyciskiem „Wybierz pliki”); po „Znajdź dane” strona przewija się do nagłówka „Sprawdź, co znaleźliśmy” i przenosi na niego fokus; podgląd (2/3) + panel bytów (1/3, na telefonie dolny wysuwany panel); dolny pasek z bramką i przyciskami.

## Oznaczenia trafień

| Typ | Tło (jasny / ciemny) | Podkreślenie (jasny / ciemny) |
|---|---|---|
| Osoba | #E3E9F3 / #1C2A3E | ciągłe #2F5487 / #93B3E3 |
| Firma | jak osoba | przerywane jak osoba |
| Identyfikator | #DBEBE6 / #143A31 | ciągłe #116A5B / #62CBB4 |
| Kontakt | jak identyfikator | przerywane jak identyfikator |
| Adres | #F3EAD4 / #332A17 | ciągłe #7A5A12 / #D9B66A |
| Inne | jak adres | przerywane jak adres |
| Odznaczone | brak | kropkowane `--unchecked-line` |
| Pozostałość z bramki | brak | obrys 2 px `--status-error` |

Typ jest też etykietą przy najechaniu i fokusie, więc kolor nie jest jedynym nośnikiem informacji.

## Grafiki

Znak marki i favicon: poziomy pasek zaczernienia w kolorze akcentu (18×10 px w nagłówku). Obraz OG 1200×630: hasło i jeden wiersz przed i po zamianie (`[OSOBA_1]`), skrypt `apps/web/scripts/og.cjs`. `theme-color`: #F3F5F4 w trybie jasnym, #101514 w ciemnym. Ikony: Lucide (ISC), tylko użyte, 20 px, linia 1,5 px.
