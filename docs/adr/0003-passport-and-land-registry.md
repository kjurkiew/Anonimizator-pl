# 0003. Paszport i księga wieczysta bez sumy kontrolnej

Status: przyjęta

## Kontekst

Dla numerów paszportu i ksiąg wieczystych krążą opisy algorytmów cyfry kontrolnej, ale nie znalazłem urzędowego dokumentu, który by je potwierdzał.

## Decyzja

Paszport: wzorzec 2 litery + 7 cyfr i słowo „paszport” w 40 znakach przed numerem (pewność 0,92). Księga wieczysta: wzorzec `XXXX/NNNNNNNN/C` (kod sądu, 8 cyfr, cyfra kontrolna), pewność 0,96, bez sprawdzania cyfry kontrolnej. Format jest na tyle charakterystyczny, że fałszywe trafienia są rzadkie.

## Konsekwencje

Gdy pojawi się urzędowy opis algorytmu, dodamy walidator i obniżymy pewność numerów, które go nie przechodzą.
