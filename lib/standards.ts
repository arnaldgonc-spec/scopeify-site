// Curated codes & standards users can cite on defects and assessment rows (Appendix A of the report).
// IMPORTANT: these requirement summaries are Scopeify-supplied paraphrases and must be reviewed by a qualified
// roofing professional before launch. The AI never adds references; users pick from here or add their own.

export interface Standard {
  id: string;
  code: string; // full citation, e.g. "IBC 2021 §1503.4"
  short?: string; // shorter form for the assessment table, e.g. "NRCA MRS 2023"
  title: string;
  summary: string;
  publisher: string;
}

export const STANDARDS: readonly Standard[] = [
  { id: "ibc-1503-4", code: "IBC 2021 §1503.4", title: "Roof drainage", publisher: "ICC",
    summary: "Roofs must be drained, and where water can be impounded by the roof perimeter, a secondary drainage path must be provided." },
  { id: "ibc-1504-5", code: "IBC 2021 §1504.5", title: "Edge securement", publisher: "ICC",
    summary: "Perimeter edge metal on low-slope membrane roofs must be designed and tested to the ANSI/SPRI ES-1 wind-resistance standard." },
  { id: "ibc-1507-12-1", code: "IBC 2021 §1507.12.1", title: "Slope", publisher: "ICC",
    summary: "New low-slope roofs must be designed with a minimum fall of 1/4 in per foot to drainage points." },
  { id: "ipc-1105-1", code: "IPC 2021 §1105.1", title: "Drain strainers", publisher: "ICC",
    summary: "Roof drains must be fitted with a strainer sized to the drain outlet." },
  { id: "ipc-1106", code: "IPC 2021 §1106", title: "Drain sizing", publisher: "ICC",
    summary: "Primary drainage must be sized to the local design rainfall rate for the building's roof area." },
  { id: "ipc-1107", code: "IPC 2021 §1107", title: "Secondary drainage", publisher: "ICC",
    summary: "Where a parapet or other construction can impound water, overflow drains or scuppers must be provided, with the invert set above the primary drain level." },
  { id: "iecc-c402-1-3", code: "IECC 2021 Table C402.1.3", short: "IECC 2021 C402.1.3", title: "Envelope insulation", publisher: "ICC",
    summary: "Roofs with insulation entirely above deck in Climate Zone 5A require a minimum of R-30 continuous insulation." },
  { id: "asce-7-ch8", code: "ASCE 7-22 Ch. 8", title: "Rain loads", publisher: "ASCE",
    summary: "Rain load must be calculated on the assumption that the primary drainage system is blocked, using the secondary drainage level to establish the impounded depth." },
  { id: "asce-7-ch30", code: "ASCE 7-22 Ch. 30", title: "Wind, C&C", publisher: "ASCE",
    summary: "Components and cladding at roof perimeter and corner zones must be designed for substantially higher uplift pressures than the field of the roof." },
  { id: "astm-c1153", code: "ASTM C1153", title: "Moisture location", publisher: "ASTM",
    summary: "Standard practice for locating moisture in roofing systems using infrared imaging, including the thermal conditions required for a valid survey and the need for verification by other means." },
  { id: "spri-es1", code: "ANSI/SPRI ES-1", title: "Edge systems", publisher: "SPRI",
    summary: "Test method and performance requirement for roof edge metal and coping under wind load, with labelling of tested assemblies." },
  { id: "spri-rp4", code: "ANSI/SPRI RP-4", title: "Ballasted systems", publisher: "SPRI",
    summary: "Wind design standard for ballasted single-ply systems, setting ballast size and weight by building height, exposure, and roof zone." },
  { id: "nrca-manual", code: "NRCA Roofing Manual", short: "NRCA MRS 2023", title: "Membrane Roof Systems, 2023", publisher: "NRCA",
    summary: "Industry guidance on base flashing height (8 in minimum above the finished surface), penetration flashing detailing, drainage within 48 hours, walkway protection, and criteria for replacement rather than repair where a wet area exceeds a limited proportion of the roof." },
  { id: "fm-1-29", code: "FM Global DS 1-29", title: "Above-deck components", publisher: "FM Global",
    summary: "Loss prevention requirements for securement of roof deck and above-deck components, including fastener pull-out and plate specification." },
  { id: "sdi-rd1", code: "SDI RD1", title: "Steel roof deck", publisher: "SDI",
    summary: "Design manual for steel roof deck, including acceptance criteria for corrosion and section loss." },
  { id: "osha-1910-28-b3", code: "OSHA 1910.28(b)(3)", title: "Skylights", publisher: "US DOL",
    summary: "Employees working near a skylight must be protected by a guardrail, a cover, or a travel-restraint system." },
  { id: "osha-1910-28-b13", code: "OSHA 1910.28(b)(13)", title: "Low-slope roofs", publisher: "US DOL",
    summary: "Work within 15 ft of an unprotected roof edge requires a guardrail, safety net, travel restraint, or personal fall arrest, or a written work rule with a warning line where work is infrequent and temporary." },
  { id: "osha-1910-29", code: "OSHA 1910.29", title: "Fall protection specs", publisher: "US DOL",
    summary: "Construction and strength requirements for guardrails, covers, and warning lines." },
  { id: "nfpa-780", code: "NFPA 780", title: "Lightning protection", publisher: "NFPA",
    summary: "Conductors and bases must remain securely attached and electrically continuous throughout the system." },
  { id: "imc-307-2", code: "IMC 2021 §307.2", title: "Condensate disposal", publisher: "ICC",
    summary: "Condensate from cooling equipment must be piped to an approved disposal point, not discharged onto the roof surface." },
];
