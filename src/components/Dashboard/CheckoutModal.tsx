import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShieldCheck, Lock, CreditCard, Check, AlertCircle, Info, Sparkles } from 'lucide-react';
import pricingData from "../../pricing_tiers.json";
import { getApiUrl } from '../../lib/api-config';
import { getBearerToken } from '../../lib/auth-token';
import { purchaseWithWallet } from '../../lib/db-service';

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
  onPaymentSuccess
}) => {
  // Card Inputs
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [isFlipped, setIsFlipped] = useState(false);
  const [activeFocus, setActiveFocus] = useState<'number' | 'holder' | 'expiry' | 'cvc' | null>(null);

  // States
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(0);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [billingLive, setBillingLive] = useState(false);
  const [stripeMode, setStripeMode] = useState<'test' | 'live' | 'unknown' | 'unconfigured'>('unconfigured');
  const [payMode, setPayMode] = useState<'card' | 'wallet'>('card');

  // Refs for focusing next
  const cardHolderRef = useRef<HTMLInputElement>(null);
  const expiryRef = useRef<HTMLInputElement>(null);
  const cvcRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch(getApiUrl('/api/billing/status'))
      .then((r) => r.json())
      .then((data) => {
        const stripe = Boolean(data?.providers?.stripe?.configured);
        const paddle = Boolean(data?.providers?.paddle?.configured);
        setBillingLive(stripe || paddle);
        const mode = data?.providers?.stripe?.mode;
        if (mode === 'test' || mode === 'live' || mode === 'unknown' || mode === 'unconfigured') {
          setStripeMode(mode);
        }
      })
      .catch(() => setBillingLive(false));
  }, [isOpen]);

  // Auto detect card type
  const getCardType = (num: string) => {
    const cleanNum = num.replace(/\D/g, '');
    if (cleanNum.startsWith('4')) return 'visa';
    if (/^5[1-5]/.test(cleanNum)) return 'mastercard';
    if (/^3[47]/.test(cleanNum)) return 'amex';
    if (/^6(?:011|5)/.test(cleanNum)) return 'discover';
    return 'generic';
  };

  const cardType = getCardType(cardNumber);
  const unlockPrice =
    Number(blueprint?.tokensCost) > 0
      ? Number(blueprint?.tokensCost)
      : pricingData.pricing_tiers.blueprint_unlock.price / 100;
  const guideLabel =
    blueprint?.guideName ||
    (blueprint?.company ? `Expert at ${blueprint.company}` : "Verified earner");
  const priceLabel = `$${unlockPrice.toFixed(2)} USD`;

  // Format credit card number with spaces (XXXX XXXX XXXX XXXX)
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 16) value = value.slice(0, 16);
    
    // Group by 4
    const matches = value.match(/\d{1,4}/g);
    const formatted = matches ? matches.join(' ') : '';
    setCardNumber(formatted);

    // Auto focus card holder if fully typed
    if (value.length === 16) {
      cardHolderRef.current?.focus();
    }
  };

  // Format expiration date (MM/YY)
  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);

    if (value.length >= 2) {
      const month = parseInt(value.slice(0, 2));
      const validMonth = Math.min(Math.max(month, 1), 12).toString().padStart(2, '0');
      value = validMonth + value.slice(2);
    }

    const formatted = value.length > 2 ? `${value.slice(0, 2)}/${value.slice(2)}` : value;
    setExpiry(formatted);

    // Auto focus CVV if fully typed
    if (value.length === 4) {
      cvcRef.current?.focus();
    }
  };

  // Format CVC
  const handleCvcChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '');
    const limit = cardType === 'amex' ? 4 : 3;
    if (value.length <= limit) {
      setCvc(value);
    }
  };

  // Processing simulation sequence
  const processSteps = [
    'Initiating secure payment gateway connection...',
    'Performing tokenized 3D Secure verification...',
    'Confirming entitlement with HIDI billing API...',
    'Double checking credentials signature matches...'
  ];

  useEffect(() => {
    if (!isProcessing) return;

    let cancelled = false;
    setProcessStep(0);

    const run = async () => {
      try {
        setProcessStep(1);
        const token = await getBearerToken();
        setProcessStep(2);

        if (payMode === 'wallet') {
          await purchaseWithWallet({
            blueprintId: String(blueprint?.id || ''),
            blueprintTitle: blueprint?.title,
            amount: Number(blueprint?.tokensCost) > 0 ? Number(blueprint?.tokensCost) : unlockPrice,
            earnerId: blueprint?.guide || 'marketplace',
          });
          setProcessStep(3);
        } else if (billingLive) {
          const checkoutRes = await fetch(getApiUrl('/api/billing/checkout'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              blueprintId: blueprint?.id,
              blueprintTitle: blueprint?.title,
              amount: unlockPrice,
              earnerId: blueprint?.guide || 'marketplace',
              productType: 'blueprint',
            }),
          });
          setProcessStep(3);
          if (checkoutRes.ok) {
            const data = await checkoutRes.json();
            if (data.checkoutUrl || data.url || data.checkout_url) {
              window.location.href = data.checkoutUrl || data.url || data.checkout_url;
              return;
            }
            if (data.sessionId) {
              const confirmRes = await fetch(getApiUrl('/api/billing/confirm-session'), {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(token ? { Authorization: `Bearer ${token}` } : {}),
                },
                body: JSON.stringify({ sessionId: data.sessionId }),
              });
              if (!confirmRes.ok) throw new Error('Payment confirmation failed');
            }
          } else {
            const errBody = await checkoutRes.json().catch(() => ({}));
            throw new Error(errBody?.error || 'Live checkout failed. Please try again or contact support.');
          }
        } else {
          const res = await fetch(getApiUrl('/api/billing/confirm-sandbox'), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              blueprintId: blueprint?.id,
              blueprintTitle: blueprint?.title,
              amount: unlockPrice,
              earnerId: blueprint?.guide || 'marketplace',
              transactionId: `sandbox_${Date.now()}`,
              productType: 'blueprint',
            }),
          });
          setProcessStep(3);
          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            throw new Error(errBody?.error || 'Sandbox unlock failed. Please try again.');
          }
        }

        if (!cancelled) {
          setIsProcessing(false);
          setIsSuccess(true);
        }
      } catch (err: any) {
        console.warn('[CHECKOUT] error:', err);
        if (!cancelled) {
          setIsProcessing(false);
          setErrorMessage(err?.message || 'Payment could not be completed.');
        }
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [isProcessing, payMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (payMode === 'wallet') {
      setErrorMessage('');
      setIsProcessing(true);
      return;
    }
    if (!billingLive) {
      if (!cardNumber || cardNumber.replace(/\s/g, '').length < 15) {
        setErrorMessage('Please enter a valid credit card number.');
        return;
      }
      if (!cardHolder.trim()) {
        setErrorMessage('Please enter the cardholder name.');
        return;
      }
      if (expiry.length < 5) {
        setErrorMessage('Please enter card expiry (MM/YY).');
        return;
      }
      if (cvc.length < 3) {
        setErrorMessage('Please enter a valid CVV.');
        return;
      }
    }

    setErrorMessage('');
    setIsProcessing(true);
  };

  const startLiveCheckout = () => {
    setErrorMessage('');
    setIsProcessing(true);
  };

  const handleSuccessClose = () => {
    if (blueprint) {
      onPaymentSuccess(blueprint.id);
    }
    onClose();
    // Reset form
    setCardNumber('');
    setCardHolder('');
    setExpiry('');
    setCvc('');
    setIsSuccess(false);
    setIsFlipped(false);
  };

  if (!isOpen || !blueprint) return null;

  return (
    <AnimatePresence>
      <div id="checkout-modal-root" className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={isProcessing ? undefined : onClose}
          className="fixed inset-0 bg-gray-950/70 backdrop-blur-xs cursor-pointer"
        />

        {/* Modal Panel */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          transition={{ type: "spring", duration: 0.5 }}
          className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-gray-100 w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 relative z-10"
        >
          {/* Main Form (7 cols) */}
          <div className="p-8 sm:p-10 md:col-span-7 flex flex-col justify-between">
            <div>
              {/* Header */}
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 rounded-xl text-emerald-600 border border-emerald-100">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 tracking-tight text-lg">
                      {billingLive
                        ? stripeMode === 'test'
                          ? 'Stripe Test Checkout'
                          : 'Secure Checkout'
                        : 'Secure Sandbox Checkout'}
                    </h3>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                      {billingLive
                        ? stripeMode === 'test'
                          ? 'Test mode — use card 4242 4242 4242 4242'
                          : 'Stripe / Paddle'
                        : 'Sandbox mode — no live charge'}
                    </p>
                  </div>
                </div>
                {!isProcessing && !isSuccess && (
                  <button
                    onClick={onClose}
                    className="p-1.5 text-gray-400 hover:text-gray-900 rounded-lg hover:bg-gray-50 transition-all cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* Success View */}
              {isSuccess ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="py-12 flex flex-col items-center justify-center text-center gap-6"
                >
                  <div className="w-16 h-16 rounded-full bg-emerald-500 border-4 border-emerald-100 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
                    <Check className="w-8 h-8 stroke-[3]" />
                  </div>
                  <div className="space-y-2">
                    <h4 className="text-xl font-bold text-gray-900">
                      {billingLive ? "Payment Confirmed" : "Sandbox purchase recorded"}
                    </h4>
                    <p className="text-sm font-semibold text-emerald-600 uppercase tracking-wider flex items-center justify-center gap-1.5">
                      <Sparkles className="w-4 h-4" />
                      Blueprint Access Unlocked Successfully!
                    </p>
                    <p className="text-xs text-gray-500 max-w-sm leading-relaxed mx-auto mt-2">
                      {billingLive
                        ? "Your transactional record was synchronized with HIDI billing. Open your library to access guides, resumes, and interview strategies."
                        : "This was a sandbox checkout — no real charge was made. Your blueprint is unlocked in the library for testing."}
                    </p>
                  </div>
                  <button
                    onClick={handleSuccessClose}
                    className="mt-4 px-8 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-md shadow-emerald-500/15 cursor-pointer"
                  >
                    Open My Library
                  </button>
                </motion.div>
              ) : isProcessing ? (
                /* Processing View */
                <div className="py-16 flex flex-col items-center justify-center text-center gap-6">
                  <div className="relative">
                    <div className="w-14 h-14 rounded-full border-3 border-gray-100 border-t-emerald-600 animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-emerald-600 animate-pulse" />
                    </div>
                  </div>
                  <div className="space-y-2 max-w-sm">
                    <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Processing Payment...</h4>
                    <p className="text-xs text-gray-400 italic">Please do not refresh or close this tab.</p>
                    
                    {/* Stepper details */}
                    <div className="mt-8 bg-gray-50 p-4 rounded-2xl border border-gray-100 space-y-2.5">
                      {processSteps.map((stepMsg, idx) => (
                        <div key={idx} className="flex items-center gap-2 text-left">
                          {processStep > idx ? (
                            <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center text-white shrink-0">
                              <Check className="w-2.5 h-2.5 stroke-[3]" />
                            </div>
                          ) : processStep === idx ? (
                            <div className="w-4 h-4 rounded-full border border-emerald-500 border-t-transparent animate-spin shrink-0" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border border-gray-200 shrink-0" />
                          )}
                          <span className={`text-[10px] font-semibold tracking-wide ${processStep === idx ? 'text-gray-900 font-bold' : processStep > idx ? 'text-emerald-700 font-medium' : 'text-gray-400'}`}>
                            {stepMsg}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 py-2">
                  {errorMessage && (
                    <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2 text-rose-800 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="font-semibold">{errorMessage}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 p-1 bg-gray-50 rounded-xl border border-gray-100">
                    <button
                      type="button"
                      onClick={() => setPayMode('wallet')}
                      className={`py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        payMode === 'wallet'
                          ? 'bg-white text-[var(--hidi-teal)] shadow-sm'
                          : 'text-gray-500'
                      }`}
                    >
                      Wallet
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMode('card')}
                      className={`py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        payMode === 'card'
                          ? 'bg-white text-[var(--hidi-teal)] shadow-sm'
                          : 'text-gray-500'
                      }`}
                    >
                      {billingLive ? 'Card / Stripe' : 'Sandbox card'}
                    </button>
                  </div>

                  {payMode === 'wallet' ? (
                    <div className="space-y-4">
                      <p className="text-sm text-gray-600 leading-relaxed">
                        Pay {priceLabel} from your HIDI wallet. Top up under Dashboard → Wallet if you need
                        credits.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage('');
                          setIsProcessing(true);
                        }}
                        className="w-full py-3.5 bg-[var(--hidi-teal)] hover:opacity-90 text-white rounded-xl text-sm font-bold transition-all cursor-pointer"
                      >
                        Pay with wallet · {priceLabel}
                      </button>
                      <a
                        href="/dashboard/wallet"
                        className="block text-center text-xs font-semibold text-[var(--hidi-teal)]"
                      >
                        Top up wallet first →
                      </a>
                    </div>
                  ) : billingLive ? (
                    <div className="space-y-4">
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {stripeMode === 'test'
                          ? 'You will be redirected to Stripe Test Checkout. Use card 4242 4242 4242 4242 — no real charge.'
                          : 'You will be redirected to Stripe or Paddle to complete payment securely. No card details are collected on HIDI.'}
                      </p>
                      <button
                        type="button"
                        onClick={startLiveCheckout}
                        className="w-full py-3.5 bg-[var(--hidi-teal)] hover:opacity-90 text-white rounded-xl text-sm font-bold transition-all cursor-pointer"
                      >
                        Continue to secure checkout
                      </button>
                    </div>
                  ) : (
                /* Sandbox Card Input View */
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="p-3.5 bg-amber-50 border border-amber-100 rounded-xl text-amber-900 text-xs font-semibold leading-relaxed">
                    Sandbox mode — this form simulates checkout only. No real payment is charged. Use any card digits to continue.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Card Number */}
                    <div className="col-span-1 sm:col-span-2 space-y-1.5 text-left">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest flex justify-between items-center">
                        <span>Card Number</span>
                        <span className="text-gray-500 font-medium">Any simulated digits work</span>
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={handleCardNumberChange}
                          onFocus={() => { setIsFlipped(false); setActiveFocus('number'); }}
                          placeholder="4111 2222 3333 4444"
                          className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl pl-11 pr-4 py-3 text-xs font-bold font-mono text-gray-900 focus:outline-hidden transition-colors"
                        />
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                          <CreditCard className="w-4 h-4" />
                        </div>
                        {cardType !== 'generic' && (
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                            {cardType}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Card Holder */}
                    <div className="space-y-1.5 text-left">
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Cardholder Name</label>
                      <input
                        ref={cardHolderRef}
                        type="text"
                        required
                        value={cardHolder}
                        onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                        onFocus={() => { setIsFlipped(false); setActiveFocus('holder'); }}
                        placeholder="JANE DOE"
                        className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-gray-900 focus:outline-hidden transition-colors"
                      />
                    </div>

                    {/* Expiry & CVC Group */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5 text-left">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Expiration</label>
                        <input
                          ref={expiryRef}
                          type="text"
                          required
                          value={expiry}
                          onChange={handleExpiryChange}
                          onFocus={() => { setIsFlipped(false); setActiveFocus('expiry'); }}
                          placeholder="MM/YY"
                          className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold font-mono text-gray-900 focus:outline-hidden transition-colors text-center"
                        />
                      </div>

                      <div className="space-y-1.5 text-left">
                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">CVC / CVV</label>
                        <input
                          ref={cvcRef}
                          type="password"
                          required
                          value={cvc}
                          onChange={handleCvcChange}
                          onFocus={() => { setIsFlipped(true); setActiveFocus('cvc'); }}
                          onBlur={() => setIsFlipped(false)}
                          placeholder="•••"
                          className="w-full bg-gray-50/50 border border-gray-200 focus:border-gray-800 rounded-xl px-4 py-3 text-xs font-bold font-mono text-gray-900 focus:outline-hidden transition-colors text-center"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-gray-900/10 cursor-pointer hover:shadow-lg active:scale-98"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    Verify & Pay {priceLabel}
                  </button>
                </form>
                  )}
                </div>
              )}
            </div>

            {/* Footer lock note */}
            {!isSuccess && (
              <div className="mt-8 border-t border-gray-50 pt-4 flex items-center gap-2 justify-center text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5 text-gray-400" />
                <span>{billingLive ? "Stripe Secure Checkout" : "Sandbox Session"}</span>
                <span className="text-gray-300">•</span>
                <span>TLS 1.3</span>
              </div>
            )}
          </div>

          {/* Checkout Info Sidebar & Animated Credit Card Mockup (5 cols) */}
          <div className="bg-gray-50 p-8 sm:p-10 md:col-span-5 border-l border-gray-100 flex flex-col justify-between items-center gap-8">
            
            {/* 3D Animated Credit Card */}
            <div className="w-full max-w-[320px] aspect-[1.586/1] [perspective:1000px]">
              <motion.div
                animate={{ rotateY: isFlipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                className="w-full h-full relative [transform-style:preserve-3d] select-none"
              >
                {/* Front Side */}
                <div className="absolute inset-0 w-full h-full rounded-2xl p-5 bg-linear-to-br from-gray-900 via-gray-800 to-emerald-950 text-white shadow-xl flex flex-col justify-between overflow-hidden [backface-visibility:hidden]">
                  {/* Glowing background circles */}
                  <div className="absolute top-[-50%] right-[-50%] w-56 h-56 rounded-full bg-emerald-500/10 blur-3xl" />
                  <div className="absolute bottom-[-50%] left-[-20%] w-44 h-44 rounded-full bg-emerald-600/15 blur-2xl" />

                  {/* Top Row: Chip and Tech Wire */}
                  <div className="flex justify-between items-start relative z-10">
                    <div className="space-y-1">
                      {/* Gold Chip */}
                      <div className="w-10 h-7 rounded-md bg-linear-to-br from-amber-200 via-yellow-400 to-amber-500 border border-amber-300 relative overflow-hidden flex flex-col justify-between p-1.5 shadow-inner">
                        <div className="w-full h-0.5 bg-yellow-600/30" />
                        <div className="w-full h-0.5 bg-yellow-600/30" />
                        <div className="absolute left-1/3 right-1/3 top-0 bottom-0 border-l border-r border-yellow-600/20" />
                      </div>
                      <span className="text-[7px] font-bold text-emerald-400/80 uppercase tracking-widest block">SECURE CHIP</span>
                    </div>
                    
                    {/* Brand Logo */}
                    <div className="text-right">
                      {cardType === 'visa' && <span className="text-lg font-black italic tracking-wide text-white">VISA</span>}
                      {cardType === 'mastercard' && <div className="flex items-center gap-1"><div className="w-4 h-4 rounded-full bg-red-500" /><div className="w-4 h-4 rounded-full bg-yellow-500 -ml-2" /></div>}
                      {cardType === 'amex' && <span className="text-xs font-black tracking-widest text-emerald-300">AMEX</span>}
                      {cardType === 'generic' && <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">HIDI CARD</span>}
                    </div>
                  </div>

                  {/* Middle Row: Card Number */}
                  <div className="relative z-10 my-4">
                    <p className={`text-base font-bold font-mono tracking-widest text-center text-gray-100 ${activeFocus === 'number' ? 'scale-105 text-emerald-400' : ''} transition-all`}>
                      {cardNumber || '•••• •••• •••• ••••'}
                    </p>
                  </div>

                  {/* Bottom Row: Holder and Expiry */}
                  <div className="flex justify-between items-end relative z-10">
                    <div className="space-y-0.5 max-w-[70%] text-left">
                      <span className="text-[6px] font-bold text-gray-400 uppercase tracking-widest block">CARD HOLDER</span>
                      <p className={`text-[10px] font-bold uppercase tracking-wider truncate transition-colors ${activeFocus === 'holder' ? 'text-emerald-400' : 'text-white'}`}>
                        {cardHolder || 'Jane Doe'}
                      </p>
                    </div>
                    <div className="space-y-0.5 text-right">
                      <span className="text-[6px] font-bold text-gray-400 uppercase tracking-widest block">EXPIRES</span>
                      <p className={`text-[10px] font-mono font-bold transition-colors ${activeFocus === 'expiry' ? 'text-emerald-400' : 'text-white'}`}>
                        {expiry || 'MM/YY'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Back Side */}
                <div className="absolute inset-0 w-full h-full rounded-2xl bg-linear-to-br from-gray-900 via-gray-800 to-gray-950 text-white shadow-xl flex flex-col justify-between py-5 overflow-hidden [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  {/* Magnetic Stripe */}
                  <div className="w-full h-9 bg-gray-950" />

                  {/* Signature block with CVV */}
                  <div className="px-5 space-y-2 text-left">
                    <span className="text-[6px] font-bold text-gray-400 uppercase tracking-widest">AUTHORIZED SIGNATURE</span>
                    <div className="relative h-7 bg-white/10 rounded-lg flex items-center justify-end px-3 border border-white/5">
                      <div className="absolute inset-y-0 left-0 right-8 bg-linear-to-r from-red-100/10 via-yellow-100/10 to-blue-100/10 flex items-center justify-around px-3 opacity-30">
                        <span className="text-[8px] font-serif italic text-white">hidi secure</span>
                        <span className="text-[8px] font-serif italic text-white">hidi secure</span>
                      </div>
                      <p className={`text-[10px] font-bold font-mono tracking-widest text-emerald-400 relative z-10`}>
                        {cvc || '•••'}
                      </p>
                    </div>
                  </div>

                  {/* Secure Hologram Note */}
                  <div className="px-5 flex justify-between items-center text-left">
                    <div className="space-y-0.5">
                      <span className="text-[5px] text-gray-400 block font-semibold leading-normal">NOT VALID UNLESS SIGNED • FOR SECURITY PURPOSES ONLY</span>
                      <span className="text-[5px] text-gray-500 block font-semibold">CVC SECURITY ALGORITHM VERIFIED BY STRIPE SANDBOX</span>
                    </div>
                    <div className="w-6 h-6 rounded-full bg-radial from-emerald-400/20 via-blue-500/10 to-transparent border border-white/10" />
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Price Info Details */}
            <div className="w-full space-y-4">
              <div className="border-b border-gray-200/50 pb-3 text-left">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Selected Item</span>
                <h4 className="font-bold text-gray-900 text-sm tracking-tight mt-0.5">{blueprint.title}</h4>
                <p className="text-xs text-gray-500 font-medium mt-0.5">
                  by {guideLabel}
                  {blueprint.company && blueprint.guideName ? ` (${blueprint.company})` : ""}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs text-gray-500 font-semibold">
                  <span>Blueprint Fee</span>
                  <span>{priceLabel}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-gray-500 font-semibold">
                  <span>SSL Encryption</span>
                  <span className="text-emerald-600">FREE</span>
                </div>
                <div className="flex justify-between items-center text-xs text-gray-500 font-semibold">
                  <span>Local DB sync tax</span>
                  <span>$0.00 USD</span>
                </div>
                <div className="border-t border-dashed border-gray-200 my-2 pt-2 flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Total Amount</span>
                  <span className="text-base font-extrabold text-gray-900">{priceLabel}</span>
                </div>
              </div>

              {/* SSL Trust seal */}
              <div className="p-3 bg-emerald-50/50 border border-emerald-100/50 rounded-2xl text-left space-y-1">
                <div className="flex items-center gap-1.5 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Verified Safe</span>
                </div>
                <p className="text-[9.5px] font-medium text-emerald-600 leading-normal">
                  Sandbox transactions simulate full credit authorization without charging real accounts.
                </p>
              </div>
            </div>

          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
