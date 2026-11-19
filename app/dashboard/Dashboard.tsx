"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Authenticated, AuthLoading, Unauthenticated, useQuery } from "convex/react";
import ReportsList from "./ReportsList";
import { api } from "@/convex/_generated/api";
import { PLANS, PUBLIC_PLAN_IDS, formatPrice, isPlanId, type BillingPeriod } from "@/lib/plans";

const STATUS_LABELS: Record<string, string> = {
  active: "Active",
  unlimited: "Unlimited (test account)",
  trialing: "Trial",
  past_due: "Payment overdue",
  incomplete: "Payment pending",
  canceled: "Canceled",
  unpaid: "Unpaid",
  incomplete_expired: "Expired",
  paused: "Paused",
};

function Loading({ message }: { message: string }) {
  return (
    <section className="card status-card">
      <div className="spinner" aria-hidden="true" />
      <p className="muted">{message}</p>
    </section>
  );
}

function PlanPicker({ heading }: { heading: string }) {
  const [period, setPeriod] = useState<BillingPeriod>("yearly");
  return (
    <>
      <div className="eyebrow">Choose a plan</div>
      <h1>{heading}</h1>
      <div className="toggle" role="group" aria-label="Billing period">
        {(["yearly", "monthly"] as const).map((option) => (
          <button key={option} type="button" aria-pressed={period === option} onClick={() => setPeriod(option)}>
            {option === "yearly" ? "Yearly billing" : "Monthly billing"}
          </button>
        ))}
      </div>
      <div className="plan-grid">
        {PUBLIC_PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          return (
            <article key={id} className="card plan-card">
              <div className="eyebrow">{plan.name}</div>
              <div className="price">
                {formatPrice(plan.prices[period]!)}
                <span> / {period === "yearly" ? "year" : "month"}</span>
              </div>
              <p className="muted">Up to {plan.reports} inspection reports each month.</p>
              <Link className={`btn ${id === "crew" ? "btn-blue" : ""}`} href={`/checkout?plan=${id}&period=${period}`}>
                Choose {plan.name}
              </Link>
            </article>
          );
        })}
      </div>
    </>
  );
}

function SubscriptionView({ justPaid }: { justPaid: boolean }) {
  const subscription = useQuery(api.subscriptions.mine);

  if (subscription === undefined) return <Loading message="Loading your plan…" />;

  if (subscription === null) {
    // Stripe's confirmation can take a few seconds to reach us; this view updates by itself.
    if (justPaid) return <Loading message="Payment received. Confirming your plan with Stripe…" />;
    return <PlanPicker heading="Start sending reports." />;
  }

  const plan = isPlanId(subscription.plan) ? PLANS[subscription.plan] : null;
  const renews = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-US", { dateStyle: "long" })
    : null;

  if (!subscription.isActive) {
    return (
      <>
        <section className="card status-card" style={{ marginBottom: 32 }}>
          <span className="badge badge-warn">{STATUS_LABELS[subscription.status] ?? subscription.status}</span>
          <p className="muted" style={{ marginTop: 12 }}>
            Your {plan?.name ?? "Scopeify"} plan is no longer active.
          </p>
        </section>
        <PlanPicker heading="Pick a plan to continue." />
      </>
    );
  }

  return (
    <section className="card status-card">
      <div className="eyebrow">Your plan</div>
      <h1>Scopeify {plan?.name ?? "subscription"}</h1>
      <span className="badge">{STATUS_LABELS[subscription.status] ?? subscription.status}</span>
      <dl className="details">
        {plan && (
          <>
            <dt>Reports</dt>
            <dd>Up to {plan.reports} per month</dd>
          </>
        )}
        {subscription.billingPeriod && (
          <>
            <dt>Billing</dt>
            <dd>{subscription.billingPeriod === "yearly" ? "Yearly" : "Monthly"}</dd>
          </>
        )}
        {renews && (
          <>
            <dt>Renews</dt>
            <dd>{renews}</dd>
          </>
        )}
      </dl>
      <p className="muted">
        Your receipt email from Stripe has a link to manage or cancel your subscription. Questions? Email{" "}
        <a href="mailto:info.scopeify@gmail.com">info.scopeify@gmail.com</a>.
      </p>
    </section>
  );
}

// New users set up their company profile first (first-run onboarding at /settings).
function ProfileGate({ children }: { children: ReactNode }) {
  const company = useQuery(api.companies.mine);
  const router = useRouter();
  useEffect(() => {
    if (company === null) router.replace("/settings?welcome=1");
  }, [company, router]);

  if (company === undefined) return <Loading message="Loading your account…" />;
  if (company === null) return <Loading message="Setting up your company profile…" />;
  return (
    <>
      <div className="dashboard-bar">
        <span className="muted">{company.name}</span>
        <Link href="/settings">Company profile & defaults</Link>
      </div>
      {children}
    </>
  );
}

export default function Dashboard({ justPaid }: { justPaid: boolean }) {
  return (
    <>
      <AuthLoading>
        <Loading message="Signing you in…" />
      </AuthLoading>
      <Unauthenticated>
        <p className="error">
          We couldn&rsquo;t confirm your sign-in. Refresh the page, or <a href="/sign-in">sign in again</a>.
        </p>
      </Unauthenticated>
      <Authenticated>
        <ProfileGate>
          <ReportsList />
          <SubscriptionView justPaid={justPaid} />
        </ProfileGate>
      </Authenticated>
    </>
  );
}
