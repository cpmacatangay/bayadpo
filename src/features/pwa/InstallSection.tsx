import { useEffect, useState } from "react";
import { Button } from "../../ui/primitives/Button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function InstallSection() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    function handlePrompt(event: Event) {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    }

    window.addEventListener("beforeinstallprompt", handlePrompt);
    return () => window.removeEventListener("beforeinstallprompt", handlePrompt);
  }, []);

  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  return (
    <div className="settings__panel">
      {installed ? (
        <p className="settings__value">BayadPo is installed.</p>
      ) : promptEvent ? (
        <>
          <p className="settings__value">Install BayadPo on this device.</p>
          <div className="settings__actions">
            <Button variant="secondary" onClick={() => void install()}>
              Install app
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="settings__value">Add BayadPo to your home screen.</p>
          <p className="settings__hint">
            On Android or Chrome, use the browser's install action. On iPhone or iPad, open this
            page in Safari, tap Share, then <strong>Add to Home Screen</strong>. The installed app
            opens full-screen and keeps the same account.
          </p>
        </>
      )}
    </div>
  );
}
