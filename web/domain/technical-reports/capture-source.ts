/**
 * Capture sources: where a field report's sound and pictures come from. The phone's own microphone and camera, a Bluetooth headset
 * (smart glasses such as Ray-Ban Meta, Oakley Meta or Android XR glasses pair with the phone as one), and later a companion app that
 * reads a pair of glasses directly. The session and the report rules never ask which one it is: they only see audio and photos.
 * Pure: no browser, no clock.
 */

/** What kind of thing the sound or the picture comes from. `companion` is the native glasses app (SP-6), through web/lib/companion-bridge.ts. */
export type CaptureSourceKind = "phone" | "headset" | "glasses" | "companion";

/** A microphone the technician can pick, as the browser names it. An empty label means the browser has not shown names yet. */
export type MicrophoneOption = { id: string; label: string };

/** A microphone with its kind worked out, ready to show in the picker. */
export type CaptureSource = { id: string; kind: CaptureSourceKind; label: string };

/**
 * A source of live audio for the assistant. The browser adapter opens a microphone by its id; a companion app would open the glasses'
 * own stream. `onLost` runs once if the source goes away mid-session (glasses taken off, out of range, battery).
 */
export interface AudioCaptureSource<Stream> {
  readonly source: CaptureSource;
  open(onLost: () => void): Promise<Stream>;
}

/** A source of still photos for a report. The phone's library is one; a companion app would be another. Each photo is re-encoded before upload. */
export interface PhotoCaptureSource<Photo> {
  readonly kind: CaptureSourceKind;
  pick(): Promise<Photo[]>;
}

const GLASSES_WORDS = ["ray-ban", "rayban", "oakley", "meta", "android xr", "glasses", "xreal", "rokid", "vuzix", "even g", "realwear", "solos", "echo frames"];
const HEADSET_WORDS = ["bluetooth", "hands-free", "handsfree", "headset", "airpods", "buds", "earbuds", "headphones", "hfp"];

/** Works out whether a microphone is the phone, a pair of glasses or another headset from the name the browser gives it. */
export function classifyMicrophone(label: string): CaptureSourceKind {
  const name = label.toLowerCase();
  if (GLASSES_WORDS.some((word) => name.includes(word))) return "glasses";
  if (HEADSET_WORDS.some((word) => name.includes(word))) return "headset";
  return "phone";
}

const KIND_NAMES: Record<CaptureSourceKind, string> = { phone: "Phone microphone", headset: "Headset", glasses: "Glasses", companion: "Glasses app" };

/** The microphones in the order the picker shows them: glasses first, then headsets, then the phone. Duplicates and the browser's "default" alias are left out. */
export function captureSources(options: MicrophoneOption[]): CaptureSource[] {
  const rank: Record<CaptureSourceKind, number> = { glasses: 0, companion: 1, headset: 2, phone: 3 };
  const seen = new Set<string>();
  const sources: CaptureSource[] = [];
  for (const option of options) {
    if (option.id === "" || option.id === "default" || option.id === "communications" || seen.has(option.id)) continue;
    seen.add(option.id);
    const kind = classifyMicrophone(option.label);
    sources.push({ id: option.id, kind, label: option.label.trim() || KIND_NAMES[kind] });
  }
  return sources.sort((first, second) => rank[first.kind] - rank[second.kind]);
}

/** A short name for the microphone in use, for the live screen: "Glasses · Ray-Ban Meta" or "Phone microphone". */
export function sourceName(source: Pick<CaptureSource, "kind" | "label">): string {
  if (source.kind === "phone") return KIND_NAMES.phone;
  const label = source.label.trim();
  return label === "" || label === KIND_NAMES[source.kind] ? KIND_NAMES[source.kind] : `${KIND_NAMES[source.kind]} · ${label}`;
}

/**
 * The microphone to open: the one the technician picked last time on this device if it is still there, otherwise the phone's own
 * (null, which means the browser's default). A pair of glasses that is off or out of range is never waited for.
 */
export function chooseMicrophone(sources: CaptureSource[], savedId: string | null): CaptureSource | null {
  if (savedId === null) return null;
  return sources.find((source) => source.id === savedId) ?? null;
}

/** True when the picker is worth showing: there is more than one microphone to choose from. */
export function hasChoice(sources: CaptureSource[]): boolean {
  return sources.length > 1;
}

/**
 * Whether smart glasses are connected to the phone right now (SP-7). A Bluetooth microphone is listed by the browser only while it is
 * connected, so a pair of glasses in the list means they are on and linked. Inside the companion app its own glasses status wins.
 * `unknown`: the browser hides device names until the microphone has been allowed once, so nothing can be told yet.
 */
export type GlassesConnection =
  | { state: "connected"; name: string; microphoneId: string | null }
  | { state: "headset"; name: string }
  | { state: "none" }
  | { state: "unknown" };

/** What the glasses connection is worked out from: the microphones listed, whether the browser showed their names, and the companion app's status if the page runs inside it. */
export type GlassesConnectionInput = {
  sources: CaptureSource[];
  areNamesShown: boolean;
  companion: { glasses: "connected" | "disconnected" | "unregistered"; deviceName: string } | null;
};

/** Works out the glasses connection: glasses first (with the microphone to listen through, none for the companion app's own link), then a headset that is not glasses, then nothing. */
export function glassesConnection({ sources, areNamesShown, companion }: GlassesConnectionInput): GlassesConnection {
  if (companion?.glasses === "connected") return { state: "connected", name: companion.deviceName.trim() || KIND_NAMES.glasses, microphoneId: null };
  const glasses = sources.find((source) => source.kind === "glasses");
  if (glasses) return { state: "connected", name: glasses.label, microphoneId: glasses.id };
  const headset = sources.find((source) => source.kind === "headset");
  if (headset) return { state: "headset", name: headset.label };
  if (companion) return { state: "none" };
  return areNamesShown ? { state: "none" } : { state: "unknown" };
}

/** The status line for the glasses: "Glasses connected · Ray-Ban Meta", "No glasses connected". */
export function glassesConnectionText(connection: GlassesConnection): string {
  switch (connection.state) {
    case "connected":
      return connection.name === KIND_NAMES.glasses ? "Glasses connected" : `Glasses connected · ${connection.name}`;
    case "headset":
      return `No glasses · headset connected (${connection.name})`;
    case "none":
      return "No glasses connected";
    default:
      return "Glasses not checked yet";
  }
}
