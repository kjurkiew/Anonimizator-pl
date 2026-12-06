# 0007. „Do czatu AI” jako zestaw opcji, nie trzeci profil

Status: przyjęta

## Kontekst

Polityka korzystania z AI może wymagać, żeby przed wklejeniem dokumentu do czatu ukryć dane osobowe i dane, po których łatwo rozpoznać projekt: działki, obręby, gminy, kwoty, znaki spraw, numery umów i współrzędne, a nazwa pliku nie zdradzała stron umowy. Użytkownik powinien to włączyć jednym wyborem. Do wyboru były: trzeci profil (`Profile = 'standard' | 'strict' | 'ai'`) albo nazwany zestaw opcji.

## Decyzja

„Do czatu AI” to zestaw opcji `AI_CHAT_PRESET` w `packages/core/src/types.ts`:

| Opcja | Wartość |
|---|---|
| `profile` | `strict` |
| `marker` | `tag` |
| `hideAmounts` | `true` |
| `replaceCaseNumbers` | `true` |
| `fileName` | `replace` |
| `warnConfidential` | `true` |
| `hideParameters` | `false` |

Działki, obręby, znaki spraw, współrzędne i numery producenta są włączone w każdym profilu. Gminy zamieniamy w profilu ścisłym, więc też tutaj.

Powody:

- Profil zmienia zachowanie detektorów (daty, każda miejscowość ze słownika, gminy). Ustawienie AI potrzebuje dokładnie zachowania profilu ścisłego. Trzeci profil oznaczałby gałęzie `profile !== 'standard'` w detektorach i jeszcze jeden wariant do sprawdzenia w korpusie, bez nowego zachowania.
- Zestaw opcji to dane, które czytają interfejs, testy i korpus. Ten sam obiekt sprawdza test jednostkowy, przebieg korpusu dla szablonów inwestycyjnych i test Playwright.
- Użytkownik widzi, co ustawienie włącza: po wyborze „Do czatu AI” przełączniki pokazują stan i można je zmienić, np. włączyć „Ukrywaj parametry instalacji”.

## Konsekwencje

- `Options` ma nowe pola: `hideAmounts` (puste znaczy „według profilu”), `hideParameters`, `fileName`, `warnConfidential`.
- Wynik silnika nie wie, czy użyto ustawienia AI. Interfejs pamięta wybór tylko po to, żeby zaznaczyć właściwą pozycję.
- Gdy polityka się zmieni, zmieniamy jeden obiekt i opis w README.
