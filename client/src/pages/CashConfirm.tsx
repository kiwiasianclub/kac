import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  confirmCashSignup,
  previewCashSignup,
  type CashSignupPreview,
} from "../api/cashSignupApi";
import { useAuth } from "../auth/useAuth";
import { formatMembershipPrice } from "../util/membership";
import "../style/common.css";
import "../style/renew.css";

// Where an exec lands after scanning a member's cash QR code.
const CashConfirm = () => {
  const { token = "" } = useParams<{ token: string }>();
  const { role, loading } = useAuth();
  const [preview, setPreview] = useState<CashSignupPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    if (loading || role !== "admin") return;
    let active = true;

    previewCashSignup(token)
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch((reason) => {
        if (active) {
          setError(
            typeof reason === "string"
              ? reason
              : "Could not load this cash sign-up."
          );
        }
      });

    return () => {
      active = false;
    };
  }, [loading, role, token]);

  const confirm = async () => {
    setConfirming(true);
    setError(null);
    try {
      await confirmCashSignup(token);
      setConfirmed(true);
    } catch (reason) {
      setError(
        typeof reason === "string"
          ? reason
          : "Could not confirm. Please try again."
      );
    } finally {
      setConfirming(false);
    }
  };

  let content;
  if (loading) {
    content = <p className="renew-intro font-alan-sans">Loading…</p>;
  } else if (role === "guest") {
    content = (
      <>
        <p className="renew-intro font-alan-sans">
          Log in with your admin account to confirm this payment.
        </p>
        <Link
          className="button"
          to={`/login?next=${encodeURIComponent(`/cash/${token}`)}`}
        >
          Log in
        </Link>
      </>
    );
  } else if (role !== "admin") {
    content = (
      <p className="renew-intro font-alan-sans">
        Only KAC admins can confirm cash payments.
      </p>
    );
  } else if (confirmed || preview?.status === "confirmed") {
    content = (
      <p className="renew-intro font-alan-sans" role="status">
        {preview ? `${preview.name}'s` : "This"}{" "}
        {preview?.kind === "renewal" ? "renewal" : "membership"} is confirmed. ✓
      </p>
    );
  } else if (preview) {
    content = (
      <>
        <dl className="renew-intro font-alan-sans">
          <dt className="font-bold">Name</dt>
          <dd className="mb-3">{preview.name}</dd>
          <dt className="font-bold">Email</dt>
          <dd className="mb-3">{preview.email}</dd>
          {preview.university ? (
            <>
              <dt className="font-bold">University</dt>
              <dd className="mb-3">
                {preview.university}
                {preview.faculties.length > 0
                  ? ` · ${preview.faculties.join(", ")}`
                  : ""}
              </dd>
            </>
          ) : null}
          <dt className="font-bold">Cash to collect</dt>
          <dd>{formatMembershipPrice(preview.amountCents)}</dd>
        </dl>
        <button
          className="button"
          type="button"
          onClick={confirm}
          disabled={confirming}
        >
          {confirming ? "Confirming…" : "Cash received - confirm"}
        </button>
      </>
    );
  } else if (!error) {
    content = <p className="renew-intro font-alan-sans">Loading…</p>;
  }

  return (
    <div className="narrow-content renew-page">
      <h1 className="renew-title">
        {preview?.kind === "renewal" ? "Cash renewal" : "Cash sign-up"}
      </h1>
      {content}
      {error ? (
        <p className="font-alan-sans text-red-600 font-bold" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
};

export default CashConfirm;
