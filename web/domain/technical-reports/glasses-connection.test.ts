import { describe, expect, test } from "vitest";
import { captureSources, glassesConnection, glassesConnectionText } from "./capture-source";

const phone = { id: "p", label: "iPhone Microphone" };
const glasses = { id: "g", label: "Ray-Ban Meta Hands-Free" };
const buds = { id: "b", label: "Galaxy Buds2" };

describe("glassesConnection", () => {
  test("glasses in the microphone list are connected", () => {
    const connection = glassesConnection({ sources: captureSources([phone, buds, glasses]), areNamesShown: true, companion: null });
    expect(connection).toEqual({ state: "connected", name: "Ray-Ban Meta Hands-Free", microphoneId: "g" });
    expect(glassesConnectionText(connection)).toBe("Glasses connected · Ray-Ban Meta Hands-Free");
  });

  test("a headset without glasses says so", () => {
    const connection = glassesConnection({ sources: captureSources([phone, buds]), areNamesShown: true, companion: null });
    expect(connection).toEqual({ state: "headset", name: "Galaxy Buds2" });
    expect(glassesConnectionText(connection)).toBe("No glasses · headset connected (Galaxy Buds2)");
  });

  test("only the phone, with names shown, is no glasses", () => {
    const connection = glassesConnection({ sources: captureSources([phone]), areNamesShown: true, companion: null });
    expect(connection).toEqual({ state: "none" });
    expect(glassesConnectionText(connection)).toBe("No glasses connected");
  });

  test("hidden names can't tell, so it is not checked yet", () => {
    const connection = glassesConnection({ sources: captureSources([{ id: "x", label: "" }]), areNamesShown: false, companion: null });
    expect(connection).toEqual({ state: "unknown" });
    expect(glassesConnectionText(connection)).toBe("Glasses not checked yet");
  });

  test("inside the companion app its glasses status wins", () => {
    expect(glassesConnection({ sources: [], areNamesShown: false, companion: { glasses: "connected", deviceName: "Oakley Meta HSTN" } })).toEqual({ state: "connected", name: "Oakley Meta HSTN", microphoneId: null });
    expect(glassesConnectionText(glassesConnection({ sources: [], areNamesShown: false, companion: { glasses: "connected", deviceName: " " } }))).toBe("Glasses connected");
    expect(glassesConnection({ sources: [], areNamesShown: false, companion: { glasses: "disconnected", deviceName: "Ray-Ban Meta" } })).toEqual({ state: "none" });
  });

  test("a Bluetooth glasses mic still counts inside the companion app when the app has not linked them", () => {
    expect(glassesConnection({ sources: captureSources([phone, glasses]), areNamesShown: true, companion: { glasses: "unregistered", deviceName: "" } }).state).toBe("connected");
  });
});
