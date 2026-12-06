import { useEffect, useRef, useState, type FormEvent } from "react";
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
import { getAuthProviders, signInWithGoogle, signInWithPassword } from "./authApi";
import { safeNextPath } from "./safeNext";
import { useAuthProviders } from "./useAuthProviders";
import { useSession } from "./useSession";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type SignInErrors = {
  email?: string;
  password?: string;
  form?: string;
};

type LocationState = {
  from?: string;
};

export function SignInPage() {
  useDocumentTitle("Sign in · BayadPo");
  const { status } = useSession();
  const location = useLocation();
  const navigate = useNavigate();
  const from = safeNextPath((location.state as LocationState | null)?.from);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<SignInErrors>({});
  const [pending, setPending] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const providers = useAuthProviders();
  const showEmail = providers.data?.email ?? !import.meta.env.PROD;

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (new URLSearchParams(location.search).get("demo") !== "ada") return;

    let active = true;
    setPending(true);
    void signInWithPassword("ada@bayadpo.test", "BayadPo123!")
      .then(() => {
        if (active) navigate(from, { replace: true });
      })
      .catch((error) => {
        if (!active) return;
        setErrors({ form: errorMessage(error) });
        setPending(false);
      });

    return () => {
      active = false;
    };
  }, [location.search, navigate, from]);

  if (status === "loading") {
    return <AuthLoadingScreen label="Loading sign in" />;
  }

  if (status === "authenticated") {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const nextErrors: SignInErrors = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    else if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      if (nextErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
      return;
    }

    setPending(true);
    setErrors({});

    try {
      await signInWithPassword(email.trim(), password);
      navigate(from, { replace: true });
    } catch (error) {
      setErrors({ form: errorMessage(error) });
      setPending(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  async function handleDemoSignIn() {
    if (pending) return;
    setEmail("ada@bayadpo.test");
    setPassword("BayadPo123!");
    setPending(true);
    setErrors({});

    try {
      await signInWithPassword("ada@bayadpo.test", "BayadPo123!");
      navigate(from, { replace: true });
    } catch (error) {
      setErrors({ form: errorMessage(error) });
      setPending(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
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

  return (
    <AuthLayout formTitle="Sign in" formSupport="Pick up where your group left off.">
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

            <Field label="Email" htmlFor="signin-email" error={errors.email}>
              <Input
                ref={emailRef}
                id="signin-email"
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
                aria-describedby={describedBy("signin-email", { error: Boolean(errors.email) })}
                disabled={pending}
              />
            </Field>

            <Field label="Password" htmlFor="signin-password" error={errors.password}>
              <div className="input-wrap">
                <Input
                  ref={passwordRef}
                  id="signin-password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="Your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={describedBy("signin-password", {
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

            <Button type="submit" full isLoading={pending} loadingLabel="Signing in…">
              Sign in
            </Button>

            <p className="auth__switch">
              New to BayadPo?{" "}
              <Link to="/signup" state={{ from }}>
                Create an account
              </Link>
            </p>

            {import.meta.env.DEV ? (
              <div className="auth__demo">
                <span>
                  Local demo
                  <span className="auth__demo-detail">ada@bayadpo.test · BayadPo123!</span>
                </span>
                <button
                  type="button"
                  className="auth__demo-action"
                  onClick={handleDemoSignIn}
                  disabled={pending}
                >
                  Sign in as Ada
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </form>
    </AuthLayout>
  );
}
