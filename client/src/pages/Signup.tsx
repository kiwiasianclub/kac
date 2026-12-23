import { useEffect, useLayoutEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loadStripe } from "@stripe/stripe-js";
import type {
  Stripe,
  StripeElementChangeEvent,
  StripeElements,
} from "@stripe/stripe-js";
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "../auth/useAuth";
import api from "../api/index";
import { getCurrentDigitalCardLink } from "../api/digitalCardApi";
import { getMembershipPrice } from "../api/membershipPriceApi";
import { createCashSignup, getCashSignupStatus } from "../api/cashSignupApi";
import {
  IN_PERSON,
  NO_EXEC,
  ONLINE,
  SIGN_UP_CHOICES,
} from "../constants/signup";
import {
  filterMemberFieldInput,
  normalizeMemberProfile,
} from "../util/memberValidation";
import { formatMembershipPrice } from "../util/membership";
import FormDropdown, {
  type DropdownOption,
} from "../components/join/FormDropdown";
import FormField from "../components/join/FormField";
import {
  FACULTY_OPTIONS,
  GENDER_OPTIONS,
  UNIVERSITY_OPTIONS,
  YEAR_OPTIONS,
} from "../components/join/options";
import WalletButton from "../components/join/WalletButton";
import { PageShell } from "../components/join/PageShell";
import "../style/common.css";
import "../style/join.css";

const stripePromise = loadStripe(
  import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? ""
);

const UOA = "The University of Auckland";

const emptyForm = {
  firstName: "",
  lastName: "",
  mobileNumber: "",
  gender: "",
  university: "",
  studentId: "",
  upi: "",
  faculty: "",
  yearOfStudy: "",
  signUpMethod: "",
  signedUpBy: "",
  cardNumber: "",
};

type Field = keyof typeof emptyForm | "card";
type Errors = Partial<Record<Field, string>>;

// Order on screen, so the page can jump to the first problem.
const FIELD_ORDER: Field[] = [
  "firstName",
  "lastName",
  "mobileNumber",
  "gender",
  "university",
  "studentId",
  "upi",
  "faculty",
  "yearOfStudy",
  "signUpMethod",
  "signedUpBy",
  "cardNumber",
  "card",
];

type Exec = { displayName: string; execRole?: string };

const stripeElementOptions = {
  style: {
    base: {
      fontSize: "16px",
      fontFamily: "'Alan Sans', sans-serif",
      color: "#0b2d4a",
      "::placeholder": { color: "#8a9bab" },
    },
    invalid: { color: "#c53030" },
  },
};

// Remembers a payment that went through while the account was not created,
// so pressing the button again never charges the card a second time.
const paidKey = (userId: string) => `kac-paid-signup:${userId}`;

const readPaid = (userId: string) => {
  try {
    return localStorage.getItem(paidKey(userId));
  } catch {
    return null;
  }
};

const writePaid = (userId: string, paymentIntentId: string | null) => {
  try {
    if (paymentIntentId) {
      localStorage.setItem(paidKey(userId), paymentIntentId);
    } else {
      localStorage.removeItem(paidKey(userId));
    }
  } catch {
    // Private browsing can block storage; the in-memory copy still works.
  }
};

// api/index.ts turns server errors into plain strings.
const errorMessage = (error: unknown) => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
};

// A saved payment the server will never accept, so stop reusing it.
const DEAD_PAYMENT =
  /already been used|already exists for this Google|does not belong/;

const SignUpForm = () => {
  const { user, hasAccount, loading, refresh } = useAuth();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();

  const email = user?.emails?.[0]?.value ?? "";
  const userId = user?.id ?? "";

  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Errors>({});
  // "I forgot my ..." ticked: the box is skipped and they are asked again later.
  const [forgot, setForgot] = useState({ studentId: false, upi: false });
  // A student can be in more than one faculty.
  const [faculties, setFaculties] = useState<string[]>([]);
  // Paying in cash: the QR code an admin scans to confirm the payment.
  const [cash, setCash] = useState<{
    token: string;
    amountCents: number;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [newPayment, setNewPayment] = useState<string | null>(null);
  const [execs, setExecs] = useState<Exec[]>([]);
  const [priceCents, setPriceCents] = useState<number | null>(null);
  const [digitalCardLink, setDigitalCardLink] = useState<string | null>(null);
  const [isCardLinkReady, setIsCardLinkReady] = useState(false);
  const [cardComplete, setCardComplete] = useState({
    number: false,
    expiry: false,
    cvc: false,
  });
  const paidIntentId = newPayment ?? (userId ? readPaid(userId) : null);
  // Execs and past execs on the admin's free list join without paying.
  const skipPayment = !!user?.freeMembership && !paidIntentId;

  useEffect(() => {
    if (!loading && hasAccount && !done) navigate("/");
  }, [loading, hasAccount, done, navigate]);

  useEffect(() => {
    let active = true;

    getMembershipPrice()
      .then((price) => {
        if (active) setPriceCents(price.amountCents);
      })
      .catch(() => {
        // The server still decides the amount charged.
      });

    // Read live, so new execs show up here as soon as they are added.
    api
      .get<Exec[]>("/executives")
      .then(({ data }) => {
        if (active && Array.isArray(data)) setExecs(data);
      })
      .catch((error) => console.error("Could not load executives:", error));

    return () => {
      active = false;
    };
  }, []);

  // While the QR code is up, notice as soon as an admin has confirmed it.
  useEffect(() => {
    if (!cash || done) return;
    let active = true;

    const check = async () => {
      try {
        const { status } = await getCashSignupStatus();
        if (active && status === "confirmed") {
          setDone(true);
          void refresh();
        }
      } catch {
        // Try again on the next tick.
      }
    };

    const timer = setInterval(check, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [cash, done, refresh]);

  useEffect(() => {
    if (!done) return;
    let active = true;

    getCurrentDigitalCardLink()
      .then((link) => {
        if (active) setDigitalCardLink(link);
      })
      .catch(() => {
        if (active) setDigitalCardLink(null);
      })
      .finally(() => {
        if (active) setIsCardLinkReady(true);
      });

    return () => {
      active = false;
    };
  }, [done]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [done]);

  const isUoa = form.university === UOA;
  const isStudent = form.university !== "None";

  const setField = (field: keyof typeof emptyForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setSubmitError(null);
  };

  const setForgotten = (field: "studentId" | "upi", checked: boolean) => {
    setForgot((current) => ({ ...current, [field]: checked }));
    if (checked) setField(field, "");
  };

  const handleInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    const field = event.target.name as keyof typeof emptyForm;
    setField(field, filterMemberFieldInput(field, event.target.value));
  };

  const handleCard = (
    part: keyof typeof cardComplete,
    event: StripeElementChangeEvent
  ) => {
    setCardComplete((current) => ({ ...current, [part]: event.complete }));
    setErrors((current) => ({ ...current, card: event.error?.message }));
  };

  const findErrors = (): Errors => {
    const found: Errors = {};
    const name = /^[\p{L}\p{M} '’-]+$/u;

    if (!name.test(form.firstName.trim())) {
      found.firstName = "Enter your first name.";
    }
    if (!name.test(form.lastName.trim())) {
      found.lastName = "Enter your last name.";
    }
    if (form.mobileNumber.trim().length < 7) {
      found.mobileNumber = "Enter your phone number.";
    }
    if (!form.gender) found.gender = "Select your gender.";
    if (!form.university) found.university = "Select your university.";
    if (isUoa) {
      if (!forgot.studentId && !/^[0-9]{7,9}$/.test(form.studentId)) {
        found.studentId = "Your student ID is 7 to 9 digits.";
      }
      if (!forgot.upi && !/^[a-z]{3,4}[0-9]{3}$/i.test(form.upi)) {
        found.upi = "A UPI looks like abcd123.";
      }
    }
    if (isStudent) {
      if (faculties.length === 0) found.faculty = "Select your faculty.";
      if (!form.yearOfStudy) found.yearOfStudy = "Select your year of study.";
    }
    if (!form.signUpMethod) found.signUpMethod = "Select one.";
    if (!form.signedUpBy) found.signedUpBy = "Select one.";
    if (
      form.signUpMethod === IN_PERSON &&
      !/^\d{1,20}$/.test(form.cardNumber)
    ) {
      found.cardNumber = "Enter the number on your physical KAC card.";
    }

    const { number, expiry, cvc } = cardComplete;
    if (!skipPayment && !paidIntentId && !(number && expiry && cvc)) {
      found.card = "Finish entering your card details.";
    }

    return found;
  };

  const showProblems = (found: Errors) => {
    setErrors(found);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (!first) return false;

    document
      .querySelector(`[data-field="${first}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  };

  const rememberPayment = (paymentIntentId: string | null) => {
    setNewPayment(paymentIntentId);
    writePaid(userId, paymentIntentId);
  };

  const details = () => {
    const profile = normalizeMemberProfile({
      ...form,
      email,
      faculties: isStudent ? faculties : [],
      studentId: isUoa && !forgot.studentId ? form.studentId : "",
      upi: isUoa && !forgot.upi ? form.upi : "",
      yearOfStudy: isStudent ? form.yearOfStudy : "",
    });

    return {
      email,
      faculties: profile.faculties,
      firstName: profile.firstName,
      lastName: profile.lastName,
      mobileNumber: profile.mobileNumber,
      gender: profile.gender,
      university: profile.university,
      studentId: profile.studentId,
      upi: profile.upi,
      forgotStudentId: isUoa && forgot.studentId,
      forgotUpi: isUoa && forgot.upi,
      ...(isStudent ? { yearOfStudy: Number(profile.yearOfStudy) } : {}),
      signUpMethod: form.signUpMethod,
      signedUpBy: form.signedUpBy,
      ...(form.signUpMethod === IN_PERSON
        ? { cardNumber: form.cardNumber }
        : {}),
    };
  };

  const payForMembership = async () => {
    const card = elements?.getElement(CardNumberElement);
    if (!stripe || !card) {
      throw new Error("The payment form is still loading. Try again.");
    }

    const { data } = await api.post("/payments/create-payment-intent", {
      type: "membership",
    });
    const { error, paymentIntent } = await stripe.confirmCardPayment(
      data.clientSecret,
      {
        payment_method: {
          card,
          billing_details: {
            name: `${form.firstName} ${form.lastName}`.trim(),
            email,
          },
        },
      }
    );

    if (error) {
      throw new Error(error.message ?? "Payment failed. Please try again.");
    }
    if (paymentIntent?.status !== "succeeded") {
      throw new Error("Payment has not been completed yet.");
    }

    return paymentIntent.id;
  };

  // "Paying via cash": needs every detail filled in, but not the card.
  const startCash = async () => {
    if (submitting) return;
    setSubmitError(null);
    const found = findErrors();
    delete found.card;
    if (showProblems(found)) return;

    setSubmitting(true);
    try {
      setCash(await createCashSignup(details()));
    } catch (error) {
      setSubmitError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  // Apple Pay / Google Pay: the wallet button sits above the card boxes.
  const openWallet = () => {
    if (submitting) return false;
    setSubmitError(null);
    const found = findErrors();
    delete found.card;
    return !showProblems(found);
  };

  const payWithWallet = async (
    walletStripe: Stripe,
    walletElements: StripeElements
  ) => {
    setSubmitting(true);
    setSubmitError(null);
    let charged = false;

    try {
      const { error: sheetError } = await walletElements.submit();
      if (sheetError) {
        throw new Error(sheetError.message ?? "Payment failed. Try again.");
      }

      // Catch anything the server would reject BEFORE taking money.
      await api.post("/users/signup/check", details());
      const { data } = await api.post("/payments/create-payment-intent", {
        type: "membership",
      });
      const { error, paymentIntent } = await walletStripe.confirmPayment({
        elements: walletElements,
        clientSecret: data.clientSecret,
        confirmParams: { return_url: window.location.href },
        redirect: "if_required",
      });

      if (error) {
        throw new Error(error.message ?? "Payment failed. Please try again.");
      }
      if (paymentIntent?.status !== "succeeded") {
        throw new Error("Payment has not been completed yet.");
      }

      charged = true;
      rememberPayment(paymentIntent.id);
      await api.post("/users/signup", {
        ...details(),
        paymentIntentId: paymentIntent.id,
      });

      rememberPayment(null);
      setDone(true);
      void refresh();
    } catch (error) {
      const message = errorMessage(error);
      if (DEAD_PAYMENT.test(message)) rememberPayment(null);
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }

    return charged;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    if (showProblems(findErrors())) return;

    setSubmitting(true);
    try {
      let paymentIntentId = paidIntentId;

      if (skipPayment) {
        await api.post("/users/signup/check", details());
      } else if (!paymentIntentId) {
        // Catch anything the server would reject BEFORE taking money.
        await api.post("/users/signup/check", details());
        paymentIntentId = await payForMembership();
        rememberPayment(paymentIntentId);
      }

      await api.post("/users/signup", {
        ...details(),
        ...(paymentIntentId ? { paymentIntentId } : {}),
      });

      rememberPayment(null);
      setDone(true);
      void refresh();
    } catch (error) {
      const message = errorMessage(error);
      if (DEAD_PAYMENT.test(message)) rememberPayment(null);
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <PageShell
        title="Welcome to KAC!"
        subtitle="Thanks for joining. Your membership is all set."
      >
        <div className="join-success">
          <p>Here is the link for your digital KAC card:</p>
          <p className="join-success-link">
            {!isCardLinkReady ? (
              "Loading your digital card link…"
            ) : digitalCardLink ? (
              <a
                href={digitalCardLink}
                rel="noopener noreferrer"
                target="_blank"
              >
                {digitalCardLink}
              </a>
            ) : (
              "Your digital card link will be available on your profile."
            )}
          </p>
          <Link className="join-submit" to="/">
            Back Home
          </Link>
        </div>
      </PageShell>
    );
  }

  const shellProps = {
    title: "Join Us",
    subtitle:
      "Join KAC this year to meet your people, enjoy members-only events, and unlock perks from our sponsors!",
  };

  if (loading) {
    return (
      <PageShell {...shellProps}>
        <p className="join-note">Loading…</p>
      </PageShell>
    );
  }

  if (!user || !email) {
    return (
      <PageShell {...shellProps}>
        <div className="join-success">
          <p>Log in or create an account first, then fill in your details.</p>
          <Link className="join-submit" to="/login?next=/signup">
            Log in or create account
          </Link>
        </div>
      </PageShell>
    );
  }

  if (cash) {
    return (
      <PageShell
        title="Pay with Cash"
        subtitle="Show this QR code to a KAC exec to finish joining."
      >
        <div className="join-cash">
          <div className="join-cash-qr">
            <QRCodeSVG
              value={`${window.location.origin}/cash/${cash.token}`}
              size={240}
              level="M"
              marginSize={2}
              title="KAC cash sign-up QR code"
            />
          </div>
          <p className="join-cash-amount">
            Pay {formatMembershipPrice(cash.amountCents)} in cash
          </p>
          <p>
            An exec will scan this code and confirm your payment. This page
            updates by itself once they have.
          </p>
          <p className="join-cash-wait">Waiting for an exec to confirm…</p>
          <button
            type="button"
            className="join-cash-link"
            onClick={() => setCash(null)}
          >
            Back to my details
          </button>
        </div>
      </PageShell>
    );
  }

  const textInput = (
    name: keyof typeof emptyForm,
    props: React.InputHTMLAttributes<HTMLInputElement>
  ) => (
    <input
      className="join-control"
      id={`join-${name}`}
      name={name}
      value={form[name]}
      onChange={handleInput}
      aria-invalid={errors[name] ? true : undefined}
      {...props}
    />
  );

  const dropdown = (
    name: keyof typeof emptyForm,
    placeholder: string,
    options: DropdownOption[]
  ) => (
    <FormDropdown
      id={`join-${name}`}
      labelledBy={`join-${name}-label`}
      value={form[name]}
      options={options}
      placeholder={placeholder}
      invalid={!!errors[name]}
      onChange={(value) => setField(name, value)}
    />
  );

  const execOptions: DropdownOption[] = [
    { value: NO_EXEC, label: NO_EXEC },
    ...[...execs]
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .filter(
        (exec, index, all) => all[index - 1]?.displayName !== exec.displayName
      )
      .map((exec) => ({
        value: exec.displayName,
        label: exec.displayName,
        hint: exec.execRole,
      })),
  ];

  return (
    <PageShell {...shellProps}>
      <form className="join-form" onSubmit={handleSubmit} noValidate>
        <section>
          <h2 className="join-heading">Personal Information</h2>
          <div className="join-grid">
            <FormField
              name="firstName"
              label="First Name"
              error={errors.firstName}
            >
              {textInput("firstName", {
                placeholder: "Enter your first name",
                autoComplete: "given-name",
              })}
            </FormField>
            <FormField
              name="lastName"
              label="Last Name"
              error={errors.lastName}
            >
              {textInput("lastName", {
                placeholder: "Enter your last name",
                autoComplete: "family-name",
              })}
            </FormField>
            <FormField
              name="mobileNumber"
              label="Phone Number"
              error={errors.mobileNumber}
            >
              {textInput("mobileNumber", {
                placeholder: "Enter your phone number",
                type: "tel",
                inputMode: "numeric",
                autoComplete: "tel",
              })}
            </FormField>
            <FormField name="email" label="Email" required={false}>
              <input
                className="join-control"
                id="join-email"
                type="email"
                value={email}
                readOnly
              />
            </FormField>
            <FormField name="gender" label="Gender" error={errors.gender}>
              {dropdown("gender", "Select your gender", GENDER_OPTIONS)}
            </FormField>
          </div>
        </section>

        <section>
          <h2 className="join-heading">University Information</h2>
          <div className="join-grid">
            <FormField
              name="university"
              label="University"
              error={errors.university}
              full
            >
              {dropdown(
                "university",
                "Select your university",
                UNIVERSITY_OPTIONS
              )}
            </FormField>
            {isUoa && (
              <>
                <FormField
                  name="studentId"
                  label="Student ID Number"
                  hint="For example, 123456789."
                  error={errors.studentId}
                >
                  {textInput("studentId", {
                    placeholder: "Enter your student ID",
                    inputMode: "numeric",
                    disabled: forgot.studentId,
                  })}
                  <label className="join-check">
                    <input
                      type="checkbox"
                      checked={forgot.studentId}
                      onChange={(event) =>
                        setForgotten("studentId", event.target.checked)
                      }
                    />
                    I forgot my student ID
                  </label>
                </FormField>
                <FormField
                  name="upi"
                  label="UPI"
                  hint="For example, abcd123."
                  error={errors.upi}
                >
                  {textInput("upi", {
                    placeholder: "Enter your UPI",
                    autoCapitalize: "none",
                    autoCorrect: "off",
                    disabled: forgot.upi,
                  })}
                  <label className="join-check">
                    <input
                      type="checkbox"
                      checked={forgot.upi}
                      onChange={(event) =>
                        setForgotten("upi", event.target.checked)
                      }
                    />
                    I forgot my UPI
                  </label>
                </FormField>
              </>
            )}
            {isStudent && (
              <>
                <FormField
                  name="faculty"
                  label="Faculty"
                  error={errors.faculty}
                >
                  <FormDropdown
                    id="join-faculty"
                    labelledBy="join-faculty-label"
                    values={faculties}
                    options={FACULTY_OPTIONS}
                    placeholder="Select all that apply"
                    invalid={!!errors.faculty}
                    onChangeValues={(next) => {
                      setFaculties(next);
                      setErrors((current) => ({
                        ...current,
                        faculty: undefined,
                      }));
                      setSubmitError(null);
                    }}
                  />
                </FormField>
                <FormField
                  name="yearOfStudy"
                  label="Year of Study"
                  error={errors.yearOfStudy}
                >
                  {dropdown("yearOfStudy", "Select your year", YEAR_OPTIONS)}
                </FormField>
              </>
            )}
          </div>
        </section>

        <section>
          <h2 className="join-heading">Membership</h2>
          <div className="join-grid">
            <FormField
              name="signUpMethod"
              label="How did you sign up?"
              error={errors.signUpMethod}
            >
              {dropdown(
                "signUpMethod",
                "Select what fits best",
                SIGN_UP_CHOICES
              )}
            </FormField>
            <FormField
              name="signedUpBy"
              label="Signed up by exec"
              error={errors.signedUpBy}
            >
              {dropdown("signedUpBy", "Select an exec", execOptions)}
            </FormField>
            {form.signUpMethod === IN_PERSON && (
              <FormField
                name="cardNumber"
                label="Enter your physical KAC card number"
                error={errors.cardNumber}
                full
              >
                {textInput("cardNumber", {
                  placeholder: "Card number",
                  inputMode: "numeric",
                  pattern: "[0-9]*",
                  autoComplete: "off",
                })}
              </FormField>
            )}
            {form.signUpMethod === ONLINE && (
              <div className="join-notice is-full" data-field="cardNotice">
                <h3>Pick Up Your KAC Card!</h3>
                <p>
                  If you haven't received a physical KAC membership card make
                  sure to keep an eye on our Instagram when we announce when our
                  next card collection day is. Typically happens every
                  fortnight.
                </p>
                <p>
                  💛👉{" "}
                  <a
                    href="https://www.instagram.com/kiwiasianclub/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Our Instagram Page Here!
                  </a>{" "}
                  👈💛
                </p>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="join-heading">
            {skipPayment ? "Membership" : "Payment Details"}
          </h2>
          {skipPayment ? (
            <p className="join-paid">
              Your membership is free, so there is nothing to pay. Fill in your
              details and press the button.
            </p>
          ) : null}
          {paidIntentId ? (
            <p className="join-paid">
              Your payment has gone through. Fix anything below and press the
              button again. You will not be charged twice.
            </p>
          ) : null}
          {!skipPayment && !paidIntentId && priceCents !== null ? (
            <WalletButton
              amountCents={priceCents}
              onOpen={openWallet}
              onPay={payWithWallet}
              stripePromise={stripePromise}
            />
          ) : null}
          <div
            className={`join-card-box${errors.card ? " has-error" : ""}`}
            data-field="card"
            hidden={!!paidIntentId || skipPayment}
          >
            <div className="join-field is-full">
              <span className="join-label">Card Number</span>
              <div className="join-control join-stripe">
                <CardNumberElement
                  options={{ ...stripeElementOptions, showIcon: true }}
                  onChange={(event) => handleCard("number", event)}
                />
              </div>
            </div>
            <div className="join-field">
              <span className="join-label">Expiry Date</span>
              <div className="join-control join-stripe">
                <CardExpiryElement
                  options={stripeElementOptions}
                  onChange={(event) => handleCard("expiry", event)}
                />
              </div>
            </div>
            <div className="join-field">
              <span className="join-label">CVC</span>
              <div className="join-control join-stripe">
                <CardCvcElement
                  options={stripeElementOptions}
                  onChange={(event) => handleCard("cvc", event)}
                />
              </div>
            </div>
          </div>
          {errors.card && !paidIntentId && (
            <p className="join-error" role="alert">
              {errors.card}
            </p>
          )}
          {!skipPayment && !paidIntentId && (
            <p className="join-cash-line">
              Paying via Cash?{" "}
              <a
                href="#cash"
                className="join-cash-link"
                onClick={(event) => {
                  event.preventDefault();
                  void startCash();
                }}
              >
                Click here
              </a>
            </p>
          )}
        </section>

        {submitError && (
          <p className="join-alert" role="alert">
            {submitError}
          </p>
        )}

        <button
          className="join-submit"
          type="submit"
          disabled={submitting || (!skipPayment && !stripe)}
        >
          {submitting
            ? "Processing…"
            : paidIntentId || skipPayment || priceCents === null
              ? "Complete Registration"
              : `Complete Registration - ${formatMembershipPrice(priceCents)}`}
        </button>
      </form>
    </PageShell>
  );
};

const SignUp = () => (
  <Elements
    stripe={stripePromise}
    options={{
      fonts: [
        {
          cssSrc: "https://fonts.bunny.net/css?family=alan-sans:300,400",
        },
      ],
    }}
  >
    <SignUpForm />
  </Elements>
);

export default SignUp;
