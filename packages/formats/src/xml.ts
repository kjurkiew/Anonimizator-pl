import { DOMParser, XMLSerializer, type Document, type Element, type Node } from '@xmldom/xmldom';
import { FormatError } from './errors';

export type { Document, Element, Node };

/** Parses XML, rejecting DOCTYPE and ENTITY declarations (XXE, billion laughs) before parsing. */
export function parseXml(text: string): Document {
  if (/<!DOCTYPE/i.test(text) || /<!ENTITY/i.test(text)) throw new FormatError('xmlEntity');
  let failed = false;
  let doc: Document;
  try {
    doc = new DOMParser({
      onError: (level) => {
        if (level === 'fatalError') failed = true;
      },
    }).parseFromString(text, 'text/xml');
  } catch {
    throw new FormatError('broken');
  }
  if (failed || !doc.documentElement) throw new FormatError('broken');
  return doc;
}

export function serializeXml(doc: Document): string {
  let s = new XMLSerializer().serializeToString(doc);
  if (!s.startsWith('<?xml')) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s;
  return s;
}

/** All descendants with the qualified name, in document order. */
export function byTag(root: Document | Element, name: string): Element[] {
  return Array.from(root.getElementsByTagName(name)) as Element[];
}

export function closest(node: Node, name: string): Element | null {
  let n: Node | null = node.parentNode;
  while (n) {
    if (n.nodeType === 1 && (n as Element).tagName === name) return n as Element;
    n = n.parentNode;
  }
  return null;
}

export function remove(node: Node): void {
  node.parentNode?.removeChild(node);
}

/** Replaces an element by its children. */
export function unwrap(el: Element): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}
