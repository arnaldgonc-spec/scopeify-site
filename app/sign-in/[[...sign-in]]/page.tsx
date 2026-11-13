import { SignIn } from "@clerk/nextjs";
import SiteHeader from "@/components/SiteHeader";

export default function SignInPage() {
  return (
    <>
      <SiteHeader />
      <main className="page-center">
        <SignIn />
      </main>
    </>
  );
}
