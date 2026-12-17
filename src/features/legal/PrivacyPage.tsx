import { Link } from "react-router-dom";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { StandalonePage } from "../../ui/layout/StandalonePage";
import { Button } from "../../ui/primitives/Button";

export function PrivacyPage() {
  useDocumentTitle("Privacy and retention · BayadPo");

  return (
    <StandalonePage
      title="Privacy and retention"
      description="How BayadPo handles your account, your groups, and the records behind your balances."
      action={
        <Button asChild>
          <Link to="/">Back to BayadPo</Link>
        </Button>
      }
    >
      <div className="privacy">
        <section className="privacy__section">
          <h2 className="settings__title">What we store</h2>
          <p className="settings__description">
            Your Google name, email address, and profile photo are used for sign-in and to show who
            you are to your friends. We also store the groups you join, the expenses and splits you
            record, settlements, comments, and timestamps.
          </p>
          <p className="settings__description">
            BayadPo never stores card numbers, bank details, or payment credentials. It records
            payments; it never moves money.
          </p>
        </section>

        <section className="privacy__section">
          <h2 className="settings__title">Why we keep it</h2>
          <p className="settings__description">
            The ledger is the product. Expense and settlement records are kept so every member can
            see the same balances and agree on the next payment.
          </p>
        </section>

        <section className="privacy__section">
          <h2 className="settings__title">Who processes it</h2>
          <p className="settings__description">
            Supabase hosts the database and authentication, Cloudflare serves the app, and Google
            provides sign-in. Sentry receives error reports without your financial records. These
            providers process data on BayadPo&apos;s behalf.
          </p>
        </section>

        <section className="privacy__section">
          <h2 className="settings__title">Retention and account closure</h2>
          <p className="settings__description">
            Active accounts keep their data until you close the account. When you close it, your
            profile is anonymized to “Former member”, your friendships and active memberships are
            removed, and your sign-in and Google identity are deleted.
          </p>
          <p className="settings__description">
            Shared expenses and settlements stay in the ledger with the anonymized profile so other
            people&apos;s balances remain correct. Historical activity summaries that named you are
            rewritten to “Former member” too.
          </p>
        </section>

        <section className="privacy__section">
          <h2 className="settings__title">Your choices</h2>
          <p className="settings__description">
            You can change your display name in Settings, or close your account once every balance
            is settled and any shared group you own is archived or handed over. Closing an account
            cannot be undone; signing in again with Google creates a new, empty account.
          </p>
        </section>

        <section className="privacy__section">
          <h2 className="settings__title">Contact</h2>
          <p className="settings__description">
            Questions about privacy or a deletion request:{" "}
            <a href="mailto:privacy@bayadpo.ph">privacy@bayadpo.ph</a>.
          </p>
        </section>

        <p className="page-note">Last updated 18 December 2026.</p>
      </div>
    </StandalonePage>
  );
}
