import SiteHeader from "@/components/SiteHeader";
import ReportEditor from "./ReportEditor";

export default async function EditReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <SiteHeader showAccount />
      <main className="page">
        <ReportEditor id={id} />
      </main>
    </>
  );
}
