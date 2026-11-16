"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import type { CompanyDefaults, CompanyProfile } from "@/convex/schema";
import { Field, ListEditor, TextArea } from "@/components/form";
import { emptyProfile } from "@/lib/starterDefaults";

const ERRORS: Record<string, string> = {
  company_name_required: "Enter your company name.",
  inspector_name_required: "Enter the inspector's name.",
  invalid_year: "“In business since” must be a year like 2009.",
  invalid_warranty_years: "Warranty terms must be whole years.",
  invalid_logo: "The logo must be a PNG, JPEG or WebP image under 2 MB.",
  profile_required: "Save your profile first, then add a logo.",
  not_signed_in: "Your session expired. Please sign in again.",
};
const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

function errorMessage(err: unknown, fallback: string) {
  const code = err instanceof ConvexError ? String(err.data) : "";
  return ERRORS[code] ?? fallback;
}

// Strip the database-only fields so the profile can be sent straight back to `companies.save`.
function toProfile(company: Doc<"companies">): CompanyProfile {
  const { _id, _creationTime, clerkUserId, logoStorageId, nextReportNumber, updatedAt, ...profile } = company;
  return profile;
}

function parseYears(value: string): number | undefined {
  return value.trim() === "" ? undefined : Number(value);
}

export default function SettingsForm({ onboarding }: { onboarding: boolean }) {
  const company = useQuery(api.companies.mine);
  if (company === undefined) {
    return (
      <section className="card status-card">
        <div className="spinner" aria-hidden="true" />
        <p className="muted">Loading your profile…</p>
      </section>
    );
  }
  // Keyed so the form re-initialises once after first save instead of overwriting edits on every update.
  return <ProfileEditor key={company?._id ?? "new"} company={company} onboarding={onboarding || company === null} />;
}

type CompanyWithLogo = Doc<"companies"> & { logoUrl: string | null };

function ProfileEditor({ company, onboarding }: { company: CompanyWithLogo | null; onboarding: boolean }) {
  const router = useRouter();
  const save = useMutation(api.companies.save);
  const [profile, setProfile] = useState<CompanyProfile>(() => (company ? toProfile(company) : emptyProfile()));
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message?: string }>({ kind: "idle" });

  const set = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) =>
    setProfile((p) => ({ ...p, [key]: value }));
  const setDefault = <K extends keyof CompanyDefaults>(key: K, value: CompanyDefaults[K]) =>
    setProfile((p) => ({ ...p, defaults: { ...p.defaults, [key]: value } }));
  const d = profile.defaults;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus({ kind: "saving" });
    try {
      await save(profile);
      if (onboarding) {
        router.push("/dashboard");
        return;
      }
      setStatus({ kind: "saved", message: "Saved." });
    } catch (err) {
      console.error(err);
      setStatus({ kind: "error", message: errorMessage(err, "We couldn't save your profile. Please try again.") });
    }
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit} noValidate>
      <div className="eyebrow">{onboarding ? "Welcome to Scopeify" : "Settings"}</div>
      <h1>{onboarding ? "Set up your company profile." : "Company profile & defaults"}</h1>
      <p className="muted">
        This appears on every report. Only the company and inspector names are required now; the default texts are
        prefilled into each new report and can be changed per report.
      </p>

      <section className="card form-section">
        <h2>Company</h2>
        <div className="form-grid">
          <Field label="Company name" required value={profile.name} onChange={(v) => set("name", v)} autoComplete="organization" />
          <Field label="Phone" type="tel" value={profile.phone} onChange={(v) => set("phone", v)} autoComplete="tel" />
          <Field label="Email" type="email" value={profile.email} onChange={(v) => set("email", v)} autoComplete="email" />
          <Field label="Website" type="url" value={profile.website} onChange={(v) => set("website", v)} />
          <Field label="Street address" value={profile.address.street} onChange={(v) => set("address", { ...profile.address, street: v })} autoComplete="street-address" />
          <Field label="City" value={profile.address.city} onChange={(v) => set("address", { ...profile.address, city: v })} />
          <Field label="State" value={profile.address.state} onChange={(v) => set("address", { ...profile.address, state: v })} />
          <Field label="ZIP" value={profile.address.zip} onChange={(v) => set("address", { ...profile.address, zip: v })} autoComplete="postal-code" />
          <Field label="State of license / operation" value={profile.state} onChange={(v) => set("state", v)} placeholder="IL" />
          <Field
            label="In business since"
            type="number"
            value={profile.inBusinessSince?.toString() ?? ""}
            onChange={(v) => set("inBusinessSince", parseYears(v))}
            placeholder="2009"
          />
          <Field label="License number" value={profile.license.number} onChange={(v) => set("license", { ...profile.license, number: v })} placeholder="IL RC-104-018872" />
          <Field label="License expiry" value={profile.license.expiry} onChange={(v) => set("license", { ...profile.license, expiry: v })} placeholder="03/31/2028" />
          <Field label="Insurance summary" value={profile.insurance.summary} onChange={(v) => set("insurance", { ...profile.insurance, summary: v })} placeholder="$2M GL / $1M Auto" />
          <Field label="Insurance note" value={profile.insurance.note} onChange={(v) => set("insurance", { ...profile.insurance, note: v })} placeholder="Certificates on request" />
        </div>
        <ListEditor
          label="Certifications"
          items={profile.certifications}
          onChange={(v) => set("certifications", v)}
          newItem={() => ({ name: "", number: "" })}
          addLabel="Add certification"
          renderItem={(item, update) => (
            <div className="form-grid">
              <Field label="Certification" value={item.name} onChange={(v) => update({ ...item, name: v })} placeholder="GAF Master Select" />
              <Field label="Number" value={item.number} onChange={(v) => update({ ...item, number: v })} placeholder="IIBEC RRO No. 14882" />
            </div>
          )}
        />
        <LogoField company={company} />
      </section>

      <section className="card form-section">
        <h2>Inspector / estimator</h2>
        <div className="form-grid">
          <Field label="Name" required value={profile.inspector.name} onChange={(v) => set("inspector", { ...profile.inspector, name: v })} autoComplete="name" />
          <Field label="Title" value={profile.inspector.title} onChange={(v) => set("inspector", { ...profile.inspector, title: v })} placeholder="Project Estimator & Inspector" />
          <Field label="Phone" type="tel" value={profile.inspector.phone} onChange={(v) => set("inspector", { ...profile.inspector, phone: v })} />
          <Field label="Email" type="email" value={profile.inspector.email} onChange={(v) => set("inspector", { ...profile.inspector, email: v })} />
        </div>
      </section>

      <details className="card form-section" open={!onboarding}>
        <summary>
          <h2>Default report texts</h2>
          <span className="muted">Prefilled into every new report. Clear any you don&rsquo;t use.</span>
        </summary>
        <Field label="Cover tagline" value={d.coverTagline} onChange={(v) => setDefault("coverTagline", v)} />
        <TextArea label="Methodology" rows={6} value={d.methodology} onChange={(v) => setDefault("methodology", v)} />
        <ListEditor
          label="Limitations & exclusions"
          items={d.limitations}
          onChange={(v) => setDefault("limitations", v)}
          newItem={() => ({ title: "", text: "" })}
          addLabel="Add limitation"
          renderItem={(item, update) => (
            <>
              <Field label="Title" value={item.title} onChange={(v) => update({ ...item, title: v })} />
              <TextArea label="Text" rows={2} value={item.text} onChange={(v) => update({ ...item, text: v })} />
            </>
          )}
        />
        <TextArea label="Disclosure of interest" rows={5} value={d.disclosure} onChange={(v) => setDefault("disclosure", v)} />

        <h3>Warranty</h3>
        <div className="form-grid">
          {(
            [
              ["manufacturer", "Manufacturer NDL"],
              ["workmanship", "Workmanship"],
              ["leakResponse", "Leak response"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="form-stack">
              <Field
                label={`${label} (years)`}
                type="number"
                value={d.warranty[key].years?.toString() ?? ""}
                onChange={(v) => setDefault("warranty", { ...d.warranty, [key]: { ...d.warranty[key], years: parseYears(v) } })}
              />
              <Field
                label={`${label} note`}
                value={d.warranty[key].note}
                onChange={(v) => setDefault("warranty", { ...d.warranty, [key]: { ...d.warranty[key], note: v } })}
              />
            </div>
          ))}
        </div>
        <TextArea label="What the warranty covers" value={d.warrantyCovers} onChange={(v) => setDefault("warrantyCovers", v)} />
        <TextArea label="What it does not cover" rows={5} value={d.warrantyExcludes} onChange={(v) => setDefault("warrantyExcludes", v)} />
        <ListEditor
          label="Documentation provided at completion"
          items={d.completionDocs}
          onChange={(v) => setDefault("completionDocs", v)}
          newItem={() => ""}
          addLabel="Add document"
          renderItem={(item, update, i) => <Field label={`Document ${i + 1}`} value={item} onChange={update} />}
        />

        <h3>Conclusion & pricing</h3>
        <ListEditor
          label="Next steps (up to 4)"
          items={d.nextSteps}
          max={4}
          onChange={(v) => setDefault("nextSteps", v)}
          newItem={() => ({ title: "", text: "" })}
          addLabel="Add step"
          renderItem={(item, update, i) => (
            <>
              <Field label={`Step ${i + 1} title`} value={item.title} onChange={(v) => update({ ...item, title: v })} />
              <TextArea label="Text" rows={2} value={item.text} onChange={(v) => update({ ...item, text: v })} />
            </>
          )}
        />
        <TextArea label="Re-inspection" rows={5} value={d.reinspection} onChange={(v) => setDefault("reinspection", v)} />
        <TextArea label="Pricing note" rows={2} value={d.pricingNote} onChange={(v) => setDefault("pricingNote", v)} />
        <TextArea label="Invoice terms" rows={2} value={d.invoiceTerms} onChange={(v) => setDefault("invoiceTerms", v)} />

        <h3>Terms & acceptance</h3>
        <TextArea label="Use of this report" rows={5} value={d.terms.useOfReport} onChange={(v) => setDefault("terms", { ...d.terms, useOfReport: v })} />
        <TextArea label="Pricing & works" rows={5} value={d.terms.pricingAndWorks} onChange={(v) => setDefault("terms", { ...d.terms, pricingAndWorks: v })} />
        <TextArea label="Not included in this proposal" rows={3} value={d.terms.notIncluded} onChange={(v) => setDefault("terms", { ...d.terms, notIncluded: v })} />
        <TextArea label="Acceptance" rows={3} value={d.terms.acceptance} onChange={(v) => setDefault("terms", { ...d.terms, acceptance: v })} />
      </details>

      <div className="save-bar">
        <p className={status.kind === "error" ? "error" : "muted"} role="status" aria-live="polite">
          {status.message}
        </p>
        <button className="btn btn-blue" type="submit" disabled={status.kind === "saving"}>
          {status.kind === "saving" ? "Saving…" : onboarding ? "Save and continue" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

function LogoField({ company }: { company: CompanyWithLogo | null }) {
  const generateUploadUrl = useMutation(api.companies.generateLogoUploadUrl);
  const setLogo = useMutation(api.companies.setLogo);
  const removeLogo = useMutation(api.companies.removeLogo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (!LOGO_TYPES.includes(file.type) || file.size > MAX_LOGO_BYTES) {
      setError(ERRORS.invalid_logo);
      return;
    }
    setBusy(true);
    try {
      const url = await generateUploadUrl();
      const response = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
      if (!response.ok) throw new Error(`Upload failed with ${response.status}`);
      const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
      await setLogo({ storageId });
    } catch (err) {
      console.error(err);
      setError(errorMessage(err, "The logo didn't upload. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field logo-field">
      <span className="label">Logo</span>
      {company?.logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={company.logoUrl} alt={`${company.name} logo`} className="logo-preview" />
      )}
      {company ? (
        <div className="logo-actions">
          <label className="btn btn-ghost">
            {busy ? "Uploading…" : company.logoUrl ? "Replace logo" : "Upload logo"}
            <input
              type="file"
              accept={LOGO_TYPES.join(",")}
              className="visually-hidden"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void upload(file);
              }}
            />
          </label>
          {company.logoUrl && (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void removeLogo()}>
              Remove
            </button>
          )}
        </div>
      ) : (
        <p className="hint">Save your profile first, then add a logo here.</p>
      )}
      <p className="hint">PNG, JPEG or WebP, up to 2 MB.</p>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
