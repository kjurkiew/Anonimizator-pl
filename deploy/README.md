# Wdrożenie strony

Strona to katalog `apps/web/dist/` z plikami statycznymi. Serwer niczego nie przetwarza, więc wystarczy najmniejszy VPS albo darmowy hosting plików.

## Wariant A: własny VPS z Caddy

Zasoby: 1 vCPU, 512 MB–1 GB RAM, 10 GB SSD, Debian 12 albo Ubuntu 24.04.

1. Zainstaluj Caddy (pakiet z repozytorium Caddy) i `unattended-upgrades`:
   `sudo apt install caddy unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades`
2. Zapora: otwórz tylko 22, 80 i 443, np. `sudo ufw allow 22,80,443/tcp && sudo ufw enable`.
3. Skopiuj `deploy/Caddyfile` do `/etc/caddy/Caddyfile`, wpisz swoją domenę i uruchom `sudo systemctl reload caddy`. Caddy sam pobierze certyfikat TLS.
4. Katalog strony: `sudo mkdir -p /var/www/anonimizator && sudo chown deploy:deploy /var/www/anonimizator`.
5. Klucz wdrożeniowy: utwórz użytkownika `deploy`, dodaj jego klucz publiczny do `~deploy/.ssh/authorized_keys` z ograniczeniem do rsync w katalogu strony, np. przez `rrsync`:
   `command="rrsync /var/www/anonimizator",restrict ssh-ed25519 AAAA…`
6. W GitHubie dodaj sekrety `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS` (wynik `ssh-keyscan twoja-domena`). Workflow `deploy-web.yml` wyśle stronę po każdym pushu do `main`.

Konfiguracja nie ma dyrektywy `log`, więc Caddy nie zapisuje adresów odwiedzających.

## Wariant B: Cloudflare Pages

Darmowy plan wystarcza: ruch bez limitu, HTTPS i adres `*.pages.dev`. Działa też z prywatnym repozytorium. Pliki `deploy/_headers` i `deploy/_redirects` trafiają do `dist/` i ustawiają te same nagłówki i przekierowania co Caddy. Cloudflare widzi adresy IP odwiedzających, nie dokumenty.

1. Załóż konto na dash.cloudflare.com (wystarczy e-mail).
2. Utwórz token: My Profile → API Tokens → Create Token → Create Custom Token. Uprawnienie: Account → Cloudflare Pages → Edit. Skopiuj token.
3. W GitHubie: Settings → Secrets and variables → Actions → New repository secret, nazwa `CLOUDFLARE_API_TOKEN`. Dodaj też `CLOUDFLARE_ACCOUNT_ID`: token z samym uprawnieniem Pages nie odczyta go sam. ID to 32 znaki z adresu panelu (`dash.cloudflare.com/<ID>/…`) albo z prawej kolumny w Workers & Pages.
4. Opcjonalnie zmienna `CLOUDFLARE_PROJECT` (zakładka Variables) z nazwą projektu. Bez niej projekt nazywa się `anonimizator`, a strona ma adres `https://anonimizator.pages.dev`. Jeśli ta nazwa jest zajęta, Cloudflare doda losową końcówkę; adres pokaże log wdrożenia.
5. Actions → Deploy web → Run workflow. Potem strona aktualizuje się sama po każdym pushu do `main`.

Własna domena: w panelu Cloudflare Workers & Pages → projekt → Custom domains → Set up a domain. Nie włączaj Web Analytics, Rocket Loadera ani Email Obfuscation: wstrzykują skrypty, które CSP zablokuje.

## Wariant C: GitHub Pages

Bez własnych nagłówków: CSP działa wtedy tylko z `<meta>` w każdej stronie (bez `frame-ancestors`). Dla prywatnego repozytorium wymaga płatnego planu GitHub, więc lepiej wybrać wariant B.

## Sprawdzenie po wdrożeniu

`curl -sI https://twoja-domena/ | grep -i content-security-policy` ma pokazać regułę z `connect-src 'none'`.
