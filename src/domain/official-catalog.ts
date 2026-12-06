export type OfficialCatalogKind = 'agent' | 'skill';

export type OfficialCatalogItem = {
  id: string;
  kind: OfficialCatalogKind;
  title: string;
  description: string;
  version: number;
};

export type OfficialCatalog = {
  items: OfficialCatalogItem[];
  candidates: OfficialCatalogItem[];
  manageable: string[];
};

export const OFFICIAL_CATALOG_DESCRIPTION_LIMIT = 200;
