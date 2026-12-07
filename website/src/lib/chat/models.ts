// Which OpenRouter models the chat may use. Only free models, checked twice:
//   1. by id: the id must end in ":free" or be the "openrouter/free" router;
//   2. by price: OpenRouter's public model list must show every price for that model as zero.
// A model that fails either check is never called. The model that actually answered is checked
// again after the call (the "openrouter/free" router picks one for us).
// Pure functions, shared by the API route and the unit tests.

/** Tried in this order. The first one that is verified free and answers is used. */
export const FREE_MODEL_CHAIN = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'openrouter/free',
] as const;

export type Pricing = Record<string, string | number | null | undefined>;
export type CatalogEntry = { id: string; pricing?: Pricing };

/** Free by name. */
export function isFreeId(id: string): boolean {
  return id === 'openrouter/free' || /^[a-z0-9._-]+\/[a-z0-9._:-]+:free$/i.test(id);
}

/** Free by price: there is a price list and every price in it is zero. */
export function isFreePricing(pricing: Pricing | undefined): boolean {
  if (!pricing) return false;
  const values = Object.values(pricing).filter((v) => v !== null && v !== undefined && v !== '');
  if (values.length === 0) return false;
  return values.every((v) => Number(v) === 0);
}

/** The chain, keeping only models that are free by name and by OpenRouter's listed price. */
export function verifiedFreeModels(chain: readonly string[], catalog: CatalogEntry[]): string[] {
  const byId = new Map(catalog.map((m) => [m.id, m]));
  return chain.filter((id) => isFreeId(id) && isFreePricing(byId.get(id)?.pricing));
}

/** After a call: the model that answered must also be free. */
export function servedModelIsFree(served: string | undefined, catalog: CatalogEntry[]): boolean {
  if (!served) return false;
  const entry = catalog.find((m) => m.id === served);
  if (entry) return isFreePricing(entry.pricing);
  // Not in the list under that exact id (routers sometimes report a dated variant): accept only a ":free" id.
  return /:free$/i.test(served);
}

/** Parse an override list such as "a/b:free, c/d:free". Paid ids are dropped here already. */
export function parseModelList(raw: string | undefined): string[] | null {
  if (!raw) return null;
  const ids = raw.split(',').map((s) => s.trim()).filter(Boolean).filter(isFreeId);
  return ids.length ? ids : null;
}
