import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthLoadingScreen } from "../../app/RequireAuth";
import { errorMessage } from "../../lib/errors";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { Button } from "../../ui/primitives/Button";
import { Field, Input } from "../../ui/primitives/Field";
import { describedBy } from "../../ui/primitives/fieldIds";
import { Icon } from "../../ui/primitives/Icon";
import { AuthLayout } from "./AuthLayout";
import { GoogleMark } from "./GoogleMark";
import { getAuthProviders, signInWithGoogle, signUpWithPassword } from "./authApi";
import { safeNextPath } from "./safeNext";
import { useAuthProviders } from "./useAuthProviders";
import { useSession } from "./useSession";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

type SignUpErrors = {
  displayName?: string;
  email?: string;
  password?: string;
  form?: string;
};

export function SignUpPage() {
  useDocumentTitle("Create an account · BayadPo");
  const { status } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const from = safeNextPath((location.state as { from?: string } | null)?.from);
  const providers = useAuthProviders();
  const showEmail = providers.data?.email ?? !import.meta.env.PROD;

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<SignUpErrors>({});
  const [pending, setPending] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  if (status === "loading") {
    return <AuthLoadingScreen label="Loading sign up" />;
  }

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  async function handleGoogleSignIn() {
    if (pending) return;
    setPending(true);
    setErrors({});

    try {
      const options = await getAuthProviders();
      if (!options.google) {
        setErrors({
          form: showEmail
            ? "Google sign-in isn't enabled in this environment yet. Use your email and password."
            : "Google sign-in isn't available right now. Try again in a moment."
        });
        setPending(false);
        return;
      }

      await signInWithGoogle(
        `${window.location.origin}/auth/callback?next=${encodeURIComponent(from)}`
      );
    } catch (error) {
      setErrors({ form: errorMessage(error) });
      setPending(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    const nextErrors: SignUpErrors = {};

    if (!trimmedName) nextErrors.displayName = "Enter the name your friends will see.";
    else if (trimmedName.length > 50) nextErrors.displayName = "Use 50 characters or fewer.";
    if (!trimmedEmail) nextErrors.email = "Enter your email address.";
    else if (!EMAIL_PATTERN.test(trimmedEmail)) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Choose a password.";
    else if (password.length < MIN_PASSWORD_LENGTH)
      nextErrors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.displayName) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    setPending(true);
    setErrors({});

    try {
      const result = await signUpWithPassword(trimmedEmail, password, trimmedName);
      if (result.needsConfirmation) {
        setConfirmationEmail(trimmedEmail);
        setPending(false);
        return;
      }
      navigate("/", { replace: true });
    } catch (error) {
      const message = errorMessage(error);
      const isEmailConflict = /already uses this email/i.test(message);
      setErrors(isEmailConflict ? { email: message } : { form: message });
      setPending(false);
      requestAnimationFrame(() => {
        if (isEmailConflict) emailRef.current?.focus();
        else errorRef.current?.focus();
      });
    }
  }

  if (confirmationEmail) {
    return (
      <AuthLayout
        formTitle="Check your email"
        formSupport="One quick step, then your tab is ready."
      >
        <div className="auth__success" role="status">
          <span className="auth__success-mark" aria-hidden="true">
            <Icon name="mail" size={20} />
          </span>
          <p>
            We sent a confirmation link to <strong>{confirmationEmail}</strong>. Open it, then sign
            in to BayadPo.
          </p>
          <Button asChild variant="secondary" full>
            <Link to="/login">Go to sign in</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      formTitle="Create your account"
      formSupport="Start with the people you share expenses with."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {errors.form ? (
          <div className="auth__error" role="alert" tabIndex={-1} ref={errorRef}>
            <Icon name="alert" size={17} />
            <span>{errors.form}</span>
          </div>
        ) : null}

        <button
          className="auth__oauth"
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={pending}
        >
          <GoogleMark />
          <span>{pending ? "Opening Google…" : "Continue with Google"}</span>
        </button>

        {showEmail ? (
          <>
            <div className="auth__divider">
              <span>or use email</span>
            </div>

            <Field label="Display name" htmlFor="signup-name" error={errors.displayName}>
              <Input
                ref={nameRef}
                id="signup-name"
                type="text"
                name="name"
                autoComplete="name"
                enterKeyHint="next"
                required
                placeholder="Ada"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                aria-invalid={Boolean(errors.displayName)}
                aria-describedby={describedBy("signup-name", {
                  error: Boolean(errors.displayName)
                })}
                disabled={pending}
              />
            </Field>

            <Field label="Email" htmlFor="signup-email" error={errors.email}>
              <Input
                ref={emailRef}
                id="signup-email"
                type="email"
                name="email"
                autoComplete="username"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="you@bayadpo.ph"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={describedBy("signup-email", { error: Boolean(errors.email) })}
                disabled={pending}
              />
            </Field>

            <Field
              label="Password"
              htmlFor="signup-password"
              hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`}
              error={errors.password}
            >
              <div className="input-wrap">
                <Input
                  ref={passwordRef}
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="new-password"
                  enterKeyHint="done"
                  required
                  placeholder="Create a password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={describedBy("signup-password", {
                    hint: true,
                    error: Boolean(errors.password)
                  })}
                  disabled={pending}
                />
                <button
                  className="input-wrap__action"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  <Icon name={showPassword ? "eye-off" : "eye"} size={18} />
                </button>
              </div>
            </Field>

            <Button type="submit" full isLoading={pending} loadingLabel="Creating account…">
              Create account
            </Button>
          </>
        ) : null}

        <p className="auth__switch">
          Already have an account?{" "}
          <Link to="/login" state={{ from }}>
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
