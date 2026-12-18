"use client";

import { useEffect, useState } from "react";
import { Glasses } from "lucide-react";
import { Button } from "@/components/ui/button";
import { glassesConnectionText } from "@/domain/technical-reports/capture-source";
import { isGlassesPromptHidden, setGlassesPromptHidden } from "@/lib/capture-sources";
import { useGlassesConnection } from "@/lib/use-glasses-connection";

type Props = {
  /** Offers "I don't use glasses", which folds the connect steps on this phone (the assistant's start screen). */
  canHide?: boolean;
  /** The microphone the assistant will listen through, to tell whether the connected glasses are the one in use. */
  microphoneInUse?: string | null;
  /** Listens through the connected glasses. Not set where there is no microphone choice. */
  onUseGlasses?: (microphoneId: string) => void;
  /** Runs after a check, so a microphone list on the same screen can pick up the names it now has. */
  onChecked?: () => void;
};

const DOT = { connected: "bg-pill-completed-ink", headset: "bg-pill-sent-ink", none: "bg-pill-sent-ink", unknown: "bg-ink-2" } as const;

/**
 * Whether smart glasses are connected to this phone (SP-7): a green dot and the glasses' name when they are, and short steps to connect
 * them when they are not. The browser cannot pair Bluetooth itself, so the steps send the technician to the phone's settings or the Meta
 * AI app and back to Check again. Inside the companion app, Connect glasses asks the app to connect them.
 */
export function GlassesStatus({ canHide = false, microphoneInUse = null, onUseGlasses, onChecked }: Props) {
  const { connection, isChecking, check, connectInApp } = useGlassesConnection();
  const [isPromptHidden, setIsPromptHidden] = useState(false);

  useEffect(() => {
    // Browser storage can only be read after hydration, so the choice arrives in an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (canHide) setIsPromptHidden(isGlassesPromptHidden(window.localStorage));
  }, [canHide]);

  const handleCheck = async () => {
    await check();
    onChecked?.();
  };

  const handleHide = (isHidden: boolean) => {
    setIsPromptHidden(isHidden);
    setGlassesPromptHidden(window.localStorage, isHidden);
  };

  const isConnected = connection.state === "connected";
  const isFolded = canHide && isPromptHidden && !isConnected;
  const glassesMic = isConnected ? connection.microphoneId : null;
  const isInUse = glassesMic !== null && glassesMic === microphoneInUse;

  return (
    <section aria-label="Smart glasses" className={`flex flex-col gap-2.5 rounded-card border p-3 ${isConnected ? "border-pill-completed-border bg-pill-completed" : "border-hairline bg-surface"}`}>
      <div className="flex min-h-11 items-center gap-3">
        <span className="relative shrink-0">
          <Glasses className={`size-6 ${isConnected ? "text-pill-completed-ink" : "text-ink-2"}`} aria-hidden="true" />
          <span aria-hidden="true" className={`absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-surface ${DOT[connection.state]}`} />
        </span>
        <p role="status" aria-live="polite" className="min-w-0 flex-1 text-body-md font-semibold break-words">{glassesConnectionText(connection)}</p>
        {isFolded && <Button type="button" size="sm" variant="ghost" onClick={() => handleHide(false)}>Connect glasses</Button>}
      </div>

      {isConnected && (
        <div className="flex flex-col gap-2">
          <p className="text-label-sm text-ink-2">
            {glassesMic === null ? "The glasses app has them linked. Photos can come straight from the glasses." : isInUse ? "The assistant listens and talks through them. Keep the phone in your pocket." : "Connected, but the assistant still listens through the phone."}
          </p>
          {glassesMic !== null && !isInUse && onUseGlasses && <Button type="button" variant="primary" size="lg" className="self-start" onClick={() => onUseGlasses(glassesMic)}>Listen through the glasses</Button>}
        </div>
      )}

      {!isConnected && !isFolded && (
        <div className="flex flex-col gap-2.5">
          {connection.state === "unknown" ? (
            <p className="text-label-sm text-ink-2">Wearing smart glasses? Check for them: the phone asks for the microphone once so it can see what is paired.</p>
          ) : (
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-label-sm text-ink-2">
              <li>Turn the glasses on and put them on.</li>
              <li>{connectInApp ? "Tap Connect glasses and follow the glasses app." : "Pair them with this phone: Ray-Ban Meta and Oakley Meta through the Meta AI app, other glasses in the phone's Bluetooth settings."}</li>
              <li>Come back here and tap Check again.</li>
            </ol>
          )}
          <div className="flex flex-wrap gap-2">
            {connectInApp && <Button type="button" variant="primary" size="lg" onClick={connectInApp}>Connect glasses</Button>}
            <Button type="button" variant={connectInApp ? "secondary" : "primary"} size="lg" onClick={() => void handleCheck()} disabled={isChecking}>
              {isChecking ? "Checking…" : connection.state === "unknown" ? "Check for glasses" : "Check again"}
            </Button>
            {canHide && <Button type="button" variant="ghost" size="lg" onClick={() => handleHide(true)}>I don&apos;t use glasses</Button>}
          </div>
        </div>
      )}
    </section>
  );
}
