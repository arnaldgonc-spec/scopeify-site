import type { AssessmentRow, CompanyDefaults } from "../../convex/schema";
import type { Doc } from "../../convex/_generated/dataModel";

type SectionKey =
  | "assessment" | "defects" | "customReferences" | "roofMap" | "options" | "lineItems" | "upgrades"
  | "paymentTerms" | "warranty" | "conclusion" | "terms" | "narrative";
export type ReportSections = Required<Pick<Doc<"reports">, SectionKey>>;

// What a new report starts with for the sections added after the first wizard steps, prefilled from the
// company defaults. Shared by `reports.create` and the editor (which fills in drafts created before a
// section existed).

export const newId = (): string => crypto.randomUUID();

// The rows of reference Section 03, with generic requirements; the user records what was observed.
const ASSESSMENT_ROWS: [group: string, attribute: string, requirement: string, referenceIds: string[]][] = [
  ["Assembly", "Roof system type", "Record only", []],
  ["Assembly", "Membrane thickness", "≥ 75% of nominal for continued service", ["nrca-manual"]],
  ["Assembly", "Estimated age", "Typical service life for the system", ["nrca-manual"]],
  ["Assembly", "Deck", "No perforation or section loss", ["sdi-rd1"]],
  ["Assembly", "Insulation", "Code minimum R-value at replacement", ["iecc-c402-1-3"]],
  ["Assembly", "Insulation moisture", "Dry throughout", ["astm-c1153"]],
  ["Assembly", "Wet area extent", "< 10% for spot replacement to be viable", ["nrca-manual"]],
  ["Assembly", "Attachment method", "Per system design and wind zone", []],
  ["Assembly", "Vapor retarder", "As required for occupancy and climate zone", []],
  ["Drainage", "Roof slope (measured)", "1/4 in per ft min. for new low-slope construction", ["ibc-1507-12-1"]],
  ["Drainage", "Ponding", "Free of standing water within 48 hr", ["nrca-manual"]],
  ["Drainage", "Primary drains", "Sized to design rainfall; free-flowing", ["ipc-1106"]],
  ["Drainage", "Secondary (overflow) drainage", "Secondary drainage required where roof perimeter can impound water", ["ipc-1107", "ibc-1503-4"]],
  ["Drainage", "Strainer baskets", "Dome strainer at each drain", ["ipc-1105-1"]],
  ["Drainage", "Drain line flow test", "Free discharge", []],
  ["Perimeter & details", "Base flashing height", "8 in min. above finished roof surface", ["nrca-manual"]],
  ["Perimeter & details", "Parapet termination", "Continuously fastened and sealed termination", []],
  ["Perimeter & details", "Perimeter edge metal", "Edge system tested to ANSI/SPRI ES-1", ["ibc-1504-5"]],
  ["Perimeter & details", "Coping", "Sealed or covered joints, secure", ["spri-es1"]],
  ["Perimeter & details", "Penetrations", "Pre-molded boots or formed flashings; sealant supplementary only", ["nrca-manual"]],
  ["Perimeter & details", "Expansion joint", "Continuous, watertight", ["nrca-manual"]],
  ["Safety & ancillary", "Roof access", "Fall protection where work occurs within 15 ft of edge", ["osha-1910-28-b13"]],
  ["Safety & ancillary", "Skylights", "Skylight screen, cover, or guardrail", ["osha-1910-28-b3"]],
  ["Safety & ancillary", "Walkway protection", "Walkway pads on regular service routes", ["nrca-manual"]],
  ["Safety & ancillary", "Rooftop equipment", "Condensate piped to drain", ["imc-307-2"]],
  ["Safety & ancillary", "Lightning protection", "Secure attachment throughout", ["nfpa-780"]],
  ["Safety & ancillary", "Hazardous materials", "Pre-demolition survey before tear-off", []],
];

export function defaultAssessment(): AssessmentRow[] {
  return ASSESSMENT_ROWS.map(([group, attribute, requirement, referenceIds]) => ({
    id: newId(),
    group,
    attribute,
    observed: "",
    requirement,
    referenceIds,
    status: "",
    statusNote: "",
  }));
}

export function prefillSections(d: CompanyDefaults): ReportSections {
  return {
    assessment: defaultAssessment(),
    defects: [],
    customReferences: [],
    roofMap: { northArrow: true, caption: "", markers: [] },
    options: [],
    lineItems: [],
    upgrades: [],
    paymentTerms: {
      depositPct: 30,
      depositNote: "Due at signing — reserves crew and locks material pricing",
      progressPct: 40,
      progressNote: "Upon completion of tear-off and insulation",
      finalPct: 30,
      finalNote: "Upon substantial completion and warranty registration",
    },
    warranty: {
      ...d.warranty,
      covers: d.warrantyCovers,
      excludes: d.warrantyExcludes,
      completionDocs: d.completionDocs,
    },
    conclusion: { nextSteps: d.nextSteps, reinspection: d.reinspection, pricingNote: d.pricingNote },
    terms: d.terms,
    narrative: {
      instructionLead: "",
      executiveLead: "",
      summaryOfFindings: "",
      assessmentNote: "",
      mapNote: "",
      optionsLead: "",
      optionsAssessment: "",
      investmentLead: "",
      invoiceTerms: d.invoiceTerms,
      conclusionLead: "",
      conclusionBody: "",
      recommendationCallout: "",
    },
  };
}
