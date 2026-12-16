import { describe, expect, test } from "vitest";
import { captureSources, chooseMicrophone, classifyMicrophone, hasChoice, sourceName } from "./capture-source";

describe("classifyMicrophone", () => {
  test.each([
    ["Ray-Ban Meta Hands-Free", "glasses"],
    ["Oakley Meta HSTN", "glasses"],
    ["Android XR Glasses (Bluetooth)", "glasses"],
    ["Bluetooth headset", "headset"],
    ["AirPods Pro Hands-Free AG Audio", "headset"],
    ["Galaxy Buds2", "headset"],
    ["iPhone Microphone", "phone"],
    ["Bottom microphone", "phone"],
    ["", "phone"],
  ] as const)("%s is %s", (label, kind) => {
    expect(classifyMicrophone(label)).toBe(kind);
  });
});

describe("captureSources", () => {
  test("puts glasses first, then headsets, then the phone, and drops the browser's aliases and repeats", () => {
    const sources = captureSources([
      { id: "default", label: "Default" },
      { id: "communications", label: "Communications" },
      { id: "phone", label: "Bottom microphone" },
      { id: "buds", label: "Galaxy Buds2" },
      { id: "rb", label: "Ray-Ban Meta" },
      { id: "rb", label: "Ray-Ban Meta" },
      { id: "", label: "" },
    ]);
    expect(sources.map((source) => source.id)).toEqual(["rb", "buds", "phone"]);
    expect(sources[0]).toEqual({ id: "rb", kind: "glasses", label: "Ray-Ban Meta" });
  });

  test("names a microphone the browser has not labelled yet by its kind", () => {
    expect(captureSources([{ id: "x", label: "  " }])).toEqual([{ id: "x", kind: "phone", label: "Phone microphone" }]);
  });
});

describe("chooseMicrophone", () => {
  const sources = captureSources([{ id: "rb", label: "Ray-Ban Meta" }, { id: "phone", label: "Bottom microphone" }]);

  test("keeps the technician's last choice when it is still there", () => {
    expect(chooseMicrophone(sources, "rb")?.kind).toBe("glasses");
  });

  test("falls back to the phone's default when the saved glasses are off or gone, or nothing was saved", () => {
    expect(chooseMicrophone(sources, "gone")).toBeNull();
    expect(chooseMicrophone(sources, null)).toBeNull();
  });
});

describe("sourceName and hasChoice", () => {
  test("says what is in use in a few words", () => {
    expect(sourceName({ kind: "glasses", label: "Ray-Ban Meta" })).toBe("Glasses · Ray-Ban Meta");
    expect(sourceName({ kind: "headset", label: "Headset" })).toBe("Headset");
    expect(sourceName({ kind: "phone", label: "Bottom microphone" })).toBe("Phone microphone");
  });

  test("shows the picker only with more than one microphone", () => {
    expect(hasChoice(captureSources([{ id: "a", label: "Mic" }]))).toBe(false);
    expect(hasChoice(captureSources([{ id: "a", label: "Mic" }, { id: "b", label: "Ray-Ban Meta" }]))).toBe(true);
  });
});
