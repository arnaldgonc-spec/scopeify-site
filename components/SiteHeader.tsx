import Link from "next/link";
import { UserButton } from "@clerk/nextjs";

export default function SiteHeader({ showAccount = false }: { showAccount?: boolean }) {
  return (
    <header className="site-header">
      <Link href="/" aria-label="Scopeify home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/scopeify-logo.png" alt="Scopeify" width={150} height={42} />
      </Link>
      {showAccount && <UserButton />}
    </header>
  );
}
