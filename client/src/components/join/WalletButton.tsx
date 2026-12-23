import { useState } from "react";
import "./wallet.css";
import {
  Elements,
  ExpressCheckoutElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import type {
  Stripe,
  StripeElements,
  StripeExpressCheckoutElementReadyEvent,
} from "@stripe/stripe-js";

type WalletButtonProps = {
  stripePromise: Promise<Stripe | null>;
  amountCents: number;
  // Pressed: return false to keep the wallet closed (for example while some
  // details are still missing).
  onOpen: () => boolean;
  // The person approved in their wallet. Takes the payment and finishes the
  // sign-up. Never throws: it shows its own errors and says whether the card
  // was actually charged.
  onPay: (stripe: Stripe, elements: StripeElements) => Promise<boolean>;
};

// Only these can be paid with the card payment the server creates.
const WALLETS = ["apple_pay", "google_pay"];

function Wallet({
  onOpen,
  onPay,
}: Pick<WalletButtonProps, "onOpen" | "onPay">) {
  const stripe = useStripe();
  const elements = useElements();
  const [available, setAvailable] = useState(false);

  const handleReady = (event: StripeExpressCheckoutElementReadyEvent) => {
    const methods = event.availablePaymentMethods;
    setAvailable(!!methods && (!!methods.applePay || !!methods.googlePay));
  };

  // Stripe's own default options. Custom button options and a fixed list of
  // payment types stopped the button from ever loading on real phones.
  return (
    <div className={available ? "join-wallet has-wallet" : "join-wallet"}>
      <ExpressCheckoutElement
        onReady={handleReady}
        onClick={(event) => {
          if (onOpen()) event.resolve();
        }}
        onConfirm={async (event) => {
          if (
            !stripe ||
            !elements ||
            !WALLETS.includes(event.expressPaymentType)
          ) {
            event.paymentFailed({ reason: "fail" });
            return;
          }
          const charged = await onPay(stripe, elements);
          if (!charged) event.paymentFailed({ reason: "fail" });
        }}
      />
    </div>
  );
}

export default function WalletButton({
  amountCents,
  onOpen,
  onPay,
  stripePromise,
}: WalletButtonProps) {
  return (
    <Elements
      options={{ amount: amountCents, currency: "nzd", mode: "payment" }}
      stripe={stripePromise}
    >
      <Wallet onOpen={onOpen} onPay={onPay} />
    </Elements>
  );
}
