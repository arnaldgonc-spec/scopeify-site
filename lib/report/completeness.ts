import { computeRating, paymentTermsTotal } from "./derive";

// What must be filled in before a PDF can be generated. Shared by the Review step and the server check.
export interface CompletenessInput {
  client?: { company: string };
  property?: { address: string };
  instruction?: { inspectionDate: string };
  roof?: { system: string; areaSqft?: number };
  rating?: { factors: { weightPct: number; score?: number }[] };
  defects?: { title: string }[];
  paymentTerms?: { depositPct?: number; progressPct?: number; finalPct?: number };
}

export function missingRequired(r: CompletenessInput): string[] {
  const missing: string[] = [];
  if (!r.client?.company.trim()) missing.push("Client company");
  if (!r.property?.address.trim()) missing.push("Property address");
  if (!r.instruction?.inspectionDate) missing.push("Date of inspection");
  if (!r.roof?.system.trim()) missing.push("Roof system");
  if (!r.roof?.areaSqft) missing.push("Roof area");
  if (!computeRating(r.rating?.factors ?? [])) missing.push("Condition rating (score every factor; weights total 100%)");
  if (!r.defects?.some((d) => d.title.trim())) missing.push("At least one defect");
  const pct = r.paymentTerms ? paymentTermsTotal(r.paymentTerms) : 0;
  if (pct !== 0 && pct !== 100) missing.push(`Payment terms must total 100% (now ${pct}%)`);
  return missing;
}
