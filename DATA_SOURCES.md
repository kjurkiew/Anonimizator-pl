# Źródła danych słowników

Słowniki leżą w `packages/dictionaries/data/`. Build (`pnpm --filter @anonimizator/dictionaries build`) zamienia je na moduły JS. Jeśli istnieje `data/full/`, build używa go zamiast `data/sample/`.

## Zestaw próbny (w repozytorium)

| Plik | Zawartość | Pochodzenie |
|---|---|---|
| `first-names-m.txt`, `first-names-f.txt` | ok. 225 najczęstszych imion | wybór z publicznych statystyk imion w Polsce, przepisany ręcznie |
| `surnames.txt` | ok. 375 najczęstszych nazwisk (formy męskie) | wybór z publicznych statystyk nazwisk w Polsce, przepisany ręcznie |
| `common-word-surnames.txt` | nazwiska będące słowami pospolitymi | lista własna projektu |
| `cities.txt` | ok. 160 miast z formami odmiany | nazwy urzędowe miast, formy odmiany według zasad języka polskiego |
| `streets.txt` | ok. 60 częstych nazw ulic | lista własna projektu |

Pojedyncze imiona, nazwiska i nazwy miejscowości nie są danymi osobowymi; zestaw próbny nie zawiera połączeń imienia z nazwiskiem.

## Pełne dane (import)

| Zbiór | Wydawca | Adres | Licencja | Data pobrania |
|---|---|---|---|---|
| Lista imion występujących w rejestrze PESEL | Ministerstwo Cyfryzacji | https://dane.gov.pl/pl/dataset/1667 | do potwierdzenia przy imporcie (dane publiczne, warunki portalu dane.gov.pl) | do uzupełnienia |
| Nazwiska występujące w rejestrze PESEL | Ministerstwo Cyfryzacji | https://dane.gov.pl/pl/dataset/1681 | jak wyżej | do uzupełnienia |
| TERYT: SIMC (miejscowości) i ULIC (ulice) | Główny Urząd Statystyczny | https://eteryt.stat.gov.pl | do potwierdzenia przy imporcie | do uzupełnienia |

Import:

```sh
pnpm --filter @anonimizator/dictionaries import:pesel --first-m imiona_m.csv --first-f imiona_k.csv --surnames-m nazwiska_m.csv --surnames-f nazwiska_k.csv --min 20
pnpm --filter @anonimizator/dictionaries import:teryt --simc SIMC_Urzedowy.csv --ulic ULIC_Urzedowy.csv
pnpm --filter @anonimizator/dictionaries build
```

Po imporcie uzupełnij w tej tabeli datę pobrania i licencję, a w commicie opisz wersję zbioru.
