import { isInstalledPwa } from "../../lib/pwa";

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<(event: InstallPromptEvent | null) => void>();

function publish() {
  for (const listener of listeners) listener(deferred);
}

export function watchInstallPrompt(listener: (event: InstallPromptEvent | null) => void) {
  listeners.add(listener);
  listener(deferred);
  return () => {
    listeners.delete(listener);
  };
}

export function takeInstallPrompt() {
  const event = deferred;
  deferred = null;
  return event;
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferred = event as InstallPromptEvent;
  publish();
});

window.addEventListener("appinstalled", () => {
  deferred = null;
  publish();
});

export { isInstalledPwa };
