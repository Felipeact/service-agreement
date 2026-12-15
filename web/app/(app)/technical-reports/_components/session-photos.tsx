"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import type { ReportPhoto } from "@/application/ports";
import { LIMITS } from "@/domain/technical-reports";
import { clearSessionPhotos, listSessionPhotos, planUploads, removeSessionPhoto, type SessionPhoto } from "@/lib/session-photos";
import type { PhotoActions } from "./photo-strip";

type Props = { reportId: string; unitIds: (string | null)[]; existing: ReportPhoto[]; actions: PhotoActions };

/**
 * Photos kept during an assistant session wait on the phone. Once the report is saved and its units have ids, this offers to add them.
 * Each photo goes through the same upload action as any report photo, and is removed from the phone only after it was stored.
 */
export function SessionPhotos({ reportId, unitIds, existing, actions }: Props) {
  const router = useRouter();
  const [waiting, setWaiting] = useState<SessionPhoto[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();

  useEffect(() => {
    void listSessionPhotos().then(setWaiting);
  }, []);

  if (waiting.length === 0) return null;
  const isSaved = unitIds.length > 0 && unitIds.every(Boolean);
  const plan = planUploads(waiting, unitIds, (unitId) => existing.filter((photo) => photo.unitId === unitId).length, LIMITS.photosPerUnit);

  const handleAdd = () => {
    setMessage(null);
    startWorking(async () => {
      let failed = 0;
      for (const { photo, unitId } of plan) {
        const form = new FormData();
        form.set("reportId", reportId);
        form.set("unitId", unitId);
        form.set("caption", "");
        form.set("photo", photo.blob, "photo.jpg");
        const outcome = await actions.upload(form).catch(() => ({ success: false as const, message: "" }));
        if (outcome.success) await removeSessionPhoto(photo.id);
        else failed += 1;
      }
      setWaiting(await listSessionPhotos());
      setMessage(failed > 0 ? `${failed} photo${failed === 1 ? "" : "s"} could not be added. They are still on this phone; try again.` : "Photos added.");
      router.refresh();
    });
  };

  const handleDiscard = () => {
    startWorking(async () => {
      await clearSessionPhotos();
      setWaiting([]);
    });
  };

  return (
    <div className="flex flex-col gap-2 rounded-card border border-action-glow bg-action-tint p-3" role="region" aria-label="Photos from your assistant session">
      <p className="text-body-md font-semibold">{waiting.length} photo{waiting.length === 1 ? "" : "s"} from your assistant session</p>
      {!isSaved && <p className="text-body-md text-ink-2">Save the draft first. Then you can add them to their units.</p>}
      {isSaved && plan.length < waiting.length && <p className="text-body-md text-ink-2">Some photos belong to a unit that isn&apos;t in this report or is full, so they wait.</p>}
      {message && <p role="status" className="text-body-md text-ink-2">{message}</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" variant="primary" size="lg" disabled={!isSaved || plan.length === 0 || isWorking} onClick={handleAdd}>{isWorking ? "Adding…" : `Add ${plan.length} photo${plan.length === 1 ? "" : "s"}`}</Button>
        <Button type="button" size="lg" disabled={isWorking} onClick={handleDiscard}>Discard them</Button>
      </div>
    </div>
  );
}
