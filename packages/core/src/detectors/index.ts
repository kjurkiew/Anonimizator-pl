import { detectAmounts } from './amount';
import { detectAddresses, detectCities, detectMunicipalities } from './address';
import { detectCompanies } from './company';
import { detectCoordinates } from './coordinates';
import { detectEmail, detectIp, detectMac, detectPhone, detectUrl } from './contact';
import type { Detector } from './context';
import { detectCaseNumbers, detectDates } from './dates';
import { detectForeignAddresses, detectForeignPersons } from './foreign';
import {
  detectCard,
  detectDocuments,
  detectDrivingLicense,
  detectForeignIds,
  detectIban,
  detectIdCard,
  detectKrs,
  detectLandRegistry,
  detectNip,
  detectPassport,
  detectPesel,
  detectPlate,
  detectRegon,
  detectVin,
} from './identifiers';
import { detectParcels, detectPrecincts } from './land';
import { detectFarmerIds, detectParameters } from './parameters';
import { detectPersons } from './person';
import { detectReferences } from './reference';
import { detectHealth, detectSecrets, detectSpecialCategories } from './sensitive';

export type { Detector, DetectContext, RawSpan } from './context';
export { PERSON_TRIGGERS } from './person';

export const DETECTORS: Record<string, Detector> = {
  pesel: detectPesel,
  nip: detectNip,
  regon: detectRegon,
  krs: detectKrs,
  iban: detectIban,
  idcard: detectIdCard,
  passport: detectPassport,
  card: detectCard,
  vin: detectVin,
  plate: detectPlate,
  kw: detectLandRegistry,
  email: detectEmail,
  url: detectUrl,
  ip: detectIp,
  phone: detectPhone,
  dates: detectDates,
  caseNumbers: detectCaseNumbers,
  addresses: detectAddresses,
  cities: detectCities,
  companies: detectCompanies,
  persons: detectPersons,
  mac: detectMac,
  drivingLicense: detectDrivingLicense,
  documents: detectDocuments,
  foreignIds: detectForeignIds,
  foreignPersons: detectForeignPersons,
  foreignAddresses: detectForeignAddresses,
  secrets: detectSecrets,
  health: detectHealth,
  special: detectSpecialCategories,
  parcels: detectParcels,
  precincts: detectPrecincts,
  amounts: detectAmounts,
  references: detectReferences,
  coordinates: detectCoordinates,
  municipalities: detectMunicipalities,
  parameters: detectParameters,
  farmerIds: detectFarmerIds,
};
