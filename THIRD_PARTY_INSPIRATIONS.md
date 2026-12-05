# Inspiracje

Kod Anonimizatora powstał od zera. Poniższe projekty były źródłem wzorców i pomysłów; nie kopiowaliśmy z nich kodu.

| Projekt | Licencja | Co przejęliśmy jako wzorzec | Czego nie przejęliśmy |
|---|---|---|---|
| [matematic-anonimizacja-pl](https://github.com/matematicsolutions/matematic-anonimizacja-pl) | Apache-2.0 | detektory z poziomem pewności; tryby anonimizacji i pseudonimizacji; bramka sprawdzająca, czy w wyniku nie został oryginał; paczka plików ze wspólną numeracją znaczników; przywracanie z raportem nieznanych znaczników; szyfrowanie mapy | mały słownik imion i słabą odmianę zastąpiły słowniki z rejestru PESEL i moduł odmiany; dodaliśmy DOCX, ODT i PDF |
| [thaler-ai](https://github.com/george7979/thaler-ai) | MIT | program w Tauri; instalatory z GitHub Releases; kategorie danych w interfejsie; mapa tylko w pamięci; przywracanie danych; brak telemetrii; opis ostrzeżenia SmartScreen | wykrywanie przez model językowy; lokalny serwer HTTP |
| [anon-legal-pl](https://github.com/apiotrowski-afk/anon-legal-pl) | Apache-2.0 | polskie identyfikatory z sumami kontrolnymi; sygnatury akt i IBAN; znaczniki `[OSOBA_1]`; obowiązkowy przegląd wyniku przez człowieka; rozróżnienie PDF z tekstem i skanu | spaCy i modele językowe |
| [avoid-ai-writing](https://github.com/conorbronsdon/avoid-ai-writing) | MIT | lista reguł i słów do unikania w tekstach, przeniesiona na polski w `docs/STYLE.md` | brak |

Wszystkie wymienione licencje pozwalają na ponowne użycie; mimo to nie przenosiliśmy kodu, więc nie ma tu not autorskich tych projektów.
