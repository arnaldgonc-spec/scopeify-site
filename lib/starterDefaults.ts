import type { CompanyDefaults, CompanyProfile, RatingFactor } from "../convex/schema";

// Starter wording for a new company profile, modelled on docs/reference/inspection-report-reference.pdf.
// Written so it reads correctly for any contractor; every text is editable on /settings and per report.
export const STARTER_DEFAULTS: CompanyDefaults = {
  coverTagline: "Commercial Roofing & Waterproofing",
  methodology:
    "The full roof area was surveyed on foot, including the perimeter, all penetrations and all rooftop equipment " +
    "interfaces. Where moisture was suspected, the field of the roof was checked by infrared thermography and " +
    "verified with a capacitance-type moisture meter, following the approach described in ASTM C1153. Test cuts, " +
    "where taken, were patched with compatible material on completion. Measurements of membrane thickness, slope, " +
    "flashing heights and drain performance were taken directly on the day of inspection.",
  limitations: [
    {
      title: "Concealed conditions",
      text: "The deck, structure and insulation are concealed beneath the membrane and were assessed only at test cut locations and by probe. Conditions elsewhere are inferred, not observed.",
    },
    {
      title: "Structural capacity",
      text: "No structural engineering assessment was carried out. Ponding load, deck adequacy and joist condition are outside this scope.",
    },
    {
      title: "Hazardous materials",
      text: "No asbestos, lead or hazardous material sampling was performed. A pre-demolition survey is recommended before any tear-off.",
    },
    {
      title: "Interior finishes and MEP",
      text: "Interior ceilings, finishes and electrical systems were not assessed. HVAC unit condition, curb interiors and refrigerant lines are excluded.",
    },
    {
      title: "Wind uplift testing",
      text: "No field uplift testing was carried out. Attachment adequacy is assessed by observation only.",
    },
    {
      title: "Quantities",
      text: "Quantities are measured from the roof plan and field dimensions and are sufficient for preliminary quoting. Critical dimensions should be verified before final pricing.",
    },
  ],
  disclosure:
    "We are a roofing contractor and would carry out the remedial works recommended in this report if instructed. " +
    "That is a financial interest in the findings, and it is disclosed here so it can be weighed. Every finding is " +
    "supported by a photograph, a measurement or a cited code or standard, so that any part of it can be " +
    "independently verified. If this report is to support an insurance claim, a contractor dispute or a contested " +
    "capital expenditure decision, an assessment by an independent inspector will carry more evidential weight.",
  warranty: {
    manufacturer: { years: 10, note: "No-dollar-limit system warranty covering material and labor" },
    workmanship: { years: 5, note: "Our own warranty on installation, flashings and detail work" },
    leakResponse: { years: 2, note: "24-hour response on any reported leak, at no charge" },
  },
  warrantyCovers:
    "The manufacturer's no-dollar-limit warranty covers both material and labor with no dollar cap for the full " +
    "term. It requires that the system be installed by a certified contractor and inspected by a manufacturer's " +
    "representative at completion, both of which are included in this scope.",
  warrantyExcludes:
    "The warranty excludes damage from causes outside the roofing system: structural movement, deck failure, " +
    "ponding caused by settlement after installation, damage from other trades working on the roof, unauthorized " +
    "alterations or penetrations added after completion, and acts of God including hail, lightning and wind above " +
    "the design speed for the building. It also excludes consequential damage to interior finishes, inventory or " +
    "business operations resulting from a leak; that exposure sits with the building's property insurance.",
  completionDocs: [
    "Executed manufacturer warranty certificate",
    "Workmanship warranty, signed",
    "Material data sheets and batch records",
    "Photographic close-out record, all details",
    "Drain flow test results",
    "As-built roof plan with penetration schedule",
  ],
  nextSteps: [
    { title: "Sign & Return", text: "Sign the acceptance page and return it by email. No payment is due until the deposit invoice is issued." },
    { title: "Schedule & Permit", text: "We pull the permit and issue a firm start date, typically within 10 business days of signing." },
    { title: "Pre-Job Walk", text: "We walk the site with you to confirm staging, tenant access and work hours before the crew mobilizes." },
    { title: "Install & Close Out", text: "Works are completed on site, followed by the manufacturer inspection and delivery of the close-out package." },
  ],
  reinspection:
    "This report establishes the baseline condition record for the roof. We recommend a documented re-inspection " +
    "twelve months after completion, and every two years thereafter while the roof remains in good condition, " +
    "moving to annual once it shows deterioration. A post-storm inspection should follow any significant weather " +
    "event. Each re-inspection should sign off the findings in this report against their references and issue an " +
    "updated condition rating.",
  pricingNote: "Pricing is held for the validity period stated on the cover. Material costs are locked at deposit.",
  invoiceTerms:
    "Invoice terms Net-15. Pricing includes all materials, labor, equipment, disposal and warranty registration. " +
    "Permit fees billed at cost.",
  terms: {
    useOfReport:
      "This report has been prepared for the client named on the cover for the purposes set out in Section 01. It " +
      "reflects conditions observed on the date of inspection and is subject to the limitations recorded in that " +
      "section. It should be read in full; individual sections taken in isolation may be misleading. Roof conditions " +
      "change: the findings should not be relied upon more than twelve months from the date of issue without " +
      "re-inspection, or at all following any significant weather event.",
    pricingAndWorks:
      "This proposal is valid for the period stated on the cover. Work will be performed in accordance with " +
      "manufacturer specifications, OSHA requirements and the applicable building code. Final pricing is subject to " +
      "inspection of concealed conditions; anything discovered after tear-off that falls outside the stated scope will " +
      "be documented with photographs and priced in writing before that work proceeds. No additional work will be " +
      "performed without written authorization.",
    notIncluded:
      "Structural deck replacement beyond isolated fastener repair; asbestos or hazardous material survey and " +
      "abatement; interior ceiling or drywall repair; HVAC unit disconnect or reset; and permit fees, which are " +
      "billed at cost.",
    acceptance:
      "By signing below, the client accepts the scope of work, pricing and terms described in this report and " +
      "authorizes us to schedule the work. Signing also confirms the client has read the disclosure of interest and " +
      "the limitations recorded in Section 01.",
  },
};

// A blank profile prefilled with the starter wording, used for first-run onboarding.
export function emptyProfile(): CompanyProfile {
  return {
    name: "",
    phone: "",
    email: "",
    website: "",
    address: { street: "", city: "", state: "", zip: "" },
    state: "",
    inBusinessSince: undefined,
    license: { number: "", expiry: "" },
    insurance: { summary: "", note: "" },
    certifications: [],
    inspector: { name: "", title: "", phone: "", email: "" },
    defaults: structuredClone(STARTER_DEFAULTS),
  };
}

// The six weighted factors of reference Appendix B. Weights are editable per report but must total 100.
export const DEFAULT_FACTORS: RatingFactor[] = [
  { name: "Membrane integrity", weightPct: 25, score: undefined, basis: "" },
  { name: "Insulation & substrate", weightPct: 25, score: undefined, basis: "" },
  { name: "Drainage performance", weightPct: 15, score: undefined, basis: "" },
  { name: "Details & terminations", weightPct: 15, score: undefined, basis: "" },
  { name: "Code compliance", weightPct: 10, score: undefined, basis: "" },
  { name: "Safety provisions", weightPct: 10, score: undefined, basis: "" },
];
