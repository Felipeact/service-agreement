import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { EmptyPanel } from "@/components/ui/empty-panel";
import { RECORD_MESSAGES } from "./state";

/** The page around a record form; a member who may not write gets the reason instead of the form. */
export function RecordPage({
  title,
  subtitle,
  canWrite,
  children,
  back,
  trail,
}: {
  title: string;
  /** One line under the title, e.g. the customer the new site belongs to. */
  subtitle?: string;
  canWrite: boolean;
  children: ReactNode;
  /** A single crumb back; `trail` names the whole path instead. */
  back?: { href: string; label: string };
  /** The crumbs above the title, outermost first, as in the mockup: Customers / Northgate Properties / Edit. */
  trail?: { href: string; label: string }[];
}) {
  const crumbs = trail ?? (back ? [back] : []);
  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        crumbs={
          crumbs.length > 0 ? (
            <>
              {crumbs.map((crumb) => (
                <Fragment key={crumb.href}>
                  <Link href={crumb.href}>{crumb.label}</Link>
                  <span>/</span>
                </Fragment>
              ))}
              <span>{title}</span>
            </>
          ) : undefined
        }
      />
      <div className="max-w-3xl">{canWrite ? children : <EmptyPanel title={RECORD_MESSAGES.noAccess} />}</div>
    </>
  );
}

/** The alert for a failed submit or delete; nothing for the other states. */
export function FormAlert({ status }: { status: string }) {
  if (status === "not_found") {
    return (
      <p role="alert" className="text-body-md font-medium text-danger">
        {RECORD_MESSAGES.not_found}{" "}
        <Link href="/customers" className="inline-flex min-h-11 items-center text-action lg:min-h-0">
          Back to customers
        </Link>
      </p>
    );
  }
  if (status === "forbidden" || status === "unavailable" || status === "in_use") {
    return (
      <p role="alert" className="text-body-md font-medium text-danger">
        {RECORD_MESSAGES[status]}
      </p>
    );
  }
  return null;
}

type RecordFormProps = {
  /** The form action; absent in tests that only render markup. */
  action?: (formData: FormData) => void;
  /** Instead of `action`: a submit handler, for a form that validates in the browser first (React Hook Form). */
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  status: string;
  pending: boolean;
  submitLabel: string;
  cancelHref: string;
  children: ReactNode;
};

/** The fields in a framed card, the failure alert under them, then a footer bar with Cancel and Save. Presentational: the caller owns the state. */
export function RecordForm({ action, onSubmit, status, pending, submitLabel, cancelHref, children }: RecordFormProps) {
  return (
    <form action={action} onSubmit={onSubmit} noValidate className="box in-box">
      <div className="flex flex-col gap-[18px]">
        {children}
        <FormAlert status={status} />
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        <button className="btn dark" type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <Link className="btn white" href={cancelHref}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
