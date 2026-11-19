import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { hasPrice, isBillingPeriod, isPlanId } from "@/lib/plans";
import CheckoutRedirect from "./CheckoutRedirect";

// Pricing cards link here as /checkout?plan=crew&period=yearly. Signed-out visitors are sent
// to sign-up first (see proxy.ts) and come back here afterwards.
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { plan, period } = await searchParams;
  const valid = isPlanId(plan) && isBillingPeriod(period) && hasPrice(plan, period);

  return (
    <>
      <SiteHeader showAccount />
      <main className="page-center">
        <section className="card status-card">
          {valid ? (
            <CheckoutRedirect plan={plan} period={period} />
          ) : (
            <>
              <h1>Pick a plan first.</h1>
              <p className="muted">That plan link looks incomplete.</p>
              <Link className="btn" href="/dashboard">
                Choose a plan
              </Link>
            </>
          )}
        </section>
      </main>
    </>
  );
}
