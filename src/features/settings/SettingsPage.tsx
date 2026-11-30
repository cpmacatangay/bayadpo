import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { TILE_PALETTES } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { Button } from "../../ui/primitives/Button";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { useSession } from "../auth/useSession";

function displayNameFor(metadataName: unknown, email?: string) {
  if (typeof metadataName === "string" && metadataName.trim()) return metadataName.trim();
  return email?.split("@")[0] ?? "Your account";
}

export function SettingsPage() {
  useDocumentTitle("Settings · BayadPo");
  const { user, signOut } = useSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const name = displayNameFor(user?.user_metadata?.display_name, user?.email);
  const [signOutPending, setSignOutPending] = useState(false);

  async function handleSignOut() {
    if (signOutPending) return;
    setSignOutPending(true);
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch {
      setSignOutPending(false);
      toast("We couldn't sign you out. Check your connection and try again.");
    }
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account and the fine print." />

      <section className="card settings">
        <div className="settings__section">
          <div className="settings__intro">
            <h2 className="settings__title">Profile</h2>
            <p className="settings__description">
              This is how you appear to the people you split with.
            </p>
          </div>
          <div className="settings__panel">
            <div className="settings__identity">
              <PersonAvatar name={name} palette={TILE_PALETTES[0]} size="lg" />
              <div>
                <p className="settings__name">{name}</p>
                <p className="settings__email">{user?.email ?? "No email on this session"}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="settings__section">
          <div className="settings__intro">
            <h2 className="settings__title">Currency</h2>
            <p className="settings__description">
              Amounts are recorded in integer centavos and shown in Philippine pesos.
            </p>
          </div>
          <div className="settings__panel">
            <p className="settings__value">PHP · Philippine pesos</p>
            <p className="settings__hint">Fixed for the MVP. More currencies later.</p>
          </div>
        </div>

        <div className="settings__section">
          <div className="settings__intro">
            <h2 className="settings__title">Account</h2>
            <p className="settings__description">Signing out keeps every shared record in place.</p>
          </div>
          <div className="settings__panel">
            <Button
              variant="secondary"
              onClick={() => void handleSignOut()}
              isLoading={signOutPending}
              loadingLabel="Signing out…"
            >
              Sign out
            </Button>
          </div>
        </div>

        <div className="settings__section">
          <div className="settings__intro">
            <h2 className="settings__title">About</h2>
            <p className="settings__description">
              BayadPo is a shared expense ledger for friends, couples, and family.
            </p>
          </div>
          <div className="settings__panel">
            <p className="settings__value">Version 0.1.0</p>
            <p className="settings__hint">
              Asia/Manila · PHP · BayadPo records payments; it never moves money.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
