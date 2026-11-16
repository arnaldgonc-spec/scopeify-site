import SiteHeader from "@/components/SiteHeader";
import SettingsForm from "./SettingsForm";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { welcome } = await searchParams;
  return (
    <>
      <SiteHeader showAccount />
      <main className="page">
        <SettingsForm onboarding={welcome === "1"} />
      </main>
    </>
  );
}
