---
title: Jak to działa · Anonimizator
description: Co się dzieje z plikiem po wgraniu, dlaczego strona nie może go wysłać, skąd są słowniki i gdzie jest kod.
---

# Jak to działa

## Co się dzieje po wgraniu pliku

1. Przeglądarka czyta plik z dysku. Nic nie jest wysyłane.
2. Z pliku wyciągamy tekst i zapamiętujemy, gdzie stał każdy fragment, żeby później podmienić go w tym samym miejscu.
3. Szukamy danych: numery sprawdzamy sumą kontrolną, nazwiska słownikiem i regułami odmiany, adresy, numery działek, kwoty i znaki spraw wzorcami.
4. Łączymy odmiany tej samej osoby w jeden wpis i szukamy wszystkich jej wystąpień.
5. Pokazujemy wynik do sprawdzenia.
6. Podmieniamy dane i jeszcze raz przeszukujemy wynik. Jeśli zostało cokolwiek z oryginału, blokujemy pobranie i pokazujemy to miejsce.

## Dlaczego strona nie może wysłać pliku

Serwer wysyła razem ze stroną nagłówek Content-Security-Policy z regułą `connect-src 'none'`. Przeglądarka odrzuca wtedy każdą próbę połączenia ze strony: zapytanie, wysyłkę formularza, połączenie WebSocket. Pełną regułę zobaczysz w narzędziach deweloperskich, w zakładce Sieć, w nagłówkach odpowiedzi dla dokumentu strony.

## Skąd są słowniki

Imiona i nazwiska pochodzą z publicznych wykazów rejestru PESEL w portalu dane.gov.pl, a nazwy miejscowości i ulic z rejestru TERYT prowadzonego przez GUS. Daty pobrania i licencje są w pliku DATA_SOURCES.md w repozytorium.

## Gdzie jest kod

| Katalog | Zawartość |
|---|---|
| packages/core | wykrywanie i podmiana danych |
| packages/formats | odczyt i zapis plików |
| apps/web | ta strona |
| apps/desktop | program na komputer |
| .github/workflows | jak powstaje instalator |

## Kolory

Strona ma jasne, szarozielone tło, grafitowy tekst i jeden kolor akcentu: ciemną zieleń, którą oznaczamy przyciski, linki i znaczniki. W trybie ciemnym tło jest grafitowe, a zieleń jaśniejsza. Kolory i ich kontrast opisuje plik docs/DESIGN.md w repozytorium.
