import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { loginWithPassword, registerWithPassword } from "../api/authApi";
import FormField from "../components/join/FormField";
import {
  ForgotPasswordForm,
  ResetPasswordForm,
} from "../components/join/PasswordRecovery";
import "../style/common.css";
import "../style/join.css";
import "../style/login.css";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;

// Only follow a "next" address that stays on this site.
const safeNext = (value: string | null) =>
  value && value.startsWith("/") && !value.startsWith("//") ? value : "/";

// api/index.ts turns server errors into plain strings.
const errorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
};

type Mode = "login" | "signup" | "forgot" | "reset";
const MODES: Mode[] = ["login", "signup", "forgot", "reset"];

export default function Login() {
  const { user, hasAccount, loading, refresh, logout } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const asked = params.get("mode") as Mode;
  const mode: Mode = MODES.includes(asked) ? asked : "login";
  const next = safeNext(params.get("next"));
  const isSignup = mode === "signup";
  const recovering = mode === "forgot" || mode === "reset";
  const resetToken = params.get("token") ?? "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);

  // A visitor who is not signed in still comes back as { role: "guest" }.
  const signedIn = !loading && !!user?.id;
  const signedInEmail = user?.emails?.[0]?.value;

  // A member who is already signed in has nothing to do here. Someone signed
  // in without a membership yet stays, so they can switch account.
  useEffect(() => {
    if (signedIn && hasAccount && !recovering)
      navigate(next, { replace: true });
  }, [signedIn, hasAccount, recovering, next, navigate]);

  const chooseMode = (value: Mode) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set("mode", value);
    nextParams.delete("token");
    setParams(nextParams, { replace: true });
    setErrors({});
    setAlert("");
    setConfirm("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const found: Record<string, string> = {};
    const cleanEmail = email.trim();

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      found.email = "Enter a valid email address.";
    }
    if (isSignup && password.length < PASSWORD_MIN) {
      found.password = `Use at least ${PASSWORD_MIN} characters.`;
    } else if (!password) {
      found.password = "Enter your password.";
    }
    if (isSignup && password && confirm !== password) {
      found.confirm = "The passwords do not match.";
    }

    setErrors(found);
    setAlert("");
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      const result = isSignup
        ? await registerWithPassword(cleanEmail, password)
        : await loginWithPassword(cleanEmail, password);
      await refresh();
      navigate(result.hasAccount ? next : "/signup", { replace: true });
    } catch (error) {
      setAlert(errorMessage(error));
      setBusy(false);
    }
  };

  const eyeLabel = showPassword ? "Hide password" : "Show password";

  return (
    <div className="join-page">
      <header className="join-banner">
        <Link className="join-home" to="/">
          <ArrowLeft aria-hidden="true" size={18} />
          Home
        </Link>
        <h1 className="join-title">
          {isSignup ? "Join Us" : recovering ? "Reset password" : "Log in"}
        </h1>
        <p className="join-subtitle">
          {isSignup
            ? "Create your account to join KAC!"
            : recovering
              ? "Choose a new password for your account."
              : "Welcome back to KAC!"}
        </p>
      </header>

      <div className="join-card login-card">
        {mode === "forgot" ? (
          <ForgotPasswordForm
            initialEmail={email}
            onBack={() => chooseMode("login")}
          />
        ) : mode === "reset" ? (
          resetToken ? (
            <ResetPasswordForm
              token={resetToken}
              onDone={() => chooseMode("login")}
              onAskAgain={() => chooseMode("forgot")}
            />
          ) : (
            <div className="login-signed-in">
              <p>This reset link is not complete. Ask for a new one.</p>
              <button
                type="button"
                className="login-switch"
                onClick={() => chooseMode("forgot")}
              >
                Get a new link
              </button>
            </div>
          )
        ) : signedIn && !hasAccount ? (
          <div className="login-signed-in">
            <p>
              You are signed in
              {signedInEmail ? (
                <>
                  {" "}
                  as <strong>{signedInEmail}</strong>
                </>
              ) : null}
              , but you have not joined KAC yet.
            </p>
            <Link className="join-submit" to="/signup">
              Continue to join
            </Link>
            <button
              type="button"
              className="login-switch"
              onClick={() => logout()}
            >
              Use a different account
            </button>
          </div>
        ) : (
          <>
            <div
              className="login-modes"
              role="group"
              aria-label="Log in or sign up"
            >
              <button
                type="button"
                className="login-mode"
                aria-pressed={!isSignup}
                onClick={() => chooseMode("login")}
              >
                Log in
              </button>
              <button
                type="button"
                className="login-mode"
                aria-pressed={isSignup}
                onClick={() => chooseMode("signup")}
              >
                Create account
              </button>
            </div>

            <a className="login-google" href="/api/auth/google">
              <svg
                aria-hidden="true"
                className="login-google-logo"
                viewBox="0 0 48 48"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              Continue with Google
            </a>

            <div className="login-divider" aria-hidden="true">
              or use your email
            </div>

            <form className="join-form" onSubmit={handleSubmit} noValidate>
              <FormField name="login-email" label="Email" error={errors.email}>
                <input
                  className="join-control"
                  id="join-login-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  inputMode="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="you@example.com"
                  aria-invalid={errors.email ? true : undefined}
                />
              </FormField>

              <FormField
                name="login-password"
                label="Password"
                hint={
                  isSignup ? `At least ${PASSWORD_MIN} characters.` : undefined
                }
                error={errors.password}
              >
                <div className="login-password">
                  <input
                    className="join-control"
                    id="join-login-password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={
                      isSignup ? "new-password" : "current-password"
                    }
                    placeholder={
                      isSignup ? "Choose a password" : "Your password"
                    }
                    aria-invalid={errors.password ? true : undefined}
                  />
                  <button
                    type="button"
                    className="login-eye"
                    aria-label={eyeLabel}
                    aria-pressed={showPassword}
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" size={20} />
                    ) : (
                      <Eye aria-hidden="true" size={20} />
                    )}
                  </button>
                </div>
              </FormField>

              {!isSignup && (
                <button
                  type="button"
                  className="login-forgot"
                  onClick={() => chooseMode("forgot")}
                >
                  Forgot password?
                </button>
              )}

              {isSignup && (
                <FormField
                  name="login-confirm"
                  label="Confirm password"
                  error={errors.confirm}
                >
                  <input
                    className="join-control"
                    id="join-login-confirm"
                    type={showPassword ? "text" : "password"}
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    autoComplete="new-password"
                    placeholder="Type it again"
                    aria-invalid={errors.confirm ? true : undefined}
                  />
                </FormField>
              )}

              {alert && (
                <p className="join-alert" role="alert">
                  {alert}
                </p>
              )}

              <button className="join-submit" type="submit" disabled={busy}>
                {busy ? "Please wait…" : isSignup ? "Create account" : "Log in"}
              </button>
            </form>

            {isSignup && (
              <p className="login-note">
                Already have an account?{" "}
                <Link
                  to="/login?mode=login"
                  onClick={(event) => {
                    event.preventDefault();
                    chooseMode("login");
                  }}
                >
                  Log in
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
