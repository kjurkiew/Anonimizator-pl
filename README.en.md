# Anonimizator

Anonimizator removes personal data from Polish DOCX, PDF, ODT and TXT documents before you paste them into an AI chat. It runs in the browser or as a desktop app. It uses no AI models and no server; all processing happens on your machine.

## What it does

- Finds first names and surnames with Polish inflection ("Kowalski", "Kowalskiego" and "Kowalskiemu" are one person), PESEL, NIP, REGON, KRS, bank account, ID card, driving licence and payment card numbers, addresses (English ones too), companies, phone numbers (foreign ones too), e-mail, IP and MAC addresses, vehicle plates, VINs, land registry numbers, court case numbers, passwords and API keys, health data (diagnosis, ICD-10, sick notes, doctor licence numbers) and political party or trade union membership.
- Validates numbers with their checksums and matches names against dictionaries and inflection rules.
- Replaces data with markers such as `[OSOBA_1]`, initials or a black bar. Pseudonymisation also produces a map file so you can restore the data in the AI reply.
- Shows the whole text with every hit highlighted before download; a missed fragment is added with one selection.
- Searches the result again after replacement and blocks the download if any original survived.

No automatic tool finds everything. A rare surname without a first name, or a description such as "the neighbour from the third floor", can slip through, so always review the result.

## Why the file stays on your computer

The server only delivers the page files. A `Content-Security-Policy` header with `connect-src 'none'` forbids the page from opening any network connection once it has loaded. A Playwright test in CI checks that no request is made while documents are processed.

## Building

Requirements: Node 22 and pnpm 10; Rust and the Tauri system libraries for the desktop app.

```sh
pnpm install
pnpm test
pnpm corpus
pnpm build
pnpm e2e
pnpm --filter @anonimizator/desktop tauri build
```

The interface and the documentation are in Polish. Code, identifiers and commit messages are in English.

## Licence

Apache 2.0. See LICENSE, NOTICE and DATA_SOURCES.md. Report vulnerabilities as described in SECURITY.md.
