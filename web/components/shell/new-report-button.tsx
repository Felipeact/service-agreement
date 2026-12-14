import { Icon } from "@/components/ui/icons";
import { LinkButton } from "@/components/ui/link-button";

/** The top bar's main action inside Field Reports: it opens the choice of how to write the report. */
export function NewReportButton() {
  return (
    <LinkButton href="/technical-reports/new" variant="primary">
      <Icon name="plus" className="size-4" />
      New report
    </LinkButton>
  );
}
