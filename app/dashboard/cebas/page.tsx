import { getCebasData } from "@/lib/cebas-data";
import CebasDashboard from "@/components/dashboard-cebas/cebas-dashboard";

export default async function CebasPage() {
  const data = await getCebasData();

  return (
    <section className="h-full overflow-y-auto overscroll-contain">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 p-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight">CEBAS</h1>
          <p className="text-sm text-muted-foreground">
            Painel gerencial dos processos CEBAS — DEPAD
          </p>
        </div>

        <CebasDashboard data={data} />
      </div>
    </section>
  );
}
