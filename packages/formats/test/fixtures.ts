/** Builds synthetic DOCX and ODT files for tests. All data is invented. */
import { strToU8, zipSync } from 'fflate';

const W =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"';

const run = (t: string, bold = false) =>
  `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${t}</w:t></w:r>`;

/** A DOCX with personal data in every place Word can hide it. */
export function goldenDocx(): Uint8Array {
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document ${W}><w:body>
<w:p>${run('Powód: Jan Kowal')}${run('skiego', true)}${run(' nie dotyczy. Powód Jan Kowalski, PESEL 4405')}${run('1401359.')}</w:p>
<w:p><w:commentRangeStart w:id="0"/>${run('Pozwana Anna Nowak, tel. 501 234 567.')}<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r></w:p>
<w:p><w:ins w:id="1" w:author="Piotr Wiśniewski" w:date="2024-01-01T00:00:00Z">${run('Dopisał Piotr Wiśniewski.')}</w:ins><w:del w:id="2" w:author="Piotr Wiśniewski" w:date="2024-01-01T00:00:00Z"><w:r><w:delText>Usunięty numer konta PL61 1090 1014 0000 0712 1981 2874.</w:delText></w:r></w:del></w:p>
<w:p>${run('Kontakt: ')}<w:hyperlink r:id="rIdLink"><w:r><w:t>jan.kowalski@example.com</w:t></w:r></w:hyperlink><w:r><w:tab/></w:r>${run('koniec')}<w:r><w:footnoteReference w:id="1"/></w:r></w:p>
<w:p><w:r><w:drawing><wp:inline><wp:docPr id="1" name="Obraz 1" descr="Zdjęcie Jana Kowalskiego"/><a:graphic><a:graphicData><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="x.png"/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>
<w:sectPr><w:headerReference w:type="default" r:id="rIdH"/><w:footerReference w:type="default" r:id="rIdF"/></w:sectPr>
</w:body></w:document>`;
  const header = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${W}><w:p>${run('Kancelaria adw. Marek Kamiński')}</w:p></w:hdr>`;
  const footer = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${W}><w:p>${run('NIP 526-104-08-28')}</w:p></w:ftr>`;
  const footnotes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes ${W}><w:footnote w:id="1"><w:p>${run('Świadek Tomasz Wójcik, ul. Długa 5, 00-950 Warszawa.')}</w:p></w:footnote></w:footnotes>`;
  const comments = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments ${W}><w:comment w:id="0" w:author="Katarzyna Lewandowska" w:initials="KL"><w:p>${run('Sprawdzić PESEL Anny Nowak 44051401359')}</w:p></w:comment></w:comments>`;
  const people = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w15:people ${W}><w15:person w15:author="Katarzyna Lewandowska"><w15:presenceInfo w15:providerId="None" w15:userId="Katarzyna Lewandowska"/></w15:person></w15:people>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Pozew Jana Kowalskiego</dc:title><dc:creator>Marek Kamiński</dc:creator><cp:lastModifiedBy>Katarzyna Lewandowska</cp:lastModifiedBy></cp:coreProperties>`;
  const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Company>Kancelaria Kamiński</Company><Manager>Marek Kamiński</Manager></Properties>`;
  const custom = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><property fmtid="{D5CDD505-2E9C-101B-9397-08002B2CF9AE}" pid="2" name="Klient"><vt:lpwstr>Jan Kowalski</vt:lpwstr></property></Properties>`;
  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLink" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="mailto:jan.kowalski@example.com" TargetMode="External"/><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/><Relationship Id="rIdH" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rIdF" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`;
  return zipSync({
    '[Content_Types].xml': strToU8(types),
    '_rels/.rels': strToU8(
      `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    ),
    'word/document.xml': strToU8(document),
    'word/header1.xml': strToU8(header),
    'word/footer1.xml': strToU8(footer),
    'word/footnotes.xml': strToU8(footnotes),
    'word/comments.xml': strToU8(comments),
    'word/people.xml': strToU8(people),
    'word/_rels/document.xml.rels': strToU8(rels),
    'word/media/image1.png': new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    'docProps/core.xml': strToU8(core),
    'docProps/app.xml': strToU8(app),
    'docProps/custom.xml': strToU8(custom),
  });
}

export function goldenOdt(): Uint8Array {
  const NS =
    'xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" xmlns:xlink="http://www.w3.org/1999/xlink"';
  const content = `<?xml version="1.0" encoding="UTF-8"?><office:document-content ${NS}><office:body><office:text>
<text:tracked-changes><text:changed-region text:id="c1"><text:deletion><office:change-info><dc:creator>Piotr Wiśniewski</dc:creator></office:change-info><text:p>Usunięty PESEL 44051401359</text:p></text:deletion></text:changed-region></text:tracked-changes>
<text:h>Pozew Jana <text:span>Kowal</text:span>skiego</text:h>
<text:p>Powód Jan Kowalski,<text:s text:c="2"/>tel. 501 234 567.<text:change text:change-id="c1"/></text:p>
<text:p>Pozwana Anna Nowak<office:annotation><dc:creator>Katarzyna Lewandowska</dc:creator><text:p>Notatka o Annie Nowak</text:p></office:annotation> odmówiła.<text:note><text:note-body><text:p>Świadek Tomasz Wójcik.</text:p></text:note-body></text:note></text:p>
<text:p><text:a xlink:href="mailto:jan.kowalski@example.com">napisz</text:a></text:p>
</office:text></office:body></office:document-content>`;
  const meta = `<?xml version="1.0" encoding="UTF-8"?><office:document-meta ${NS}><office:meta><meta:initial-creator>Marek Kamiński</meta:initial-creator><dc:creator>Marek Kamiński</dc:creator><dc:title>Sprawa Jana Kowalskiego</dc:title></office:meta></office:document-meta>`;
  return zipSync({
    mimetype: [strToU8('application/vnd.oasis.opendocument.text'), { level: 0 }],
    'content.xml': strToU8(content),
    'meta.xml': strToU8(meta),
    'META-INF/manifest.xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0"><manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/></manifest:manifest>',
    ),
  });
}

/** Names and numbers that must not survive anonymisation of the golden files. */
export const ORIGINALS = [
  'Kowalski',
  'Kowal',
  'Nowak',
  'Wiśniewski',
  'Kamiński',
  'Lewandowska',
  'Wójcik',
  '44051401359',
  '4405',
  '501 234 567',
  '526-104-08-28',
  'jan.kowalski',
  'Długa 5',
  '1090 1014',
];
