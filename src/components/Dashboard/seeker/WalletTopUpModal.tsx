import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, CreditCard, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import { getApiUrl } from "../../../lib/api-config";
import { topUpWallet } from "../../../lib/db-service";
import { formatUsdFromCents } from "../../../config/pricing";
import pricingTokens from "../../../pricing_tokens.json";

export type TopUpPackId = "starter" | "blueprint" | "standard" | "power";

const PACK_META: Record<TopUpPackId, { label: string; amountCents: number; tokens: number }> =
  Object.fromEntries(
    (Object.entries(pricingTokens.token_packs) as [TopUpPackId, { name: string; priceCents: number; tokens: number }][]).map(
      ([id, pack]) => [id, { label: pack.name, amountCents: pack.priceCents, tokens: pack.tokens }]
    )
  ) as Record<TopUpPackId, { label: string; amountCents: number; tokens: number }>;

interface WalletTopUpModalProps {
  isOpen: boolean;
  packId: TopUpPackId | null;
  onClose: () => void;
  onSuccess: (balance: number) => void;
}

export function WalletTopUpModal({ isOpen, packId, onClose, onSuccess }: WalletTopUpModalProps) {
  const [cardNumber, setCardNumber] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [isFlipped, setIsFlipped] = useState(false);
  const [billingLive, setBillingLive] = useState(false);
  const [stripeMode, setStripeMode] = useState<"test" | "live" | "unknown" | "unconfigured">(
    "unconfigured"
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(0);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [credited, setCredited] = useState(0);
  const [newBalance, setNewBalance] = useState(0);

  const cardHolderRef = useRef<HTMLInputElement>(null);
  const cvcRef = useRef<HTMLInputElement>(null);

  const pack = packId ? PACK_META[packId] : null;
  const priceLabel = pack
    ? `${formatUsdFromCents(pack.amountCents)} USD · ${pack.tokens} tokens`
    : "";

  useEffect(() => {
    if (!isOpen) return;
    fetch(getApiUrl("/api/billing/status"))
      .then((r) => r.json())
      .then((data) => {
        const stripe = Boolean(data?.providers?.stripe?.configured);
        setBillingLive(stripe);
        const mode = data?.providers?.stripe?.mode;
        if (mode === "test" || mode === "live" || mode === "unknown" || mode === "unconfigured") {
          setStripeMode(mode);
        }
      })
      .catch(() => setBillingLive(false));
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setCardNumber("");
      setCardHolder("");
      setExpiry("");
      setCvc("");
      setIsFlipped(false);
      setIsProcessing(false);
      setProcessStep(0);
      setIsSuccess(false);
      setErrorMessage("");
    }
  }, [isOpen, packId]);

  const getCardType = (num: string) => {
    const cleanNum = num.replace(/\D/g, "");
    if (cleanNum.startsWith("4")) return "visa";
    if (/^5[1-5]/.test(cleanNum)) return "mastercard";
    if (/^3[47]/.test(cleanNum)) return "amex";
    return "generic";
  };
  const cardType = getCardType(cardNumber);

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 16) value = value.slice(0, 16);
    const matches = value.match(/\d{1,4}/g);
    setCardNumber(matches ? matches.join(" ") : "");
    if (value.length === 16) cardHolderRef.current?.focus();
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value.length > 4) value = value.slice(0, 4);
    if (value.length >= 2) {
      const month = Math.min(Math.max(parseInt(value.slice(0, 2), 10) || 1, 1), 12)
        .toString()
        .padStart(2, "0");
      value = month + value.slice(2);
    }
    setExpiry(value.length > 2 ? `${value.slice(0, 2)}/${value.slice(2)}` : value);
    if (value.length === 4) cvcRef.current?.focus();
  };

  const processSteps = billingLive
    ? [
        "Creating secure Stripe Checkout session…",
        "Redirecting to payment provider…",
        "Waiting for payment confirmation…",
      ]
    : [
        "Validating card details…",
        "Authorizing sandbox payment…",
        "Crediting HIDI wallet ledger…",
      ];

  useEffect(() => {
    if (!isProcessing || !packId || !pack) return;
    let cancelled = false;

    const run = async () => {
      try {
        setProcessStep(0);
        setErrorMessage("");

        if (billingLive) {
          setProcessStep(1);
          const res = await topUpWallet(packId, { sandbox: false });
          if (res.checkoutUrl) {
            setProcessStep(2);
            window.location.href = res.checkoutUrl;
            return;
          }
          throw new Error("Stripe Checkout URL missing. Check STRIPE_SECRET_KEY.");
        }

        if (!cardNumber || cardNumber.replace(/\s/g, "").length < 15) {
          throw new Error("Enter a valid card number to continue.");
        }
        if (!cardHolder.trim()) throw new Error("Enter the cardholder name.");
        if (expiry.length < 5) throw new Error("Enter card expiry (MM/YY).");
        if (cvc.length < 3) throw new Error("Enter a valid CVC.");

        setProcessStep(1);
        await new Promise((r) => setTimeout(r, 700));
        if (cancelled) return;
        setProcessStep(2);
        const res = await topUpWallet(packId, { sandbox: true });
        if (cancelled) return;
        setCredited(Number(res.credited_tokens || pack.tokens));
        setNewBalance(Number(res.balance_tokens || res.balance || 0));
        setIsProcessing(false);
        setIsSuccess(true);
      } catch (err: any) {
        if (!cancelled) {
          setIsProcessing(false);
          setErrorMessage(err?.message || "Checkout failed");
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // Intentionally only re-run when processing starts; card fields read from closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isProcessing]);

  const startCheckout = (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMessage("");
    setIsProcessing(true);
  };

  if (!isOpen || !pack || !packId) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={isProcessing ? undefined : onClose}
          className="fixed inset-0 bg-gray-950/70 backdrop-blur-xs cursor-pointer"
        />

        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-gray-100 w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 relative z-10"
        >
          <div className="p-8 sm:p-10 md:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600 border border-emerald-100">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 tracking-tight text-lg">
                      {billingLive
                        ? stripeMode === "test"
                          ? "Stripe Test Checkout"
                          : "Secure Checkout"
                        : "Sandbox Checkout"}
                    </h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      Wallet top-up · {pack.label}
                    </p>
                  </div>
                </div>
                {!isProcessing && !isSuccess && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="p-1.5 text-gray-400 hover:text-gray-900 rounded-lg hover:bg-gray-50 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              {isSuccess ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-12 flex flex-col items-center text-center gap-6"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-500 border-4 border-emerald-100 flex items-center justify-center text-white">
                    <Check className="w-8 h-8 stroke-[3]" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-xl font-bold text-gray-900">Payment confirmed</h4>
                    <p className="text-sm font-semibold text-emerald-600 uppercase tracking-wider flex items-center justify-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      {credited.toLocaleString()} tokens credited
                    </p>
                    <p className="text-xs text-gray-500">
                      New balance {newBalance.toLocaleString()} tokens. Unlock blueprints from the marketplace.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSuccess(newBalance);
                      onClose();
                    }}
                    className="mt-2 px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-widest cursor-pointer"
                  >
                    Done
                  </button>
                </motion.div>
              ) : isProcessing ? (
                <div className="py-16 flex flex-col items-center text-center gap-6">
                  <div className="relative">
                    <div className="w-14 h-14 rounded-full border-3 border-gray-100 border-t-emerald-600 animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-emerald-600 animate-pulse" />
                    </div>
                  </div>
                  <div className="space-y-2 max-w-sm w-full">
                    <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                      Processing payment…
                    </h4>
                    <div className="mt-6 bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2.5 text-left">
                      {processSteps.map((stepMsg, idx) => (
                        <div key={stepMsg} className="flex items-center gap-2">
                          {processStep > idx ? (
                            <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </div>
                          ) : processStep === idx ? (
                            <div className="w-4 h-4 rounded-full border border-emerald-500 border-t-transparent animate-spin shrink-0" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border border-gray-200 shrink-0" />
                          )}
                          <span
                            className={`text-[10px] font-semibold ${
                              processStep === idx ? "text-gray-900" : "text-gray-400"
                            }`}
                          >
                            {stepMsg}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {errorMessage ? (
                    <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2 text-rose-800 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="font-semibold">{errorMessage}</span>
                    </div>
                  ) : null}

                  {billingLive ? (
                    <div className="space-y-4">
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {stripeMode === "test"
                          ? "You will complete payment on Stripe Test Checkout. Use card 4242 4242 4242 4242 — no real charge."
                          : "You will be redirected to Stripe to pay securely. Credits are added after payment succeeds."}
                      </p>
                      <button
                        type="button"
                        onClick={() => startCheckout()}
                        className="w-full py-3.5 bg-[var(--hidi-teal)] hover:opacity-90 text-white rounded-xl text-sm font-bold cursor-pointer"
                      >
                        Continue to Stripe · {priceLabel}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={startCheckout} className="space-y-5">
                      <div className="p-3.5 bg-amber-50 border border-amber-100 rounded-xl text-amber-900 text-xs font-semibold leading-relaxed">
                        Sandbox checkout — enter any card details to simulate payment. No real charge.
                        Add a valid Stripe test key later for live Stripe Checkout.
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          Card number
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            required
                            value={cardNumber}
                            onChange={handleCardNumberChange}
                            onFocus={() => setIsFlipped(false)}
                            placeholder="4242 4242 4242 4242"
                            className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl pl-11 pr-4 py-3 text-xs font-bold font-mono text-gray-900 focus:outline-hidden"
                          />
                          <CreditCard className="w-4 h-4 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                          Cardholder
                        </label>
                        <input
                          ref={cardHolderRef}
                          type="text"
                          required
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                          placeholder="JANE DOE"
                          className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-gray-900 focus:outline-hidden"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            Expiry
                          </label>
                          <input
                            type="text"
                            required
                            value={expiry}
                            onChange={handleExpiryChange}
                            placeholder="MM/YY"
                            className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold font-mono text-center focus:outline-hidden"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                            CVC
                          </label>
                          <input
                            ref={cvcRef}
                            type="password"
                            required
                            value={cvc}
                            onChange={(e) =>
                              setCvc(e.target.value.replace(/\D/g, "").slice(0, cardType === "amex" ? 4 : 3))
                            }
                            onFocus={() => setIsFlipped(true)}
                            onBlur={() => setIsFlipped(false)}
                            placeholder="•••"
                            className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold font-mono text-center focus:outline-hidden"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs uppercase tracking-widest py-3.5 rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5 text-emerald-400" />
                        Pay {priceLabel}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {!isSuccess && (
              <div className="mt-8 border-t border-gray-50 pt-4 flex items-center gap-2 justify-center text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5" />
                <span>{billingLive ? "Stripe Secure Checkout" : "Sandbox Checkout Session"}</span>
              </div>
            )}
          </div>

          <div className="bg-gray-50 p-8 sm:p-10 md:col-span-5 border-l border-gray-100 flex flex-col justify-between gap-8">
            <div className="w-full max-w-[320px] aspect-[1.586/1] [perspective:1000px] mx-auto">
              <motion.div
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="w-full h-full relative [transform-style:preserve-3d]"
              >
                <div className="absolute inset-0 rounded-2xl p-5 bg-linear-to-br from-gray-900 via-gray-800 to-emerald-950 text-white shadow-xl flex flex-col justify-between [backface-visibility:hidden]">
                  <div className="flex justify-between items-start">
                    <div className="w-10 h-7 rounded-md bg-linear-to-br from-amber-200 via-yellow-400 to-amber-500" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">
                      HIDI
                    </span>
                  </div>
                  <p className="text-base font-bold font-mono tracking-widest text-center">
                    {cardNumber || "•••• •••• •••• ••••"}
                  </p>
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider">
                    <span>{cardHolder || "Your name"}</span>
                    <span>{expiry || "MM/YY"}</span>
                  </div>
                </div>
                <div className="absolute inset-0 rounded-2xl bg-linear-to-br from-gray-800 to-gray-900 text-white [backface-visibility:hidden] [transform:rotateY(180deg)] overflow-hidden">
                  <div className="h-10 bg-black mt-6" />
                  <div className="px-5 mt-6">
                    <div className="h-9 bg-white/90 rounded flex items-center justify-end px-3">
                      <span className="text-gray-900 font-mono text-sm tracking-widest">
                        {cvc || "•••"}
                      </span>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>

            <div className="w-full space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Order</p>
              <div className="bg-white border border-gray-100 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold text-gray-800">{pack.label}</span>
                  <span className="font-bold">{priceLabel}</span>
                </div>
                <p className="text-xs text-gray-500">
                  Tokens post to your HIDI wallet after checkout completes ({pricingTokens.exchangeRate.tokensPerUsd} tokens = {formatUsdFromCents(100)}).
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
