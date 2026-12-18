import { Suspense } from "react";
import { CrmView } from "@/components/CrmView";
import { PageTitle } from "@/components/ui";

export default function CrmPage() {
  return (
    <>
      <PageTitle title="Owners & contacts" sub="Mini CRM: owner companies of record (LLCs, LPs, trusts), the people behind them, and the brokers on each listing." />
      <Suspense>
        <CrmView />
      </Suspense>
    </>
  );
}
