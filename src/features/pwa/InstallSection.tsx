import { useEffect, useState } from "react";
import {
  isInstalledPwa,
  takeInstallPrompt,
  watchInstallPrompt,
  type InstallPromptEvent
} from "./installPrompt";
import { Button } from "../../ui/primitives/Button";

export function InstallSection() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isInstalledPwa);

  useEffect(
    () =>
      watchInstallPrompt((event) => {
        setPromptEvent(event);
        setInstalled(isInstalledPwa());
      }),
    []
  );

  async function install() {
    const event = takeInstallPrompt();
    if (!event) return;
    setPromptEvent(null);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
    } catch {
      // The browser declined the prompt; the instructions still work.
    }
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
