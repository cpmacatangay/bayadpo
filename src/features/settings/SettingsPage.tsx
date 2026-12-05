import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { errorMessage } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { TILE_PALETTES } from "../../ui/people";
import { PageHeader } from "../../ui/layout/PageHeader";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { PersonAvatar } from "../../ui/primitives/PersonAvatar";
import { useToast } from "../../ui/primitives/toastContext";
import { useSession } from "../auth/useSession";
import { displayNameForUser } from "../auth/displayName";
import { useDashboard } from "../dashboard/useDashboard";
import { updateProfile } from "../profile/api";
import { CloseAccountSheet } from "../profile/CloseAccountSheet";
import { InstallSection } from "../pwa/InstallSection";

export function SettingsPage() {
  useDocumentTitle("Settings · BayadPo");
  const { user, signOut } = useSession();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: dashboard } = useDashboard();
  const profile = dashboard?.profile;
  const sessionName = displayNameForUser(user);
  const name = profile?.display_name ?? sessionName;
  const [draftName, setDraftName] = useState(name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [signOutPending, setSignOutPending] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);

  useEffect(() => {
    setDraftName(name);
  }, [name]);

  const updateMutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast("Name updated.");
      setNameError(null);
    },
    onError: (error) => setNameError(errorMessage(error))
  });

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameError(null);
    if (!draftName.trim()) {
      setNameError("Enter the name your friends should see.");
      return;
    }
    if (draftName.trim().length > 50) {
      setNameError("Use 50 characters or fewer.");
      return;
    }
    updateMutation.mutate({ displayName: draftName.trim() });
  }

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
            <form className="settings__form" onSubmit={handleProfileSubmit} noValidate>
              <Field
                label="Display name"
                htmlFor="settings-name"
                hint="Your friends see this name on shared expenses."
                error={nameError}
              >
                <Input
                  id="settings-name"
                  name="display_name"
                  maxLength={50}
                  value={draftName}
                  onChange={(event) => {
                    setDraftName(event.target.value);
                    setNameError(null);
                  }}
                />
              </Field>
              <div className="settings__actions">
                <Button
                  type="submit"
                  isLoading={updateMutation.isPending}
                  loadingLabel="Saving…"
                  disabled={draftName.trim() === name || !draftName.trim()}
                >
                  Save name
                </Button>
                {draftName.trim() === name || !draftName.trim() ? (
                  <p className="settings__hint settings__hint--action">
                    {!draftName.trim()
                      ? "Enter a display name to save."
                      : "Change your name to save."}
                  </p>
                ) : null}
              </div>
            </form>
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
            <p className="settings__hint">PHP only for now. More currencies later.</p>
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
            <h2 className="settings__title">App</h2>
            <p className="settings__description">
              Install BayadPo on this phone or computer for a full-screen tab.
            </p>
          </div>
          <InstallSection />
        </div>

        <div className="settings__section">
          <div className="settings__intro">
            <h2 className="settings__title">Close account</h2>
            <p className="settings__description">
              Closing anonymizes your profile and removes you from active groups. Shared records
              stay in place.
            </p>
          </div>
          <div className="settings__panel">
            <p className="settings__value">
              Available when your balance is zero and you don't own a shared group.
            </p>
            <p className="settings__hint">
              The close sheet shows exactly what still needs settling.
            </p>
            <div className="settings__actions">
              <Button variant="danger" onClick={() => setCloseOpen(true)}>
                Close account
              </Button>
            </div>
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
            <p className="settings__hint">
              <Link to="/privacy">Privacy and retention</Link>
            </p>
          </div>
        </div>
      </section>

      <CloseAccountSheet open={closeOpen} onOpenChange={setCloseOpen} />
    </>
  );
}
