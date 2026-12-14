import { AgreementMock, ImportMock, PortalMock, ReportMock, ScheduleMock, YearBand } from "@/components/site/mock-ui";
import type { ConceptModule } from "./concept-copy";

/** The sample visual that shows one part of the product. */
export function ModuleVisual({ moduleKey }: { moduleKey: ConceptModule["key"] }) {
  switch (moduleKey) {
    case "import":
      return <ImportMock />;
    case "price":
      return <ScheduleMock />;
    case "review":
      return <PortalMock />;
    case "sign":
      return <AgreementMock />;
    case "renew":
      return <YearBand className="[&_figcaption]:text-ink-2" />;
    case "reports":
      return <ReportMock />;
  }
}
