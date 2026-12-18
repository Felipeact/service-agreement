"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Glasses } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextInput } from "@/components/ui/text-input";
import type { ReportPhoto } from "@/application/ports";
import { LIMITS } from "@/domain/technical-reports";
import { glassesStatusText } from "@/domain/technical-reports/companion";
import { companionPhotoSource } from "@/lib/companion-bridge";
import { reencodeToJpeg } from "@/lib/reencode-image";
import { useCompanion } from "@/lib/use-companion";
import type { PhotoState } from "../_actions/photos";

export type PhotoActions = {
  upload: (form: FormData) => Promise<PhotoState>;
  remove: (reportId: string, photoId: string) => Promise<PhotoState>;
};

type Props = { reportId: string; unitId: string; unitIndex: number; photos: ReportPhoto[]; actions: PhotoActions };

/**
 * The photos of one saved unit of a draft: add from the camera or the library, caption, remove. The browser strips each photo's
 * metadata first. Inside the companion glasses app (SP-6) there is also Take with glasses, one photo straight from the glasses' camera.
 */
export function PhotoStrip({ reportId, unitId, unitIndex, photos, actions }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const glassesInput = useRef<HTMLInputElement>(null);
  const [isGlassesHintOpen, setIsGlassesHintOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isWorking, startWorking] = useTransition();
  const isFull = photos.length >= LIMITS.photosPerUnit;
  const companion = useCompanion();
  const isGlassesConnected = companion.status.glasses === "connected";

  /**
   * Adds the picked photos one by one, up to the unit's limit. Each is re-encoded first, which drops location data, so a photo from a
   * pair of glasses is handled exactly like one from the phone.
   */
  const handlePick = (files: FileList | null) => {
    const all = Array.from(files ?? []);
    if (input.current) input.current.value = "";
    if (glassesInput.current) glassesInput.current.value = "";
    addPhotos(async () => all);
  };

  /** Gets the photos (from a picker or the glasses), then re-encodes and uploads what still fits on the unit. */
  const addPhotos = (getPhotos: () => Promise<Blob[]>) => {
    setMessage(null);
    startWorking(async () => {
      let all: Blob[];
      try {
        all = await getPhotos();
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "The photo could not be taken.");
        return;
      }
      const picked = all.slice(0, Math.max(0, LIMITS.photosPerUnit - photos.length));
      const isOverLimit = all.length > picked.length;
      if (picked.length === 0) return;
      let added = 0;
      for (const file of picked) {
        try {
          const jpeg = await reencodeToJpeg(file);
          const form = new FormData();
          form.set("reportId", reportId);
          form.set("unitId", unitId);
          form.set("caption", caption);
          form.set("photo", jpeg, "photo.jpg");
          const outcome = await actions.upload(form);
          if (!outcome.success) { setMessage(outcome.message); break; }
          added += 1;
        } catch (err) {
          setMessage(err instanceof Error ? err.message : "The photo could not be added.");
          break;
        }
      }
      if (added > 0) { setCaption(""); router.refresh(); }
      if (isOverLimit && added === picked.length) setMessage(`Only ${picked.length} more photo${picked.length === 1 ? "" : "s"} fit on this unit; the rest were left out.`);
    });
  };

  const handleTakeWithGlasses = () => {
    const bridge = companion.bridge;
    if (!bridge) return;
    addPhotos(() => companionPhotoSource(bridge).pick());
  };

  const handleFromGlasses = () => {
    setIsGlassesHintOpen(true);
    glassesInput.current?.click();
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
      <input ref={glassesInput} type="file" accept="image/*" multiple className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => handlePick(event.target.files)} />
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => input.current?.click()} disabled={isWorking || isFull}>
          {isWorking ? "Working…" : isFull ? "Photo limit reached" : "Add a photo"}
        </Button>
        {companion.bridge && (
          <Button type="button" variant="secondary" onClick={handleTakeWithGlasses} disabled={isWorking || isFull || !isGlassesConnected} aria-describedby={`u${unitIndex}-glasses-status`}>
            <Camera className="size-4" aria-hidden="true" />Take with glasses
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={handleFromGlasses} disabled={isWorking || isFull} aria-describedby={isGlassesHintOpen ? `u${unitIndex}-glasses-hint` : undefined}>
          <Glasses className="size-4" aria-hidden="true" />From your glasses
        </Button>
      </div>
      {companion.bridge && (
        <p id={`u${unitIndex}-glasses-status`} className="text-label-sm text-ink-2">
          {glassesStatusText(companion.status.glasses, companion.status.deviceName)}
          {!isGlassesConnected && (
            <>
              {" · "}
              <button type="button" className="min-h-11 font-medium text-ink underline underline-offset-2" onClick={() => companion.bridge?.connect()}>Connect glasses</button>
            </>
          )}
        </p>
      )}
      {isGlassesHintOpen && (
        <p id={`u${unitIndex}-glasses-hint`} className="text-label-sm text-ink-2">
          Photos taken with the glasses&apos; button are saved to this phone&apos;s photo library by the Meta AI app (if they are not there yet, import them in the Meta AI app first). Pick one or several; each is copied without its location before it is added.
        </p>
      )}
      {message && <p role="alert" className="text-body-md font-medium text-danger">{message}</p>}
    </div>
  );
}
