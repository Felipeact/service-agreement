"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/composition";
import { LIMITS, TECHNICAL_REPORTS_MODULE, canReport, cleanPhotoCaption, hasModule, validatePhotoUpload } from "@/domain/technical-reports";

export type PhotoState = { success: true; message: string } | { success: false; message: string };

const ids = z.object({ reportId: z.string().uuid(), unitId: z.string().uuid() });
const REFUSALS = {
  forbidden: "You can't add photos to this report.",
  not_found: "This report or unit no longer exists.",
  locked: "This report was already sent, so its photos can't change.",
  invalid: "That photo can't be stored.",
  too_many: `A unit holds up to ${LIMITS.photosPerUnit} photos.`,
  unavailable: "The photo could not be saved. Try again in a moment.",
} as const;

async function allowed() {
  const container = await getContainer();
  const member = await container.currentMember();
  if (member.status !== "member" || !canReport(member.role, "edit_draft", true)) return null;
  const modules = await container.reportModules().catch(() => []);
  return hasModule(modules, TECHNICAL_REPORTS_MODULE) ? container : null;
}

/** Stores one photo on a unit of a draft. The browser has already re-encoded it, which removed its location data. */
export async function uploadPhotoAction(form: FormData): Promise<PhotoState> {
  const container = await allowed();
  if (!container) return { success: false, message: "You can't use this here." };
  const parsed = ids.safeParse({ reportId: form.get("reportId"), unitId: form.get("unitId") });
  const file = form.get("photo");
  if (!parsed.success || !(file instanceof Blob)) return { success: false, message: REFUSALS.invalid };
  const checked = validatePhotoUpload({ contentType: file.type, bytes: file.size });
  if (!checked.ok) return { success: false, message: checked.reason };

  const result = await container.addReportPhoto({
    ...parsed.data, photoId: crypto.randomUUID(), caption: cleanPhotoCaption(String(form.get("caption") ?? "")),
    contentType: checked.contentType, bytes: new Uint8Array(await file.arrayBuffer()),
  });
  if (!result.ok) return { success: false, message: REFUSALS[result.reason] };
  revalidatePath(`/technical-reports/${parsed.data.reportId}`);
  return { success: true, message: "Photo added." };
}

/** Removes one photo from a draft. */
export async function removePhotoAction(reportId: unknown, photoId: unknown): Promise<PhotoState> {
  const container = await allowed();
  if (!container) return { success: false, message: "You can't use this here." };
  const parsed = z.object({ reportId: z.string().uuid(), photoId: z.string().uuid() }).safeParse({ reportId, photoId });
  if (!parsed.success) return { success: false, message: REFUSALS.invalid };
  const result = await container.removeReportPhoto(parsed.data.photoId);
  if (!result.ok) return { success: false, message: REFUSALS[result.reason] };
  revalidatePath(`/technical-reports/${parsed.data.reportId}`);
  return { success: true, message: "Photo removed." };
}
