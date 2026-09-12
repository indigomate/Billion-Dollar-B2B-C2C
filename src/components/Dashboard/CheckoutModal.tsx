import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, Lock, ShieldCheck, Sparkles, X } from "lucide-react";
import { CATALOG_ITEMS, formatUsdFromCents } from "../../config/pricing";
import { getApiUrl, hidiFetch } from "../../lib/api-config";
import { fetchBillingQuote, startProductCheckout } from "../../lib/db-service";
import { PLAN_PAGE_PATH } from "../../lib/plan-tokens";
import { Link } from "react-router-dom";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  blueprint: {
    id: string;
    title: string;
    guide: string;
    guideName?: string;
    tokensCost: number;
    company: string;
  } | null;
  onPaymentSuccess: (blueprintId: string) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  blueprint,
  onPaymentSuccess,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [billingLive, setBillingLive] = useState(false);
  const [stripeMode, setStripeMode] = useState<"test" | "live" | "unknown" | "unconfigured">("unconfigured");
  const [quoteLabel, setQuoteLabel] = useState(formatUsdFromCents(CATALOG_ITEMS.blueprint.listPriceCents));
  const [quoteCovered, setQuoteCovered] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    hidiFetch(getApiUrl("/api/billing/status"))
      .then((r) => r.json())
      .then((data) => {
        const stripe = Boolean(data?.providers?.stripe?.configured);
        const paddle = Boolean(data?.providers?.paddle?.configured);
        setBillingLive(stripe || paddle);
        const mode = data?.providers?.stripe?.mode;
        if (mode === "test" || mode === "live" || mode === "unknown" || mode === "unconfigured") {
          setStripeMode(mode);
        }
      })
      .catch(() => setBillingLive(false));
    fetchBillingQuote("blueprint")
      .then((data) => {
        setQuoteCovered(Boolean(data.quote.coveredByAllotment));
        setQuoteLabel(
          data.quote.coveredByAllotment ? "Included in plan" : formatUsdFromCents(data.quote.chargeCents)
        );
      })
      .catch(() => {
        setQuoteCovered(false);
        setQuoteLabel(formatUsdFromCents(CATALOG_ITEMS.blueprint.listPriceCents));
      });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setIsProcessing(false);
      setIsSuccess(false);
      setErrorMessage("");
    }
  }, [isOpen]);

  const guideLabel =
    blueprint?.guideName || (blueprint?.company ? `Expert at ${blueprint.company}` : "Verified earner");
  const priceLabel = quoteCovered ? "Included in plan" : quoteLabel;

  const startCheckout = async () => {
    if (!blueprint) return;
    setErrorMessage("");
    setIsProcessing(true);
    try {
      const result = await startProductCheckout({
        blueprintId: String(blueprint.id),
        blueprintTitle: blueprint.title,
        earnerId: blueprint.guide || "marketplace",
        productType: "blueprint",
      });
      if (result.checkoutUrl || result.url) {
        window.location.href = (result.checkoutUrl || result.url)!;
        return;
      }
      setIsSuccess(true);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Payment could not be completed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSuccessClose = () => {
    if (blueprint) onPaymentSuccess(blueprint.id);
    onClose();
    setIsSuccess(false);
  };

  if (!isOpen || !blueprint) return null;

  return (
    <AnimatePresence>
      <div id="checkout-modal-root" className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={isProcessing ? undefined : onClose}
          className="fixed inset-0 bg-[var(--hidi-slate)]/70 backdrop-blur-xs cursor-pointer"
        />
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          className="relative z-10 w-full max-w-lg rounded-3xl overflow-hidden bg-white border border-[var(--hidi-border)] shadow-2xl"
        >
          <div className="bg-[var(--hidi-slate)] px-6 py-5 text-white flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/60">Corridor Blueprint</p>
              <h3 className="text-lg font-display mt-1">{blueprint.title}</h3>
              <p className="text-xs text-white/70 mt-1">{guideLabel}</p>
            </div>
            {!isProcessing ? (
              <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            ) : null}
          </div>

          <div className="p-6 space-y-5">
            {isSuccess ? (
              <div className="text-center py-6 space-y-3">
                <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                  <Check className="w-7 h-7" />
                </div>
                <h4 className="text-lg font-display">Blueprint unlocked</h4>
                <p className="text-sm text-gray-600">
                  {billingLive
                    ? "Open your library for the playbook, CV examples, and corridor steps."
                    : "Sandbox checkout — no live charge. The blueprint is in your library."}
                </p>
                <button
                  type="button"
                  onClick={handleSuccessClose}
                  className="px-6 py-3 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold cursor-pointer"
                >
                  Open library
                </button>
              </div>
            ) : (
              <>
                {errorMessage ? (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="font-semibold">{errorMessage}</span>
                  </div>
                ) : null}

                <div className="rounded-2xl border border-[var(--hidi-border)] p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Due now</p>
                    <p className="text-2xl font-display text-[var(--hidi-slate)] mt-1">{priceLabel}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      {quoteCovered
                        ? "Redeemed from this period’s blueprint allotment."
                        : "Member price via Stripe. Job-tool tokens are not used for blueprints."}
                    </p>
                  </div>
                  <ShieldCheck className="w-8 h-8 text-[var(--hidi-teal)] shrink-0" />
                </div>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void startCheckout()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[var(--hidi-slate)] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isProcessing ? (
                    <Lock className="w-4 h-4 animate-pulse" />
                  ) : quoteCovered ? (
                    <Sparkles className="w-4 h-4" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  {isProcessing
                    ? "Opening checkout…"
                    : quoteCovered
                      ? "Unlock with plan allotment"
                      : billingLive
                        ? stripeMode === "test"
                          ? "Continue to Stripe (test)"
                          : "Continue to Stripe"
                        : "Unlock (sandbox)"}
                </button>

                <p className="text-[11px] text-gray-500 text-center">
                  Need more included unlocks?{" "}
                  <Link to={PLAN_PAGE_PATH} className="font-semibold text-[var(--hidi-teal)]" onClick={onClose}>
                    Compare plans
                  </Link>
                </p>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
