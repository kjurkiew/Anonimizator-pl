# 0002. Słowniki próbne w repozytorium, pełne dane z importu

Status: przyjęta

## Kontekst

Pełne listy imion i nazwisk z rejestru PESEL oraz miejscowości i ulic z TERYT ważą kilka MB i są publikowane na dane.gov.pl i stronach GUS. Środowisko, w którym powstał pierwszy commit, nie miało dostępu do tych serwerów.

## Decyzja

W repozytorium jest zestaw próbny (`packages/dictionaries/data/sample/`): około 225 imion, 375 nazwisk, 160 miejscowości z formami odmiany, 60 ulic i lista nazwisk będących słowami pospolitymi. Skrypty `import-pesel.mjs` i `import-teryt.mjs` przerabiają pobrane pliki CSV na `data/full/`. `build.mjs` wybiera `data/full/`, gdy istnieje.

Nazwiska spoza słownika łapie reguła końcówek (`-ski`, `-wicz`, `-czyk`…), sąsiedztwo imienia, inicjału albo wyzwalacza roli.

## Konsekwencje

Kompletność wykrywania rzadkich nazwisk bez imienia jest niższa niż po pełnym imporcie. Do zrobienia (lista w `PROGRESS.md`): uruchomić import i zatwierdzić `data/full/` po sprawdzeniu licencji.
