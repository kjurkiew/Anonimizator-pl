---
title: Pobierz program · Anonimizator
description: Program na Windows, macOS i Linux. Działa bez internetu, przetwarza całe foldery i zapisuje wyniki obok oryginałów.
---

# Pobierz program

Program robi to samo co strona, ale działa bez internetu i przetwarza całe foldery.

| System | Plik | Uwagi |
|---|---|---|
| Windows 10 i 11 (64-bit) | [Anonimizator_{v}_x64-setup.exe]({releases}) | instalacja bez uprawnień administratora |
| Windows w firmie | [Anonimizator_{v}_x64_pl-PL.msi]({releases}) | dla administratorów IT |
| <span id="macos"></span>macOS (Apple Silicon i Intel) | [Anonimizator_{v}.dmg]({releases}) | przy pierwszym uruchomieniu kliknij ikonę prawym przyciskiem i wybierz „Otwórz” |
| <span id="linux"></span>Linux | [.AppImage, .deb]({releases}) | bez dodatkowych wymagań |

## Ostrzeżenie Windows SmartScreen

Program nie ma jeszcze podpisu cyfrowego. Przy pierwszym uruchomieniu Windows może pokazać okno „System Windows ochronił ten komputer”. Kliknij „Więcej informacji”, a potem „Uruchom mimo to”.

Zanim to zrobisz, sprawdź plik:

1. Otwórz PowerShell w folderze Pobrane.
2. Wpisz `Get-FileHash .\Anonimizator_{v}_x64-setup.exe`.
3. Porównaj wynik z linijką w pliku SHA256SUMS.txt na stronie wydania na GitHubie. Oba ciągi muszą być identyczne.

Jeśli używasz GitHub CLI, sprawdź też atestację poleceniem `gh attestation verify Anonimizator_{v}_x64-setup.exe --repo {owner}/{repo}`. Potwierdza ona, że plik zbudował GitHub z kodu w tym repozytorium.

Odinstalowanie: Ustawienia → Aplikacje → Anonimizator → Odinstaluj.
