import { IntegrationsView } from "@/components/IntegrationsView";
import { PageTitle } from "@/components/ui";

export default function IntegrationsPage() {
  return (
    <>
      <PageTitle
        title="Integrations"
        sub="How third-party sources plug in. These connectors are mocked: sample status and simulated sync logs, no external calls, no credentials."
      />
      <IntegrationsView />
    </>
  );
}
