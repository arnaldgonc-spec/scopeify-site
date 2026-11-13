import SiteHeader from "@/components/SiteHeader";
import Dashboard from "./Dashboard";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { checkout } = await searchParams;
  return (
    <>
      <SiteHeader showAccount />
      <main className="page">
        <Dashboard justPaid={checkout === "success"} />
      </main>
    </>
  );
}
