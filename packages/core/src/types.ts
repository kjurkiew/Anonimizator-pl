/** Kinds of personal data the engine recognises. */
export type EntityType =
  | 'PERSON'
  | 'PESEL'
  | 'NIP'
  | 'REGON'
  | 'KRS'
  | 'IBAN'
  | 'ID_CARD'
  | 'PASSPORT'
  | 'CARD'
  | 'EMAIL'
  | 'URL'
  | 'IP'
  | 'PHONE'
  | 'PLATE'
  | 'VIN'
  | 'LAND_REGISTRY'
  | 'BIRTH_DATE'
  | 'DATE'
  | 'ADDRESS'
  | 'CITY'
  | 'COMPANY'
  | 'CASE_NUMBER'
  | 'MAC'
  | 'DRIVING_LICENSE'
  | 'DOCUMENT'
  | 'FOREIGN_ID'
  | 'SECRET'
  | 'HEALTH'
  | 'SENSITIVE';

export type Category = 'persons' | 'identifiers' | 'addresses' | 'companies' | 'contact' | 'other';

export const CATEGORY_OF: Record<EntityType, Category> = {
  PERSON: 'persons',
  PESEL: 'identifiers',
  NIP: 'identifiers',
  REGON: 'identifiers',
  KRS: 'identifiers',
  IBAN: 'identifiers',
  ID_CARD: 'identifiers',
  PASSPORT: 'identifiers',
  CARD: 'identifiers',
  VIN: 'identifiers',
  PLATE: 'identifiers',
  LAND_REGISTRY: 'identifiers',
  EMAIL: 'contact',
  URL: 'contact',
  IP: 'contact',
  PHONE: 'contact',
  ADDRESS: 'addresses',
  CITY: 'addresses',
  COMPANY: 'companies',
  BIRTH_DATE: 'other',
  DATE: 'other',
  CASE_NUMBER: 'other',
  MAC: 'contact',
  DRIVING_LICENSE: 'identifiers',
  DOCUMENT: 'identifiers',
  FOREIGN_ID: 'identifiers',
  SECRET: 'other',
  HEALTH: 'other',
  SENSITIVE: 'other',
};

/** Tag stem used in replacement markers such as [OSOBA_1]. */
export const TAG_OF: Record<EntityType, string> = {
  PERSON: 'OSOBA',
  PESEL: 'PESEL',
  NIP: 'NIP',
  REGON: 'REGON',
  KRS: 'KRS',
  IBAN: 'KONTO',
  ID_CARD: 'DOWOD',
  PASSPORT: 'PASZPORT',
  CARD: 'KARTA',
  EMAIL: 'EMAIL',
  URL: 'URL',
  IP: 'IP',
  PHONE: 'TELEFON',
  PLATE: 'REJESTRACJA',
  VIN: 'VIN',
  LAND_REGISTRY: 'KSIEGA',
  BIRTH_DATE: 'DATA_UR',
  DATE: 'DATA',
  ADDRESS: 'ADRES',
  CITY: 'MIEJSCOWOSC',
  COMPANY: 'FIRMA',
  CASE_NUMBER: 'SYGNATURA',
  MAC: 'MAC',
  DRIVING_LICENSE: 'PRAWO_JAZDY',
  DOCUMENT: 'DOKUMENT',
  FOREIGN_ID: 'ID_ZAGRANICZNY',
  SECRET: 'SEKRET',
  HEALTH: 'ZDROWIE',
  SENSITIVE: 'DANE_SZCZEGOLNE',
};

/** Polish display names for entity types, used in the UI. */
export const LABEL_OF: Record<EntityType, string> = {
  PERSON: 'Osoba',
  PESEL: 'PESEL',
  NIP: 'NIP',
  REGON: 'REGON',
  KRS: 'KRS',
  IBAN: 'Numer konta',
  ID_CARD: 'Dowód osobisty',
  PASSPORT: 'Paszport',
  CARD: 'Karta płatnicza',
  EMAIL: 'E-mail',
  URL: 'Adres strony',
  IP: 'Adres IP',
  PHONE: 'Telefon',
  PLATE: 'Numer rejestracyjny',
  VIN: 'VIN',
  LAND_REGISTRY: 'Księga wieczysta',
  BIRTH_DATE: 'Data urodzenia',
  DATE: 'Data',
  ADDRESS: 'Adres',
  CITY: 'Miejscowość',
  COMPANY: 'Firma',
  CASE_NUMBER: 'Sygnatura akt',
  MAC: 'Adres MAC',
  DRIVING_LICENSE: 'Prawo jazdy',
  DOCUMENT: 'Numer dokumentu',
  FOREIGN_ID: 'Numer zagraniczny',
  SECRET: 'Hasło lub klucz',
  HEALTH: 'Dane o zdrowiu',
  SENSITIVE: 'Dane szczególne',
};

/** A detected fragment of personal data. Offsets are UTF-16 indices into the segment text. */
export interface Span {
  start: number;
  end: number;
  type: EntityType;
  /** 0..1 */
  confidence: number;
  /** Detector or rule that produced the span. */
  source: string;
  text: string;
  /** Optional key used to group spans that denote the same real-world thing. */
  key?: string;
}

/** One unit of text from a document (usually a paragraph). */
export interface Segment {
  id: string;
  text: string;
  /** Free-form hint for the UI, e.g. "nagłówek", "przypis", "komentarz". */
  part?: string;
}

export interface DocumentModel {
  name: string;
  segments: Segment[];
  warnings: Warning[];
}

export type WarningCode = 'scan' | 'images' | 'embedded' | 'encoding' | 'cmap' | 'unsupported';

export interface Warning {
  code: WarningCode;
  /** Values interpolated into the message. */
  params?: Record<string, string | number>;
}

export type Mode = 'anonymize' | 'pseudonymize';
export type Profile = 'standard' | 'strict';
export type MarkerStyle = 'tag' | 'initials' | 'bar' | 'remove';

export interface Options {
  mode: Mode;
  profile: Profile;
  marker: MarkerStyle;
  /** Replace case numbers (sygnatury akt). Always on in the strict profile. */
  replaceCaseNumbers: boolean;
  /** Keep the year when replacing dates in the strict profile. */
  keepYear: boolean;
  /** Spans below this confidence are reported but not replaced by default. */
  minConfidence: number;
}

export const DEFAULT_OPTIONS: Options = {
  mode: 'anonymize',
  profile: 'standard',
  marker: 'tag',
  replaceCaseNumbers: false,
  keepYear: false,
  minConfidence: 0.5,
};

/** A user decision, applied as a rule across all documents in a batch. */
export type Decision =
  /** Hide every occurrence of the text (and its inflected forms for persons). */
  | { kind: 'hide'; text: string; type: EntityType }
  /** The text is not personal data: drop every span with this text. */
  | { kind: 'ignore'; text: string }
  /** Turn an entity on or off (all occurrences). */
  | { kind: 'toggle'; key: string; enabled: boolean }
  /** Change the type of an entity. */
  | { kind: 'retype'; key: string; type: EntityType };

/** A grouped entity: all spans that refer to the same person, number, address and so on. */
export interface Entity {
  key: string;
  type: EntityType;
  /** Canonical display form, e.g. the nominative. */
  label: string;
  /** Distinct surface forms seen in the documents. */
  forms: string[];
  /** Marker assigned to this entity, e.g. [OSOBA_1]. */
  tag: string;
  occurrences: number;
  enabled: boolean;
}

export interface Replacement {
  start: number;
  end: number;
  text: string;
  key: string;
}

export interface SegmentResult {
  id: string;
  original: string;
  output: string;
  spans: Span[];
  replacements: Replacement[];
}

export interface Leak {
  segmentId: string;
  start: number;
  end: number;
  text: string;
  entityKey: string;
  tag: string;
  /** 1-based paragraph number for messages. */
  paragraph: number;
}

export interface DocumentResult {
  name: string;
  segments: SegmentResult[];
  leaks: Leak[];
  warnings: Warning[];
}

export interface BatchResult {
  documents: DocumentResult[];
  entities: Entity[];
  report: Report;
  /** Present in pseudonymisation mode. */
  map?: PiiMap;
}

export interface Report {
  totalHits: number;
  groups: number;
  byType: Partial<Record<EntityType, number>>;
  byCategory: Partial<Record<Category, number>>;
}

export interface PiiMapEntry {
  tag: string;
  type: EntityType;
  original: string;
  forms: string[];
}

export interface PiiMap {
  format: 'anonimizator-pii-map';
  version: 1;
  createdAt: string;
  entries: PiiMapEntry[];
}
