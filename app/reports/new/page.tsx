import SiteHeader from "@/components/SiteHeader";
import NewReport from "./NewReport";

export default function NewReportPage() {
  return (
    <>
      <SiteHeader showAccount />
      <main className="page-center">
        <section className="card status-card">
          <NewReport />
        </section>
      </main>
    </>
  );
}
