import { useState } from "react";
import type { FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  requestPasswordReset,
  resetPasswordWithToken,
} from "../../api/authApi";
import FormField from "./FormField";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;

// api/index.ts turns server errors into plain strings.
const errorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
};

// Step 1: ask for the email address the reset link is sent to.
export function ForgotPasswordForm({
  initialEmail,
  onBack,
}: Readonly<{ initialEmail: string; onBack: () => void }>) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState("");
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const clean = email.trim();
    if (!EMAIL_PATTERN.test(clean)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    setAlert("");
    setBusy(true);
    try {
      await requestPasswordReset(clean);
      setSentTo(clean);
    } catch (failure) {
      setAlert(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <div className="login-signed-in">
        <p>
          If <strong>{sentTo}</strong> has a KAC password account, we have
          emailed it a link to choose a new password. It works for 1 hour.
        </p>
        <p className="login-note">
          Check your spam folder too. If you joined with Google, use Continue
          with Google to log in instead.
        </p>
        <button type="button" className="login-switch" onClick={onBack}>
          Back to log in
        </button>
      </div>
    );
  }

  return (
    <form className="join-form" onSubmit={handleSubmit} noValidate>
      <FormField name="forgot-email" label="Email" error={error}>
        <input
          className="join-control"
          id="join-forgot-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@example.com"
          aria-invalid={error ? true : undefined}
        />
      </FormField>

      {alert && (
        <p className="join-alert" role="alert">
          {alert}
        </p>
      )}

      <button className="join-submit" type="submit" disabled={busy}>
        {busy ? "Please wait…" : "Send reset link"}
      </button>
      <button type="button" className="login-switch" onClick={onBack}>
        Back to log in
      </button>
    </form>
  );
}

// Step 2: the page the emailed link opens.
export function ResetPasswordForm({
  token,
  onDone,
  onAskAgain,
}: Readonly<{
  token: string;
  onDone: () => void;
  onAskAgain: () => void;
}>) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alert, setAlert] = useState("");
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;

    const found: Record<string, string> = {};
    if (password.length < PASSWORD_MIN) {
      found.password = `Use at least ${PASSWORD_MIN} characters.`;
    }
    if (password && confirm !== password) {
      found.confirm = "The passwords do not match.";
    }
    setErrors(found);
    setAlert("");
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      await resetPasswordWithToken(token, password);
      setChanged(true);
    } catch (failure) {
      setAlert(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  };

  if (changed) {
    return (
      <div className="login-signed-in">
        <p>Your password has been changed. Log in with your new password.</p>
        <button type="button" className="join-submit" onClick={onDone}>
          Log in
        </button>
      </div>
    );
  }

  const eyeLabel = showPassword ? "Hide password" : "Show password";

  return (
    <form className="join-form" onSubmit={handleSubmit} noValidate>
      <FormField
        name="reset-password"
        label="New password"
        hint={`At least ${PASSWORD_MIN} characters.`}
        error={errors.password}
      >
        <div className="login-password">
          <input
            className="join-control"
            id="join-reset-password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Choose a password"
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

      <FormField
        name="reset-confirm"
        label="Confirm password"
        error={errors.confirm}
      >
        <input
          className="join-control"
          id="join-reset-confirm"
          type={showPassword ? "text" : "password"}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="new-password"
          placeholder="Type it again"
          aria-invalid={errors.confirm ? true : undefined}
        />
      </FormField>

      {alert && (
        <p className="join-alert" role="alert">
          {alert}{" "}
          <button type="button" className="login-inline" onClick={onAskAgain}>
            Get a new link
          </button>
        </p>
      )}

      <button className="join-submit" type="submit" disabled={busy}>
        {busy ? "Please wait…" : "Change password"}
      </button>
    </form>
  );
}
