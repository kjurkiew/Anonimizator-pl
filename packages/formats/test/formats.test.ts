import { createEngine, type Engine } from '@anonimizator/core';
import { strToU8, zipSync } from 'fflate';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  allDocxText,
  BROWSER_LIMITS,
  DEFAULT_OFFICE_OPTIONS,
  detectFormat,
  FormatError,
  outputName,
  parseXml,
  readDocument,
  safeUnzip,
  sanitizeFileName,
  writeDocument,
} from '../src';
import { extractPdf } from '../src/pdf';
import { rectsFor } from '../src/redact';
import { decodeText } from '../src/text';
import { goldenDocx, goldenOdt, ORIGINALS } from './fixtures';

let engine: Engine;
beforeAll(async () => {
  engine = await createEngine();
});

const opts = { ...DEFAULT_OFFICE_OPTIONS, limits: BROWSER_LIMITS };

async function roundTrip(name: string, bytes: Uint8Array, o = opts) {
  const { format, model } = await readDocument(name, bytes, o);
  const result = engine.run([model]);
  const out = writeDocument(format, bytes, result.documents[0]!, o);
  return { format, model, result, out };
}

function unzipAll(bytes: Uint8Array): string {
  return Object.values(safeUnzip(bytes, BROWSER_LIMITS))
    .map((d) => new TextDecoder().decode(d))
    .join('\n');
}

describe('DOCX', () => {
  it('extracts text from runs, headers, footers, footnotes, alt text, links and metadata', async () => {
    const { model } = await readDocument('a.docx', goldenDocx(), opts);
    const all = model.segments.map((s) => s.text).join('\n');
    expect(all).toContain('Jan Kowalskiego nie dotyczy');
    expect(all).toContain('PESEL 44051401359');
    expect(all).toContain('Marek Kamiński');
    expect(all).toContain('NIP 526-104-08-28');
    expect(all).toContain('Świadek Tomasz Wójcik');
    expect(all).toContain('Zdjęcie Jana Kowalskiego');
    expect(all).toContain('mailto:jan.kowalski@example.com');
    expect(all).toContain('Pozew Jana Kowalskiego');
    expect(all).not.toContain('Usunięty numer konta'); // tracked deletion accepted
    expect(model.warnings).toEqual([{ code: 'images', params: { n: 1 } }]);
  });

  it('leaves no original anywhere in the unpacked result', async () => {
    const { out } = await roundTrip('a.docx', goldenDocx());
    const text = allDocxText(out.bytes, BROWSER_LIMITS);
    for (const o of ORIGINALS) expect(text, o).not.toContain(o);
    expect(text).toContain('[OSOBA_1]');
    expect(text).toContain('[PESEL_1]');
    expect(out.name).toBe('a.anon.docx');
  });

  it('keeps formatting: the marker goes into the first run, later runs lose their part', async () => {
    const { out } = await roundTrip('a.docx', goldenDocx());
    const xml = unzipAll(out.bytes);
    // The bold run that held "skiego" stays (formatting kept) but is empty now.
    expect(xml).toContain('<w:b/></w:rPr><w:t xml:space="preserve"/>');
    expect(xml).toMatch(/Powód: \[OSOBA_1\]<\/w:t>/);
  });

  it('removes comments, authors and the people list', async () => {
    const { out } = await roundTrip('a.docx', goldenDocx());
    const xml = unzipAll(out.bytes);
    expect(xml).not.toContain('w:commentReference');
    expect(xml).not.toContain('<w:comment ');
    expect(xml).not.toContain('w15:person');
    expect(xml).not.toMatch(/w:author="[^"]+"/);
  });

  it('anonymises comments when they are kept', async () => {
    const o = { ...opts, removeComments: false };
    const { out } = await roundTrip('a.docx', goldenDocx(), o);
    const xml = unzipAll(out.bytes);
    expect(xml).toContain('<w:comment ');
    expect(xml).not.toContain('Nowak');
    expect(xml).not.toContain('Lewandowska');
  });

  it('anonymises deleted text when tracked changes are kept', async () => {
    const o = { ...opts, acceptChanges: false };
    const { out } = await roundTrip('a.docx', goldenDocx(), o);
    const xml = unzipAll(out.bytes);
    expect(xml).toContain('w:delText');
    expect(xml).not.toContain('1090 1014');
  });

  it('removes images and their relationships on request', async () => {
    const o = { ...opts, removeImages: true };
    const { out, model } = await roundTrip('a.docx', goldenDocx(), o);
    const files = Object.keys(safeUnzip(out.bytes, BROWSER_LIMITS));
    expect(files).not.toContain('word/media/image1.png');
    expect(unzipAll(out.bytes)).not.toContain('rIdImg');
    expect(model.warnings).toEqual([]);
  });

  it('produces a file that parses again', async () => {
    const { out } = await roundTrip('a.docx', goldenDocx());
    const again = await readDocument('b.docx', out.bytes, opts);
    expect(again.model.segments.length).toBeGreaterThan(5);
  });
});

describe('ODT', () => {
  it('anonymises body, spans, notes and metadata, drops tracked deletions and comments', async () => {
    const { out, model } = await roundTrip('a.odt', goldenOdt());
    expect(model.segments.map((s) => s.text)).toContain('Pozew Jana Kowalskiego');
    const xml = unzipAll(out.bytes);
    for (const o of [
      'Kowalski',
      'Kowal<',
      'Nowak',
      'Wiśniewski',
      'Kamiński',
      'Lewandowska',
      'Wójcik',
      '44051401359',
      '501 234 567',
      'jan.kowalski',
    ]) {
      expect(xml, o).not.toContain(o);
    }
    expect(xml).not.toContain('office:annotation');
    expect(xml).not.toContain('text:tracked-changes');
    const files = safeUnzip(out.bytes, BROWSER_LIMITS);
    expect(Object.keys(files)[0]).toBe('mimetype');
  });
});

describe('TXT and MD', () => {
  it('keeps paragraph separators and writes UTF-8', async () => {
    const src = 'Jan Kowalski\n\n\nPESEL 44051401359\nkoniec';
    const { out } = await roundTrip('a.txt', strToU8(src));
    expect(new TextDecoder().decode(out.bytes)).toBe('[OSOBA_1]\n\n\nPESEL [PESEL_1]\nkoniec');
  });

  it('decodes Windows-1250 and ISO-8859-2', () => {
    // "Śląsk" in Windows-1250: 8C 6C B9 73 6B; in ISO-8859-2: A6 6C B1 73 6B
    expect(decodeText(new Uint8Array([0x8c, 0x6c, 0xb9, 0x73, 0x6b]))).toEqual({
      text: 'Śląsk',
      encoding: 'windows-1250',
    });
    expect(decodeText(new Uint8Array([0xa6, 0x6c, 0xb1, 0x73, 0x6b]))).toEqual({
      text: 'Śląsk',
      encoding: 'iso-8859-2',
    });
  });

  it('can write DOCX from text', async () => {
    const { format, model } = await readDocument('a.md', strToU8('# Jan Kowalski'), opts);
    const r = engine.run([model]);
    const out = writeDocument(format, strToU8('# Jan Kowalski'), r.documents[0]!, opts, 'docx');
    expect(out.name).toBe('a.anon.docx');
    expect(allDocxText(out.bytes, BROWSER_LIMITS)).toContain('# [OSOBA_1]');
  });
});

describe('PDF', () => {
  async function makePdf(lines: string[], blankPage = false): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([595, 842]);
    lines.forEach((l, i) => page.drawText(l, { x: 50, y: 780 - i * 20, size: 12, font }));
    if (blankPage) doc.addPage([595, 842]);
    return doc.save();
  }

  it('extracts text with positions and warns about pages without text', async () => {
    const bytes = await makePdf(['Powod Jan Kowalski, PESEL 44051401359.'], true);
    const { model, pages } = await extractPdf(bytes, 'a.pdf');
    expect(model.segments[0]!.text).toContain('Jan Kowalski');
    expect(model.warnings).toEqual([{ code: 'scan', params: { pages: '2' } }]);
    const seg = model.segments[0]!.text;
    const start = seg.indexOf('Kowalski');
    const rects = rectsFor(pages[0]!, start, start + 8);
    expect(rects).toHaveLength(1);
    expect(rects[0]!.x).toBeGreaterThan(50);
    expect(rects[0]!.width).toBeGreaterThan(30);
  });

  it('writes PDF results as text', async () => {
    const bytes = await makePdf(['Powod Jan Kowalski, PESEL 44051401359.']);
    const { out } = await roundTrip('akta.pdf', bytes);
    expect(out.name).toBe('akta.anon.txt');
    expect(new TextDecoder().decode(out.bytes)).toContain('[OSOBA_1], PESEL [PESEL_1]');
  });
});

describe('input safety', () => {
  it('recognises unsupported formats', () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(() => detectFormat('a.doc', ole)).toThrow(expect.objectContaining({ code: 'doc' }));
    expect(() => detectFormat('a.rtf', strToU8('{\\rtf1 x}'))).toThrow(
      expect.objectContaining({ code: 'unsupported' }),
    );
    expect(detectFormat('a.txt', strToU8('x'))).toBe('txt');
  });

  it('rejects files over the browser limit', async () => {
    const big = new Uint8Array(51 * 1024 * 1024);
    await expect(readDocument('a.txt', big, opts)).rejects.toMatchObject({
      code: 'tooLarge',
      params: { size: 51 },
    });
  });

  it('stops a ZIP bomb', () => {
    const zeros = new Uint8Array(30 * 1024 * 1024);
    const bomb = zipSync({ 'word/document.xml': zeros }, { level: 9 });
    expect(() => safeUnzip(bomb, BROWSER_LIMITS)).toThrow(FormatError);
    expect(() => safeUnzip(bomb, BROWSER_LIMITS)).toThrow(
      expect.objectContaining({ code: 'zipLimit' }),
    );
  });

  it('stops archives with too many entries', () => {
    const files: Record<string, Uint8Array> = {};
    for (let i = 0; i < 5001; i++) files[`f${i}`] = new Uint8Array(1);
    expect(() => safeUnzip(zipSync(files), BROWSER_LIMITS)).toThrow(
      expect.objectContaining({ code: 'zipLimit' }),
    );
  });

  it('rejects XML with DOCTYPE or ENTITY', () => {
    expect(() => parseXml('<!DOCTYPE x [<!ENTITY a "b">]><x>&a;</x>')).toThrow(
      expect.objectContaining({ code: 'xmlEntity' }),
    );
    const evil = zipSync({
      'word/document.xml': strToU8(
        '<?xml version="1.0"?><!DOCTYPE w [<!ENTITY x SYSTEM "file:///etc/passwd">]><w:document/>',
      ),
    });
    return expect(readDocument('a.docx', evil, opts)).rejects.toMatchObject({ code: 'xmlEntity' });
  });

  it('reports broken files', async () => {
    await expect(
      readDocument('a.docx', strToU8('PK\u0003\u0004 broken'), opts),
    ).rejects.toMatchObject({ code: 'broken' });
  });

  it('sanitises file names', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('_.._etc_passwd');
    expect(outputName('a\u0000b<c>.docx', 'docx')).toBe('ab_c_.anon.docx');
  });

  it('survives random bytes (fuzzing)', async () => {
    let seed = 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const base = goldenDocx();
    for (let i = 0; i < 60; i++) {
      const b = base.slice();
      for (let k = 0; k < 20; k++) b[Math.floor(rand() * b.length)] = Math.floor(rand() * 256);
      try {
        await readDocument('f.docx', b, opts);
      } catch (e) {
        expect(e).toBeInstanceOf(FormatError);
      }
    }
  });
});
