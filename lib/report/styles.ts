// Print styles for the report, matched to docs/reference/inspection-report-reference.pdf (720 × 960 pt pages).
export const REPORT_CSS = `
:root {
  --navy: #0e2339; --accent: #57aed6; --teal: #36b9ae; --page: #edf5f9; --title: #1b2a5e; --eyebrow: #2b84b4;
  --callout: #eef1f5; --text: #3b4656; --muted: #7b8796; --faint: #a3adb9; --line: #dde4ec;
  --p1: #c8372b; --p2: #c0872e; --p3: #3e6b9e; --p4: #7e8b9c; --pass: #2f8f5b;
}
@page { size: 720pt 960pt; margin: 150pt 71pt 58pt 66pt; }
@page cover { margin: 142pt 54pt 58pt 56pt; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { font-family: Barlow, sans-serif; font-size: 8.4pt; line-height: 1.6; color: var(--text); background: var(--page);
  -webkit-print-color-adjust: exact; print-color-adjust: exact; }
p { margin: 0 0 8pt; }
h2.sub { font-family: Barlow, sans-serif; font-weight: 700; font-size: 9pt; color: var(--title); margin: 14pt 0 6pt; }
strong { font-weight: 700; color: var(--title); }

/* On screen (live preview) the pages are stacked with a gap */
@media screen {
  body { background: #c9d6e0; }
  .pagedjs_pages { padding: 16px 0; }
  .pagedjs_page { margin: 0 auto 16px; box-shadow: 0 4px 18px rgba(9, 23, 46, .18); }
}

/* Page frame, injected on every page after pagination */
.pagedjs_pagebox { position: relative; background: var(--page); }
.pagedjs_area { position: relative; z-index: 2; }
.frame { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.frame-band { position: absolute; left: 0; right: 0; top: 0; height: 107pt; background: var(--navy); color: #fff; }
.frame-stripe { position: absolute; left: 0; right: 0; top: 107pt; height: 4.5pt; background: var(--accent); }
.frame-row1 { position: absolute; left: 46pt; right: 46pt; top: 26pt; height: 32pt; display: flex; align-items: center; font-family: Lato, sans-serif; }
.frame-logo, .frame-divider { display: none; }
.with-brand .frame-logo { display: block; height: 32pt; width: auto; margin-top: -2pt; }
.with-brand .frame-divider { display: block; width: 2pt; height: 21pt; background: var(--teal); margin: 0 18pt 0 20pt; }
.frame-section { font-weight: 700; font-size: 8.5pt; letter-spacing: .03em; text-transform: uppercase; flex: 1; }
.frame-number { font-weight: 700; font-size: 8.5pt; }
.frame-row2 { position: absolute; left: 46pt; right: 46pt; top: 72pt; display: flex; justify-content: space-between;
  font-family: Lato, sans-serif; font-size: 7.2pt; text-transform: uppercase; }
.frame-row2 .company { font-weight: 700; }
.frame-row2 .client { color: #b8c7d6; }
.frame-card { position: absolute; left: 37pt; right: 40pt; top: 122pt; bottom: 30pt; background: #fff; border-radius: 22pt;
  box-shadow: 4pt 5pt 0 #d4e3ee; overflow: hidden; }
.frame-card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 7pt; background: var(--accent); }
.frame-foot { position: absolute; left: 46pt; right: 46pt; bottom: 12pt; display: flex; justify-content: space-between;
  font-family: Lato, sans-serif; font-size: 6.4pt; text-transform: uppercase; color: #8a97a6; }
.frame-foot .company { font-weight: 700; color: var(--navy); }
.frame-foot .page { font-weight: 700; color: var(--eyebrow); }

/* Section openings */
.section { break-before: page; }
.section.flow { break-before: auto; }
.eyebrow { font-size: 6.6pt; letter-spacing: .42em; text-transform: uppercase; color: var(--faint); margin: 0 0 3pt; }
.title { font-family: "Bebas Neue", sans-serif; font-weight: 400; font-size: 22pt; line-height: 1; color: var(--title);
  margin: 0 0 14pt; padding-bottom: 7pt; border-bottom: 1pt solid var(--line); letter-spacing: .01em; }
.lead { font-weight: 600; font-size: 9.6pt; line-height: 1.75; color: var(--title); margin-bottom: 14pt; }
.label { font-size: 6.4pt; letter-spacing: .32em; text-transform: uppercase; color: var(--faint); margin: 0 0 4pt; }

/* Callouts */
.callout { background: var(--callout); border-left: 3pt solid var(--title); padding: 11pt 14pt; margin: 14pt 0; break-inside: avoid; }
.callout p:last-child { margin-bottom: 0; }

/* Info grids */
.info-grid { display: grid; grid-template-columns: repeat(3, 1fr); column-gap: 18pt; margin-bottom: 10pt; }
.info-cell { border-top: 1pt solid var(--line); padding: 8pt 0 10pt; break-inside: avoid; }
.info-cell .value { color: var(--title); font-size: 8.2pt; }
.info-cell .note { color: var(--muted); font-size: 7.2pt; }

ul.bullets { list-style: none; padding: 0; margin: 0 0 10pt; }
ul.bullets li { position: relative; padding-left: 13pt; margin-bottom: 5pt; break-inside: avoid; }
ul.bullets li::before { content: ""; position: absolute; left: 0; top: 4pt; width: 4.5pt; height: 4.5pt; background: var(--title); }
.two-col { column-count: 2; column-gap: 24pt; }
.limitation { margin-bottom: 6pt; break-inside: avoid; }

/* Tables */
table { width: 100%; border-collapse: collapse; font-size: 7.8pt; }
th { text-align: left; font-weight: 500; font-size: 6.2pt; letter-spacing: .3em; text-transform: uppercase; color: var(--faint);
  padding: 0 6pt 6pt 0; border-bottom: 1pt solid var(--line); }
td { padding: 7pt 6pt 7pt 0; border-bottom: 1pt solid var(--line); vertical-align: top; }
tr { break-inside: avoid; }
td.num, th.num { text-align: right; }
tr.total td { font-weight: 700; color: var(--title); border-bottom: 0; }

/* Cover */
.cover { page: cover; }
.cover-strip { background: var(--navy); color: #fff; font-family: Lato, sans-serif; font-weight: 700; font-size: 7.4pt;
  text-transform: uppercase; padding: 12pt 14pt; }
.cover-hero { position: relative; height: 276pt; margin: -6pt 0 0; }
.cover-hero img { display: block; width: 100%; height: 100%; object-fit: cover; }
.cover-hero .cover-strip { position: absolute; left: 0; right: 0; bottom: 0; background: rgba(14, 35, 57, .88); padding: 15pt 16pt; }
.cover-eyebrow { font-family: Lato, sans-serif; font-weight: 700; font-size: 7.6pt; color: var(--eyebrow); text-transform: uppercase; margin: 18pt 0 5pt; }
.cover-client { font-family: Lato, sans-serif; font-weight: 800; font-size: 25pt; line-height: 1.1; color: var(--navy); text-transform: uppercase; margin: 0; }
.cover-address { font-family: Lato, sans-serif; font-size: 9pt; color: var(--muted); padding-bottom: 9pt; border-bottom: 1pt solid var(--line); margin: 3pt 0 10pt; }
.cover-stats { font-family: Lato, sans-serif; font-weight: 700; font-size: 7.6pt; color: var(--navy); text-transform: uppercase; margin-bottom: 14pt; }
.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11pt; margin-bottom: 16pt; }
.kpi { background: var(--page); border-top: 4pt solid var(--accent); border-radius: 0 0 4pt 4pt; padding: 11pt 12pt 14pt; }
.kpi .big { font-family: Lato, sans-serif; font-weight: 700; font-size: 18pt; color: var(--navy); line-height: 1.2; }
.kpi .small { font-family: Lato, sans-serif; font-size: 6.4pt; text-transform: uppercase; color: var(--muted); margin-top: 7pt; }
.meta { display: grid; grid-template-columns: repeat(4, 1fr); border: 1pt solid var(--line); border-radius: 4pt; background: #f7fafc;
  padding: 16pt 12pt 22pt; margin-bottom: 18pt; font-family: Lato, sans-serif; }
.meta .k { font-size: 6pt; text-transform: uppercase; color: var(--eyebrow); font-weight: 700; margin-bottom: 10pt; }
.meta .v { font-size: 8pt; font-weight: 700; color: var(--navy); }
.cover-company { display: flex; justify-content: space-between; align-items: flex-end; font-family: Lato, sans-serif; }
.cover-company .name { font-weight: 800; font-size: 13pt; color: var(--navy); text-transform: uppercase; }
.cover-company .contact { font-size: 7.6pt; color: var(--navy); margin-top: 4pt; }
.cover-company .license { font-size: 7.2pt; color: var(--muted); margin-top: 4pt; }
.cover-company .logo { max-height: 42pt; max-width: 140pt; object-fit: contain; display: block; margin-bottom: 8pt; }
.generated { font-family: Lato, sans-serif; font-weight: 700; font-size: 6.2pt; color: var(--eyebrow); text-transform: uppercase; }

/* Contents */
.toc { display: grid; grid-template-columns: 1fr 1fr; column-gap: 26pt; grid-auto-flow: column; margin-bottom: 18pt; }
.toc-row { display: flex; gap: 16pt; padding: 7pt 0 7pt; border-bottom: 1pt solid var(--line); font-size: 7.6pt; }
.toc-row .n { font-weight: 700; color: var(--title); width: 14pt; }
.kpi-strip { display: grid; grid-template-columns: repeat(5, 1fr); border: 1pt solid var(--line); }
.kpi-strip > div { padding: 9pt 10pt 10pt; border-right: 1pt solid var(--line); }
.kpi-strip > div:last-child { border-right: 0; }
.kpi-strip .big { font-family: "Bebas Neue", sans-serif; font-size: 17pt; color: var(--title); line-height: 1.2; }
.kpi-strip .note { font-size: 6.8pt; color: var(--muted); }

/* Executive summary */
.exec-grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 26pt; margin-bottom: 12pt; }
.rating-box { display: flex; align-items: flex-start; gap: 12pt; border: 1pt solid var(--line); padding: 12pt 14pt; margin-bottom: 16pt; }
.rating-box .num { font-family: "Bebas Neue", sans-serif; font-size: 36pt; line-height: .95; }
.rating-box .of { font-family: Barlow, sans-serif; font-size: 7pt; color: var(--muted); }
.rating-box .band { font-family: Lato, sans-serif; font-weight: 700; font-size: 10pt; text-transform: uppercase; }
.rating-box .meaning { font-size: 7.2pt; color: var(--muted); }
.scale td { padding: 4pt 6pt 4pt 0; border-bottom: 0; font-size: 7.4pt; }
.scale tr.current td { font-weight: 700; color: var(--title); }
.badge { display: inline-block; border: 1pt solid currentColor; font-size: 6.2pt; font-weight: 600; letter-spacing: .08em;
  padding: 1pt 5pt; line-height: 1.5; text-transform: uppercase; }
.party .name { font-weight: 700; color: var(--title); font-size: 8.4pt; }

/* Signatures */
.sign-row { display: grid; grid-template-columns: 2fr 2fr 1fr; gap: 18pt; margin-top: 38pt; break-inside: avoid; }
.sign-row div { border-top: 1pt solid var(--title); padding-top: 5pt; font-size: 6.4pt; letter-spacing: .2em; text-transform: uppercase; color: var(--muted); }

/* Back page */
.back { break-before: page; page: cover; font-family: Lato, sans-serif; }
.back-hero { position: relative; height: 345pt; background: var(--navy); margin-top: -6pt; overflow: hidden; }
.back-hero img { display: block; width: 100%; height: 100%; object-fit: cover; }
.back-hero::after { content: ""; position: absolute; inset: 0; background: rgba(14, 35, 57, .45); }
.back-hero-text { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; justify-content: space-between; padding: 36pt 16pt 30pt; color: #fff; }
.back-generated { font-weight: 700; font-size: 10pt; text-transform: uppercase; }
.back-company { font-weight: 800; font-size: 25pt; text-transform: uppercase; line-height: 1.1; }
.back-ref { font-weight: 700; font-size: 7.6pt; text-transform: uppercase; margin-top: 8pt; }
.back-client { font-size: 7.6pt; text-transform: uppercase; margin-top: 5pt; }
.back-brand { border-top: 1pt solid var(--line); margin: 26pt 14pt 0; padding-top: 14pt; }
.back-logo { width: 112pt; height: auto; display: block; }
.back-what { font-weight: 700; font-size: 7.6pt; color: #5c6f86; text-transform: uppercase; margin-top: 10pt; }
.back-foot { margin: 66pt 14pt 0; }
.back-foot-company { font-weight: 700; font-size: 7.6pt; color: var(--navy); text-transform: uppercase; }
.back-foot-ref { font-size: 7pt; color: #7d93ab; text-transform: uppercase; margin-top: 8pt; }

/* Shared bits for the later sections */
.badge-sm { font-size: 5.6pt; padding: 1pt 4pt; letter-spacing: .2em; }
.badge-muted { color: var(--faint); border-color: var(--line); }
.badge-rec { color: var(--p1); font-size: 5.4pt; letter-spacing: .3em; padding: 2pt 6pt; margin-left: 2pt; }
.muted-sm { font-size: 7pt; color: var(--faint); font-weight: 400; margin-top: 1pt; }
.footnote { font-size: 6.6pt; color: var(--faint); line-height: 1.7; margin: 10pt 0; }
.lead p { font-weight: 600; font-size: 9.6pt; line-height: 1.75; color: var(--title); margin-bottom: 8pt; }
.lead { margin-bottom: 12pt; }
.caption { font-size: 7pt; color: var(--muted); line-height: 1.55; margin: 5pt 0 10pt; }
.caption strong { color: var(--title); }
figure { margin: 0; }

/* Executive summary */
.breakdown { margin-bottom: 14pt; }
.breakdown td { padding: 6pt 4pt 6pt 0; font-size: 7.4pt; vertical-align: middle; }
.bar { display: block; height: 5pt; }
.fin tr.recommended td { background: #eef3f8; }
.fin td:first-child { padding-left: 4pt; }
.exec-grid.parties { margin-top: 18pt; }
.exec-grid.parties .party { border-top: 1pt solid var(--line); padding-top: 9pt; }

/* Preliminary assessment */
.assess td { font-size: 7.4pt; }
.assess .badge { font-size: 5.6pt; letter-spacing: .25em; padding: 2pt 6pt; white-space: nowrap; }
tr.group-row td { background: #eef3f8; font-weight: 700; color: var(--title); font-size: 6.2pt; letter-spacing: .35em; text-transform: uppercase; padding: 5pt 8pt; }

/* Roof map */
.map-wrap { display: grid; grid-template-columns: 1fr 160pt; gap: 16pt; margin: 6pt 0 14pt; break-inside: avoid; }
.map-canvas { position: relative; border: 2pt solid var(--title); }
.map-canvas img { display: block; width: 100%; }
.mk { position: absolute; transform: translate(-50%, -50%); }
.mk-defect { width: 15pt; height: 15pt; border-radius: 50%; color: #fff; font-size: 6pt; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 1.5pt #fff; }
.mk-drain { width: 12pt; height: 12pt; border: 1.5pt solid var(--title); border-radius: 50%; background: #fff; }
.mk-drain::before, .mk-drain::after { content: ""; position: absolute; background: var(--title); }
.mk-drain::before { left: 50%; top: 0; bottom: 0; width: 1.2pt; margin-left: -.6pt; }
.mk-drain::after { top: 50%; left: 0; right: 0; height: 1.2pt; margin-top: -.6pt; }
.mk-core { width: 8pt; height: 8pt; border: 1.5pt solid var(--title); border-radius: 50%; background: #fff; }
.mk-leak { width: 0; height: 0; border-left: 5pt solid transparent; border-right: 5pt solid transparent; border-bottom: 9pt solid var(--p1); }
.mk-label { position: absolute; left: 12pt; top: -3pt; white-space: nowrap; font-size: 5.6pt; font-weight: 700; color: var(--title); }
.mk-text { font-size: 5.8pt; font-weight: 700; color: var(--title); letter-spacing: .08em; white-space: nowrap; text-transform: uppercase; }
.map-legend ul { list-style: none; margin: 0; padding: 0; }
.map-legend li { display: flex; align-items: center; gap: 8pt; font-size: 6.6pt; margin-bottom: 7pt; }
.lg { display: inline-block; flex: none; }
.lg-dot { width: 9pt; height: 9pt; border-radius: 50%; }
.lg-drain { width: 9pt; height: 9pt; border: 1.2pt solid var(--title); border-radius: 50%; }
.lg-core { width: 7pt; height: 7pt; border: 1.2pt solid var(--title); border-radius: 50%; margin: 0 1pt; }
.lg-leak { width: 0; height: 0; border-left: 4.5pt solid transparent; border-right: 4.5pt solid transparent; border-bottom: 8pt solid var(--p1); }
.north { font-family: Lato, sans-serif; font-weight: 700; font-size: 7pt; color: var(--title); margin: 4pt 0 10pt; }
.north-arrow { display: block; width: 0; height: 0; border-left: 6pt solid transparent; border-right: 6pt solid transparent; border-bottom: 18pt solid var(--title); margin-bottom: 3pt; }

/* Defect register */
.defect { border: 1pt solid var(--line); border-left: 3pt solid; padding: 12pt 14pt 10pt; margin: 0 0 14pt; break-inside: avoid; }
.defect-head { display: flex; align-items: center; gap: 8pt; margin-bottom: 8pt; }
.defect-head .dref { font-family: "Bebas Neue", sans-serif; font-size: 14pt; color: #b4c2d3; width: 38pt; flex: none; }
.defect-head h3 { flex: 1; margin: 0; font-size: 9pt; font-weight: 700; color: var(--title); }
.defect-head .badge { font-size: 5.6pt; letter-spacing: .3em; padding: 3pt 8pt; }
.defect-body { display: grid; grid-template-columns: 1fr 208pt; gap: 14pt; }
.defect p { font-size: 7.4pt; line-height: 1.65; margin-bottom: 7pt; }
.defect .refline { border-top: 1pt solid var(--line); padding-top: 7pt; font-size: 6.4pt; color: var(--faint); }
.refline strong { color: var(--muted); }
.defect-photo, .context-photo { position: relative; border-radius: 6pt; overflow: hidden; }
.defect-photo img { display: block; width: 100%; height: 158pt; object-fit: cover; }
.context-photo img { display: block; width: 100%; height: 132pt; object-fit: cover; }
.photo-tag { position: absolute; left: 7pt; top: 7pt; background: #3c4f7c; color: #fff; font-size: 5.4pt; letter-spacing: .3em; padding: 3pt 6pt; text-transform: uppercase; }
table.qty th { font-size: 5.6pt; }
table.qty td { font-size: 7pt; padding: 4pt 0; border-bottom: 0; }
.context-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0 18pt; }
.context-item { break-inside: avoid; }

/* Scope of works */
.scope td { font-size: 7.2pt; }
tr.band-row td { font-size: 5.8pt; font-weight: 600; letter-spacing: .35em; text-transform: uppercase; padding: 5pt 8pt; }
tr.subtotal td { font-weight: 700; color: var(--title); border-bottom: 1.5pt solid; border-bottom-color: inherit; }

/* Options */
.options th[scope="row"] { font-size: 7.4pt; letter-spacing: 0; text-transform: none; font-weight: 700; color: var(--title); padding: 7pt 6pt 7pt 0; vertical-align: top; border-bottom: 1pt solid var(--line); }
.options td { font-size: 7.4pt; }

/* Investment, warranty, conclusion */
.invest td { font-size: 7.4pt; }
.total-investment { display: flex; justify-content: space-between; align-items: flex-end; padding: 6pt 0 16pt; border-bottom: 1pt solid var(--line); margin-bottom: 14pt; break-inside: avoid; }
.big-total { font-family: "Bebas Neue", sans-serif; font-size: 26pt; color: var(--title); line-height: 1; }
.terms-cards, .cred-grid, .steps { display: grid; border: 1pt solid var(--line); margin-bottom: 14pt; break-inside: avoid; }
.terms-cards > div, .cred-grid > div, .steps > div { padding: 10pt 12pt 12pt; border-right: 1pt solid var(--line); }
.terms-cards > div:last-child, .cred-grid > div:last-child, .steps > div:last-child { border-right: 0; }
.pct, .cred-grid .big { font-family: "Bebas Neue", sans-serif; font-size: 17pt; color: var(--title); line-height: 1.2; }
.note { font-size: 6.8pt; color: var(--faint); line-height: 1.6; }
.step-title { font-family: "Bebas Neue", sans-serif; font-size: 12pt; color: var(--title); margin-bottom: 3pt; }
.codes td { font-size: 7.2pt; }

/* Photographic plates: frameless pages */
@page plates { margin: 125pt 40pt 58pt 42pt; }
.plates { page: plates; break-before: page; font-family: Lato, sans-serif; }
.plates-frame .frame-card { display: none; }
.with-brand .frame-card::before { display: none; }
.keep { break-inside: avoid; }
.plates-title { font-weight: 700; font-size: 22pt; color: var(--navy); margin: 0 0 4pt; text-transform: uppercase; }
.plates-intro { font-size: 7.6pt; color: var(--muted); margin-bottom: 14pt; }
.plates-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16pt 11pt; }
.plate { background: #fff; border-radius: 0 0 10pt 10pt; box-shadow: 3pt 4pt 0 #d4e3ee; break-inside: avoid; overflow: hidden; }
.plate-head { display: flex; justify-content: space-between; align-items: center; background: #13304f; color: #fff; padding: 11pt 14pt; font-weight: 700; font-size: 10pt; text-transform: uppercase; }
.plate-ref { font-size: 7pt; }
.plate-body { padding: 13pt 14pt 16pt; }
.plate-body img { display: block; width: 100%; height: 198pt; object-fit: cover; border-radius: 6pt; }
.plate-loc { font-weight: 700; font-size: 7.6pt; color: var(--navy); margin: 10pt 0 4pt; }
.plate-subject { font-size: 6.8pt; color: var(--muted); margin: 0; min-height: 22pt; }
`;
