"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { ReportPhoto } from "@/application/ports";
import { LIMITS } from "@/domain/technical-reports";
import { reencodeToJpeg } from "@/lib/reencode-image";
import type { PhotoState } from "../_actions/photos";

export type PhotoActions = {
  upload: (form: FormData) => Promise<PhotoState>;
  remove: (reportId: string, photoId: string) => Promise<PhotoState>;
};

type Props = { reportId: string; unitId: string; unitIndex: number; photos: ReportPhoto[]; actions: PhotoActions };

/** The photos of one saved unit of a draft: add from the camera or the library, caption, remove. The browser strips each photo's metadata first. */
export function PhotoStrip({ reportId, unitId, unitIndex, photos, actions }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();
  const isFull = photos.length >= LIMITS.photosPerUnit;

  const handlePick = (files: FileList | null) => {
    const file = files?.[0];
    if (input.current) input.current.value = "";
    if (!file) return;
    setMessage(null);
    startWorking(async () => {
      try {
        const jpeg = await reencodeToJpeg(file);
        const form = new FormData();
        form.set("reportId", reportId);
        form.set("unitId", unitId);
        form.set("caption", caption);
        form.set("photo", jpeg, "photo.jpg");
        const outcome = await actions.upload(form);
        if (outcome.success) { setCaption(""); router.refresh(); } else setMessage(outcome.message);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "The photo could not be added.");
      }
    });
  };

  const handleRemove = (photoId: string) => {
    setMessage(null);
    startWorking(async () => {
      const outcome = await actions.remove(reportId, photoId).catch(() => ({ success: false, message: "The photo could not be removed." }) as PhotoState);
      if (outcome.success) router.refresh(); else setMessage(outcome.message);
    });
  };

  return (
    <div className="flex flex-col gap-3" aria-label={`Photos of unit ${unitIndex + 1}`}>
      <p className="text-body-md font-semibold">Photos · {photos.length} of {LIMITS.photosPerUnit}</p>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id} className="flex flex-col gap-2 rounded-card border border-hairline p-2">
              {photo.url ? (
                // A short-lived signed link to a private file: the image optimizer cannot fetch it, so a plain tag is right.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo.url} alt={photo.caption || `Photo ${photo.position + 1}`} className="aspect-[4/3] w-full rounded-control object-cover" loading="lazy" />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-control bg-board text-label-sm text-ink-2">Photo not available</div>
              )}
              {photo.caption && <p className="text-label-sm text-ink-2">{photo.caption}</p>}
              <Button type="button" variant="ghost" onClick={() => handleRemove(photo.id)} disabled={isWorking}>Remove photo</Button>
            </li>
          ))}
        </ul>
      )}
      <TextInput id={`u${unitIndex}-photo-caption`} label="Caption for the next photo (optional)" value={caption} maxLength={200} onChange={(event) => setCaption(event.target.value)} />
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => handlePick(event.target.files)} />
      <Button type="button" onClick={() => input.current?.click()} disabled={isWorking || isFull} className="self-start">
        {isWorking ? "Working…" : isFull ? "Photo limit reached" : "Add a photo"}
      </Button>
      {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
    </div>
  );
}
