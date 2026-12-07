# Anonimizator

Anonimizator removes personal data from Polish DOCX, PDF, ODT and TXT documents before you paste them into an AI chat. It runs in the browser, with nothing to install. It uses no AI models and no server; all processing happens on your machine.

## What it does

- Finds first names and surnames with Polish inflection ("Kowalski", "Kowalskiego" and "Kowalskiemu" are one person), PESEL, NIP, REGON, KRS, bank account, ID card, driving licence and payment card numbers, addresses (English ones too), companies, phone numbers (foreign ones too), e-mail, IP and MAC addresses, vehicle plates, VINs, land registry numbers, court case numbers, passwords and API keys, health data (diagnosis, ICD-10, sick notes, doctor licence numbers) and political party or trade union membership.
- In construction and energy project documents it also finds land parcel numbers, cadastral precincts, municipality names, amounts (also spelled out in words), case references, contract and application numbers, coordinates, farmer numbers and, when switched on, installation parameters such as `0,499 MWe`.
- Validates numbers with their checksums and matches names against dictionaries and inflection rules.
- Replaces data with markers such as `[OSOBA_1]`, initials or a black bar. Pseudonymisation also produces a map file so you can restore the data in the AI reply.
- Searches as soon as a file is dropped and shows the "Pobierz wynik" (download) button right under the file list; the button stays in view while you scroll the preview.
- Shows the whole text with every hit highlighted before download; a missed fragment is added with one selection.
- Searches the result again after replacement and blocks the download if any original survived.
- The "Do czatu AI" (AI chat) setting turns on the strict profile, amounts, case numbers and a file name without data in one click. It warns when a document carries confidentiality markings ("tajemnica przedsiębiorstwa", "NDA"), because anonymisation does not release you from a confidentiality agreement.
- A custom list keeps phrases to hide or to skip (client names, project code names) in a JSON file, optionally encrypted with a password.
- Data in the file name is replaced too: `Umowa_dzierzawy_Kowalski.docx` becomes `Umowa_dzierzawy_OSOBA_1.anon.docx`.
- A selected fragment of the result can be copied on its own; the same check runs on the fragment.

No automatic tool finds everything. A rare surname without a first name, or a description such as "the neighbour from the third floor", can slip through, so always review the result.

## Why the file stays on your computer

The server only delivers the page files. A `Content-Security-Policy` header with `connect-src 'none'` forbids the page from opening any network connection once it has loaded. A Playwright test in CI checks that no request is made while documents are processed.

## Building

Requirements: Node 22 and pnpm 10.

```sh
pnpm install
pnpm test
pnpm corpus
pnpm build
pnpm e2e
```

The interface and the documentation are in Polish. Code, identifiers and commit messages are in English.

## Licence

Apache 2.0. See LICENSE, NOTICE and DATA_SOURCES.md. Report vulnerabilities as described in SECURITY.md.
