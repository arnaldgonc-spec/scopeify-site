"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { Authenticated, AuthLoading, Unauthenticated, useAction } from "convex/react";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import { PLANS, type BillingPeriod, type PlanId } from "@/lib/plans";

const ERROR_MESSAGES: Record<string, string> = {
  plan_not_available: "This plan isn't available yet. Please try again shortly or email us.",
  unknown_plan: "That plan link looks incomplete.",
  not_signed_in: "Your session expired. Please sign in again.",
};

function StartCheckout({ plan, period }: { plan: PlanId; period: BillingPeriod }) {
  const createCheckoutSession = useAction(api.billing.createCheckoutSession);
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || started.current) return;
    started.current = true;
    createCheckoutSession({ plan, period, email: user?.primaryEmailAddress?.emailAddress })
      .then((url) => window.location.assign(url))
      .catch((err: unknown) => {
        const code = err instanceof ConvexError ? String(err.data) : "";
        if (code === "already_subscribed") {
          router.replace("/dashboard");
          return;
        }
        console.error(err);
        setError(ERROR_MESSAGES[code] ?? "We couldn't open checkout. Please try again.");
      });
  }, [isLoaded, user, plan, period, createCheckoutSession, router]);

  if (error) {
    return (
      <>
        <h1>Checkout didn&rsquo;t open.</h1>
        <p className="error">{error}</p>
        <Link className="btn" href="/dashboard">
          Back to your plans
        </Link>
      </>
    );
  }

  return <Opening plan={plan} period={period} />;
}

function Opening({ plan, period }: { plan: PlanId; period: BillingPeriod }) {
  return (
    <>
      <div className="spinner" aria-hidden="true" />
      <h1>Opening secure checkout&hellip;</h1>
      <p className="muted">
        Scopeify {PLANS[plan].name}, billed {period}. You&rsquo;ll be taken to Stripe to pay.
      </p>
    </>
  );
}

export default function CheckoutRedirect({ plan, period }: { plan: PlanId; period: BillingPeriod }) {
  return (
    <>
      <AuthLoading>
        <Opening plan={plan} period={period} />
      </AuthLoading>
      <Unauthenticated>
        <p className="error">
          We couldn&rsquo;t confirm your sign-in. Refresh the page, or <a href="/sign-in">sign in again</a>.
        </p>
      </Unauthenticated>
      <Authenticated>
        <StartCheckout plan={plan} period={period} />
      </Authenticated>
    </>
  );
}
