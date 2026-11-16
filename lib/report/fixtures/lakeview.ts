import type { CompanyData, PhotoData, ReportData } from "../context";
import type { Id } from "../../../convex/_generated/dataModel";
import { STARTER_DEFAULTS } from "../../starterDefaults";
import { LAKEVIEW_PHOTOS, LAKEVIEW_SECTIONS } from "./lakeview-findings";

// Transcription of docs/reference/inspection-report-reference-new-logo.pdf, used by `npm run render:fixture`
// to compare our output with the reference page by page. Photos use one sample roof image.

export const LAKEVIEW_COMPANY: CompanyData = {
  name: "John's Roofing",
  phone: "(312) 555-0148",
  email: "johnroofing@gmail.com",
  website: "",
  address: { street: "1820 W Fulton St", city: "Chicago", state: "IL", zip: "60612" },
  state: "IL",
  inBusinessSince: 2009,
  license: { number: "IL RC-104-018872", expiry: "03/31/2028" },
  insurance: { summary: "$2M GL / $1M Auto", note: "Cert. available on request" },
  certifications: [
    { name: "GAF Master Select", number: "" },
    { name: "RCI/IIBEC RRO", number: "No. 14882" },
  ],
  inspector: { name: "John Doe", title: "Project Estimator & Inspector", phone: "(312) 555-0148", email: "johnroofing@gmail.com" },
  defaults: STARTER_DEFAULTS,
};

const LAKEVIEW_TERMS = {
      useOfReport:
        "This report has been prepared for Lakeview Industrial Park LLC for the purposes set out in Section 01. It reflects conditions observed on July 28, 2026 and is subject to the limitations recorded in that section. It may be relied upon by the addressee, its insurers, and its professional advisers. It should be read in full; individual sections taken in isolation may be misleading.\n\nRoof conditions change. The findings, quantities, and condition rating in this report should not be relied upon more than twelve months from the date of issue without re-inspection, and should not be relied upon at all following any significant weather event.",
      pricingAndWorks:
        "This proposal is valid for the period stated on the cover. Work will be performed in accordance with manufacturer specifications, OSHA requirements, and the Chicago Building Code.\n\nFinal pricing is subject to inspection of concealed conditions. Any deck deterioration or hazardous material discovered after tear-off that falls outside the stated scope will be documented with photographs and priced in writing before that work proceeds. No additional work will be performed without written authorisation.\n\nThe client is responsible for providing reasonable site access, a staging area, and notice to tenants. Work will be performed during standard hours (7:00 AM – 4:00 PM, Monday through Friday) unless otherwise agreed in writing.\n\nCertificates of insurance and lien waivers will be provided upon request. Payment terms are Net-15 from invoice date. Balances outstanding beyond 30 days accrue interest at 1.5% per month.",
      notIncluded:
        "Structural deck replacement beyond isolated fastener repair; asbestos or hazardous material survey and abatement; interior ceiling or drywall repair; HVAC unit disconnect, reset, or condensate reconfiguration; lightning protection reinstatement; the roof hatch and skylight safety works recorded as D-05, which are quoted separately; and permit fees, which are billed at cost.",
      acceptance:
        "By signing below, the client accepts the scope of work, pricing, and terms described in this report and authorises John's Roofing to schedule the work. Signing also confirms the client has read the disclosure of interest in Section 01 and the limitations recorded in that section.",
};

export function lakeviewPhotos(url: string): PhotoData[] {
  return LAKEVIEW_PHOTOS.map(([defect, location, subject], i) => ({
    _id: `p${i + 1}`,
    url,
    location,
    subject,
    defectId: defect ? `d${defect}` : undefined,
  }));
}

export const LAKEVIEW_REPORT: ReportData = {
  ...LAKEVIEW_SECTIONS,
  terms: LAKEVIEW_TERMS,
  coverPhotoId: "p5" as Id<"photos">,
  reportNumber: "SCO-2026-0001",
  dateIssued: "2026-08-06",
  validDays: 30,
  client: {
    company: "Lakeview Industrial Park LLC",
    contactName: "David Reyner",
    role: "Property Manager",
    phone: "(312) 555-0192",
    email: "dreyner@lakeviewip.com",
  },
  property: { address: "4400 N Ravenswood Ave", city: "Chicago", state: "IL", zip: "60640" },
  instruction: {
    instructedBy: { name: "David Reyner", role: "Property Manager", company: "Lakeview Industrial Park LLC" },
    instructionDate: "2026-07-21",
    instructionNote: "Verbal, confirmed by email July 22",
    inspectionDate: "2026-07-28",
    inspectionNote: "08:10–13:40 · 78°F, partly cloudy, dry underfoot",
    rainfall: "July 26, 2026 — 0.41 in",
    rainfallNote: "48 hrs prior to inspection",
    areasSurveyed: "42,800 SF — 100% of roof area",
    areasNote: "No areas excluded from access",
    occupancy: "Warehouse tenanted, operating",
    occupancyNote: "No interior access to Unit C",
    background:
      "Two active water entry points were reported by the warehouse tenant in the northeast bay: the first in mid-June 2026 following a heavy rainfall event, the second on July 14. Both present as ceiling staining and intermittent dripping onto racked inventory. The tenant has placed containment under both locations and has raised the matter formally with the landlord.\n\nThe following background was provided by the instructing party and is relevant to the findings:",
    backgroundBullets: [
      "The building was constructed in 2004. The roof is believed to be original, giving an approximate age of 21 years at the date of inspection. No original roofing documentation, shop drawings, or warranty certificate could be located.",
      "Sealant repairs were carried out at an unrecorded number of roof penetrations in 2019 by a plumbing contractor engaged for unrelated works. No scope, invoice detail, or photographs of that work were available.",
      "There is no roof maintenance program in place and no record of any prior roof condition assessment. This report therefore establishes the baseline condition record for the asset.",
      "No insurance claim is currently lodged. The property manager has indicated a claim may be raised if storm damage is identified as a contributing cause.",
      "There is no active contractor dispute relating to the roof.",
    ],
    agreedScope: [
      "Full walkover visual survey of the entire 42,800 SF roof area, perimeter, and all rooftop equipment interfaces.",
      "Non-destructive moisture survey of the field of the roof using infrared thermography, verified by capacitance meter.",
      "Three destructive test cuts to confirm assembly build-up and insulation moisture content.",
      "Drainage assessment including drain condition, sump geometry, ponding evidence, and secondary drainage provision.",
      "Review of perimeter edge metal, parapet terminations, base flashing heights, and penetration details against code and manufacturer requirements.",
      "Rooftop fall-hazard observation at access points, skylights, and equipment service routes.",
      "Photographic record cross-referenced to each finding, and an annotated roof map.",
      "Prioritised scope of works with measured quantities sufficient for competitive quoting, plus budget pricing.",
    ],
    methodology:
      "The field of the roof was surveyed by infrared thermography during the evening thermal window on July 28 and cross-checked the following morning, using the approach described in ASTM C1153 for locating moisture in roofing systems. Anomalies were marked in the field and verified with a capacitance-type moisture meter. Three destructive test cuts were then taken at representative points — one within a flagged anomaly on the north bay, one within a flagged anomaly on the northeast bay, and one control cut in a clear area of the south bay. Each cut was patched with a compatible EPDM target patch on completion.\n\nMembrane thickness was measured at each core with a calibrated micrometer. Roof slope was measured at nine grid points with a 4 ft digital level. Base flashing and upturn heights were measured directly. Both drains were flow-tested with a metered hose. Deck condition was probed at each core location. All fourteen penetrations were individually inspected and photographed.",
    limitations: [
      { title: "Concealed conditions", text: "The deck, structure, and insulation are concealed beneath the membrane and were assessed only at the three core locations and by probe. Conditions elsewhere are inferred, not observed." },
      { title: "Structural capacity", text: "No structural engineering assessment was carried out. Ponding load, deck gauge adequacy, and joist condition are outside this scope. A structural engineer should be engaged if ponding depths increase." },
      { title: "Hazardous materials", text: "No asbestos, lead, or hazardous material sampling was performed. Given the 2004 construction date the risk is low, but a pre-demolition survey is recommended before any tear-off." },
      { title: "Interior finishes and MEP", text: "Ceiling, insulation, drywall, and electrical damage inside the building were not assessed. HVAC unit condition, curb interiors, and refrigerant lines are excluded." },
      { title: "Wind uplift testing", text: "No field uplift testing was carried out. Attachment adequacy is assessed by observation and calculation only." },
      { title: "Quantities", text: "Quantities in this report are measured from the roof plan and field dimensions and are sufficient for preliminary quoting. Contractors should verify critical dimensions before final pricing." },
      { title: "Interior access", text: "Unit C was not accessible on the day of inspection. Any water entry within that tenancy is not reflected in these findings." },
    ],
    disclosure:
      "John's Roofing is a roofing contractor and would carry out the remedial works recommended in this report if instructed. That is a financial interest in the findings, and it is disclosed here so it can be weighed.\n\nEvery finding in Section 05 is supported by a photograph, a measurement, and a cited code or standard clause, so that any part of it can be independently verified. If this report is to be used to support an insurance claim, a contractor dispute, or a capital expenditure decision that will be challenged, an assessment by an independent inspector with no interest in the remedial works will carry more evidential weight, and we will provide our raw survey data to assist that review at no charge.",
  },
  inspector: {
    name: "John Doe",
    title: "Project Estimator & Inspector",
    license: { number: "IL RC-104-018872", expiry: "03/31/2028" },
    certifications: [
      { name: "GAF Master Select", number: "" },
      { name: "RCI/IIBEC RRO", number: "No. 14882" },
    ],
    insurance: { summary: "$2M GL / $1M Auto", note: "Cert. available on request" },
  },
  roof: { system: "Ballasted EPDM", areaSqft: 42800 },
  rating: {
    factors: [
      { name: "Membrane integrity", weightPct: 25, score: 2, basis: "Four open seams, chalking and crazing, thickness at 80% of nominal" },
      { name: "Insulation & substrate", weightPct: 25, score: 1, basis: "39.7% of area saturated full depth; deck itself sound" },
      { name: "Drainage performance", weightPct: 15, score: 2, basis: "Ponding at both sumps, no secondary drainage, sub-minimum slope" },
      { name: "Details & terminations", weightPct: 15, score: 2, basis: "Termination bar exposed at 6 points, 11 of 14 penetrations sealant-dependent" },
      { name: "Code compliance", weightPct: 10, score: 3, basis: "Four recorded non-compliances, two original to construction" },
      { name: "Safety provisions", weightPct: 10, score: 1, basis: "No hatch guarding, no skylight protection, no anchor points" },
    ],
  },
};
