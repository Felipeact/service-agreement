/**
 * The companion bridge: the messages between the Field Reports page and the thin native app (iOS or Android) that reads a pair of
 * Meta glasses' camera through Meta's Wearables Device Access Toolkit (SP-6). The native app only hosts the page in a web view and
 * bridges the glasses; sign-in, drafts, rules and saving stay in the web app. The glasses' microphone keeps reaching the page as a
 * Bluetooth headset (SP-5), because the toolkit's own audio stream is not allowed in published apps yet.
 *
 * Every message is a JSON object with `v` (the contract version) and `type`. Pure: no browser, no clock.
 * Full contract: docs/companion/bridge.md.
 */

/** The contract version this page speaks. The native app sends the version it speaks in `hello`; a different major one is ignored. */
export const COMPANION_VERSION = 1;

/** The largest photo the native app may send, as base64 characters (about 9 MB of JPEG). Anything larger is dropped. */
export const MAX_PHOTO_BASE64 = 12_000_000;

/** What a photo is for: a picture for a unit, or one frame for reading a nameplate (the native app may send it smaller). */
export type CapturePurpose = "photo" | "nameplate";

/** Where the glasses are: registered with the Meta AI app and connected, registered but not connected, or never registered. */
export type GlassesState = "connected" | "disconnected" | "unregistered";

/** Why a capture failed, as the native app reports it. */
export type CompanionErrorCode = "not-connected" | "permission-denied" | "busy" | "timeout" | "failed";

/** Page to native app. */
export type CompanionRequest =
  | { v: typeof COMPANION_VERSION; type: "hello" }
  | { v: typeof COMPANION_VERSION; type: "capture"; id: string; purpose: CapturePurpose }
  | { v: typeof COMPANION_VERSION; type: "connect" };

/** Native app to page. A `photo` with `id` null was taken on the glasses (button or "photo") without the page asking. */
export type CompanionMessage =
  | { type: "hello"; app: string; platform: "ios" | "android"; version: number }
  | { type: "state"; glasses: GlassesState; deviceName: string }
  | { type: "photo"; id: string | null; mime: "image/jpeg"; data: string; width: number; height: number }
  | { type: "error"; id: string | null; code: CompanionErrorCode; message: string };

const ERROR_CODES: CompanionErrorCode[] = ["not-connected", "permission-denied", "busy", "timeout", "failed"];
const GLASSES_STATES: GlassesState[] = ["connected", "disconnected", "unregistered"];
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max) : "");
const size = (value: unknown): number => (typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 20_000 ? value : 0);
const requestId = (value: unknown): string | null => (typeof value === "string" && /^[A-Za-z0-9-]{1,64}$/.test(value) ? value : null);

/**
 * Reads one message from the native app: a JSON string or an already parsed object. Returns null for anything that is not a valid
 * message of this contract version, so a broken or hostile message can never reach a report.
 */
export function parseCompanionMessage(raw: unknown): CompanionMessage | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    if (raw.length > MAX_PHOTO_BASE64 + 4_096) return null;
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isRecord(value) || value.v !== COMPANION_VERSION) return null;
  switch (value.type) {
    case "hello": {
      const platform = value.platform;
      if (platform !== "ios" && platform !== "android") return null;
      const version = typeof value.version === "number" ? value.version : COMPANION_VERSION;
      return { type: "hello", app: text(value.app, 40), platform, version };
    }
    case "state": {
      const glasses = GLASSES_STATES.find((state) => state === value.glasses);
      return glasses ? { type: "state", glasses, deviceName: text(value.deviceName, 80).trim() } : null;
    }
    case "photo": {
      const data = value.data;
      if (value.mime !== "image/jpeg" || typeof data !== "string" || data.length === 0 || data.length > MAX_PHOTO_BASE64 || !BASE64.test(data)) return null;
      return { type: "photo", id: requestId(value.id), mime: "image/jpeg", data, width: size(value.width), height: size(value.height) };
    }
    case "error": {
      const code = ERROR_CODES.find((item) => item === value.code) ?? "failed";
      return { type: "error", id: requestId(value.id), code, message: text(value.message, 200) };
    }
    default:
      return null;
  }
}

/** The request asking the glasses for one photo. */
export function captureRequest(id: string, purpose: CapturePurpose): CompanionRequest {
  return { v: COMPANION_VERSION, type: "capture", id, purpose };
}

/** What the technician is told when a capture fails, in plain words. */
export function captureErrorText(code: CompanionErrorCode): string {
  switch (code) {
    case "not-connected":
      return "Your glasses are not connected. Open the Meta AI app, check they are on and paired, then try again.";
    case "permission-denied":
      return "The camera on your glasses is not allowed for Service Pacts. Allow it in the Meta AI app, then try again.";
    case "busy":
      return "The glasses are busy with another photo. Try again in a moment.";
    case "timeout":
      return "The glasses did not send the photo in time. Try again.";
    default:
      return "The glasses could not take the photo. Try again, or use Add a photo.";
  }
}

/** The short status line for the glasses in the companion app: "Ray-Ban Meta connected", "Glasses not connected". */
export function glassesStatusText(state: GlassesState, deviceName: string): string {
  const name = deviceName || "Glasses";
  if (state === "connected") return `${name} connected`;
  if (state === "disconnected") return `${name} not connected`;
  return "Glasses not set up";
}
