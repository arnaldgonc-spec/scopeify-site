import { SignUp } from "@clerk/nextjs";
import SiteHeader from "@/components/SiteHeader";

// The landing page's email forms land here as /sign-up?email=..., so prefill it.
export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { email } = await searchParams;
  return (
    <>
      <SiteHeader />
      <main className="page-center">
        <SignUp initialValues={{ emailAddress: typeof email === "string" ? email : undefined }} />
      </main>
    </>
  );
}
