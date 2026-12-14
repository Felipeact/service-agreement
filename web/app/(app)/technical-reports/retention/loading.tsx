import { PageLoading } from "@/components/shell/page-loading";

/** The placeholder while the page reads the session and the reports at request time, so the route streams instead of blocking. */
export default function Loading() {
  return (
    <div aria-busy="true">
      <PageLoading title="Data retention" />
    </div>
  );
}
