// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Notizen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    inhalt?: string;
    kategorie?: LookupValue;
    prioritaet?: LookupValue;
    faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    anhang?: string;
    erledigt?: boolean;
  };
}

export const APP_IDS = {
  NOTIZEN: '69b7c3463b0c0ae8d8568835',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  notizen: {
    kategorie: [{ key: "allgemein", label: "Allgemein" }, { key: "arbeit", label: "Arbeit" }, { key: "privat", label: "Privat" }, { key: "ideen", label: "Ideen" }, { key: "aufgaben", label: "Aufgaben" }, { key: "sonstiges", label: "Sonstiges" }],
    prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'notizen': {
    'titel': 'string/text',
    'inhalt': 'string/textarea',
    'kategorie': 'lookup/select',
    'prioritaet': 'lookup/radio',
    'faelligkeitsdatum': 'date/date',
    'anhang': 'file',
    'erledigt': 'bool',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateNotizen = StripLookup<Notizen['fields']>;