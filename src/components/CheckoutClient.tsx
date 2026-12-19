"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronUp,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Truck,
  Wallet,
  XCircle,
} from "lucide-react";
import { useStore } from "@/components/StoreProvider";
import { useToast } from "@/components/ToastProvider";
import { writeLastOrder } from "@/lib/client-storage";
import { getDeliverySlots } from "@/lib/delivery";
import { formatINR } from "@/lib/format";
import {
  BANKS,
  detectCardNetwork,
  digitsOnly,
  formatCardNumberInput,
  formatExpiryInput,
  isValidUpiId,
  POPULAR_BANKS,
  SAVED_CARDS,
  TEST_CARDS,
  UPI_APPS,
  validateCardForm,
  type CardFormValues,
} from "@/lib/payment";
import { COD_LIMIT } from "@/lib/pricing";
import type {
  AddressInput,
  Order,
  PaymentMethod,
  PaymentPreference,
  UpiAppId,
} from "@/lib/types";

const EMPTY_ADDRESS_FORM = {
  label: "",
  fullName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  pincode: "",
};

type AddressForm = typeof EMPTY_ADDRESS_FORM;
type AddressField = keyof AddressForm;

function validateAddressForm(form: AddressForm): Partial<Record<AddressField, string>> {
  const errors: Partial<Record<AddressField, string>> = {};
  if (form.fullName.trim().length < 2) {
    errors.fullName = "Enter the full name for delivery.";
  }
  if (!/^[6-9]\d{9}$/.test(form.phone.trim())) {
    errors.phone = "Enter a 10-digit mobile number starting with 6–9.";
  }
  if (form.line1.trim().length < 5) {
    errors.line1 = "Enter the flat / house number and street.";
  }
  if (form.city.trim().length < 2) errors.city = "Enter the city.";
  if (form.state.trim().length < 2) errors.state = "Enter the state.";
  if (!/^\d{6}$/.test(form.pincode.trim())) {
    errors.pincode = "Enter a 6-digit PIN code.";
  }
  return errors;
}

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: string;
  sub: string;
  icon: typeof Smartphone;
}[] = [
  { id: "upi", label: "UPI", sub: "Apps or UPI ID", icon: Smartphone },
  { id: "card", label: "Card", sub: "Visa, Mastercard, RuPay", icon: CreditCard },
  { id: "netbanking", label: "Net banking", sub: "All major banks", icon: Landmark },
  { id: "cod", label: "Cash on delivery", sub: "Under ₹5,000 only", icon: Wallet },
];

export function CheckoutClient() {
  const router = useRouter();
  const {
    state,
    hydrated,
    totals,
    addAddress,
    selectAddress,
    setLastPayment,
    removeCoupon,
  } = useStore();
  const { showToast } = useToast();

  const slots = useMemo(() => getDeliverySlots(new Date()), []);
  const [slotId, setSlotId] = useState(slots[0]?.id ?? "d1-am");

  const [addingAddress, setAddingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressForm>(EMPTY_ADDRESS_FORM);
  const [addressTouched, setAddressTouched] = useState<Partial<Record<AddressField, boolean>>>({});
  const [attemptedAddressSave, setAttemptedAddressSave] = useState(false);

  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [upiApp, setUpiApp] = useState<UpiAppId | "">("");
  const [upiId, setUpiId] = useState("");
  const [upiTouched, setUpiTouched] = useState(false);
  const [bank, setBank] = useState("");
  const [bankTouched, setBankTouched] = useState(false);
  const [savedCardId, setSavedCardId] = useState("");
  const [card, setCard] = useState<CardFormValues>({
    name: "",
    number: "",
    expiry: "",
    cvv: "",
  });
  const [cardTouched, setCardTouched] = useState<
    Partial<Record<keyof CardFormValues, boolean>>
  >({});

  const [summaryOpen, setSummaryOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const processingRef = useRef(false);
  const failureRef = useRef<HTMLDivElement>(null);
  const upiInputRef = useRef<HTMLInputElement>(null);
  const cardNumberRef = useRef<HTMLInputElement>(null);
  const restoredPaymentRef = useRef(false);

  const selectedAddress =
    state.addresses.find((address) => address.id === state.selectedAddressId) ??
    state.addresses[0] ??
    null;

  const addressErrors = useMemo(() => validateAddressForm(addressForm), [addressForm]);
  const cardValidation = useMemo(() => validateCardForm(card, new Date()), [card]);
  const selectedSavedCard = SAVED_CARDS.find((item) => item.id === savedCardId) ?? null;

  const codEligible = totals.payable < COD_LIMIT;
  const upiIdNormalized = upiId.trim().toLowerCase();
  const upiValid = upiIdNormalized ? isValidUpiId(upiIdNormalized) : Boolean(upiApp);
  const upiShowError = upiTouched && !upiValid;
  const cardValid = Boolean(selectedSavedCard) || cardValidation.valid;
  const netbankingValid = Boolean(bank) && BANKS.includes(bank);
  const methodValid =
    method === "upi"
      ? upiValid
      : method === "card"
        ? cardValid
        : method === "netbanking"
          ? netbankingValid
          : codEligible;
  const couponBlocks = Boolean(state.couponCode) && !totals.couponValid;
  const canPay =
    hydrated &&
    totals.itemCount > 0 &&
    !processing &&
    methodValid &&
    !couponBlocks &&
    Boolean(selectedAddress) &&
    Boolean(slotId);

  // Restore the last used payment method after localStorage hydration.
  useEffect(() => {
    if (!hydrated || restoredPaymentRef.current) return;
    restoredPaymentRef.current = true;
    const pref = state.lastPayment;
    if (!pref) return;
    if (pref.method === "cod" && totals.payable >= COD_LIMIT) return;
    setMethod(pref.method);
    if (pref.method === "upi" && pref.upiApp) setUpiApp(pref.upiApp);
    if (pref.method === "netbanking" && pref.bank && BANKS.includes(pref.bank)) {
      setBank(pref.bank);
    }
  }, [hydrated, state.lastPayment, totals.payable]);

  useEffect(() => {
    if (!failure) return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    failureRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "center",
    });
    failureRef.current?.focus({ preventScroll: true });
  }, [failure]);

  function updateAddressField(field: AddressField, value: string) {
    setAddressForm((current) => ({ ...current, [field]: value }));
  }

  function handleAddressBlur(field: AddressField) {
    setAddressTouched((current) => ({ ...current, [field]: true }));
  }

  function showAddressError(field: AddressField): boolean {
    return (attemptedAddressSave || Boolean(addressTouched[field])) && Boolean(addressErrors[field]);
  }

  function handleSaveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttemptedAddressSave(true);
    const errors = validateAddressForm(addressForm);
    const firstErrorField = Object.keys(errors)[0] as AddressField | undefined;
    if (firstErrorField) {
      document.getElementById(`address-${firstErrorField}`)?.focus();
      return;
    }

    addAddress({
      label: addressForm.label.trim() || "Home",
      fullName: addressForm.fullName.trim(),
      phone: addressForm.phone.trim(),
      line1: addressForm.line1.trim(),
      line2: addressForm.line2.trim(),
      city: addressForm.city.trim(),
      state: addressForm.state.trim(),
      pincode: addressForm.pincode.trim(),
    });
    setAddingAddress(false);
    setAddressForm(EMPTY_ADDRESS_FORM);
    setAddressTouched({});
    setAttemptedAddressSave(false);
    showToast("New address saved and selected.");
  }

  function handleCancelAddress() {
    setAddingAddress(false);
    setAddressForm(EMPTY_ADDRESS_FORM);
    setAddressTouched({});
    setAttemptedAddressSave(false);
  }

  function handleMethodChange(next: PaymentMethod) {
    if (next === "cod" && !codEligible) return;
    setMethod(next);
    setFailure(null);
  }

  function handleUpiApp(appId: UpiAppId) {
    setUpiApp(appId);
    setUpiId("");
    setUpiTouched(false);
    setFailure(null);
  }

  function handleUpiIdChange(value: string) {
    setUpiId(value);
    if (value.trim()) setUpiApp("");
    setFailure(null);
  }

  function handleBank(value: string, touched = true) {
    setBank(value);
    if (touched) setBankTouched(true);
    setFailure(null);
  }

  function handleSelectSavedCard(id: string) {
    setSavedCardId(id);
    setCardTouched({});
    setFailure(null);
  }

  function handleUseNewCard() {
    setSavedCardId("");
    window.setTimeout(() => cardNumberRef.current?.focus(), 30);
  }

  function updateCardField(field: keyof CardFormValues, value: string) {
    setCard((current) => ({ ...current, [field]: value }));
    setFailure(null);
  }

  function markCardTouched(field: keyof CardFormValues) {
    setCardTouched((current) => ({ ...current, [field]: true }));
  }

  function showCardError(field: keyof CardFormValues): boolean {
    return Boolean(cardTouched[field]) && Boolean(cardValidation.errors[field]);
  }

  function handleRetry() {
    setFailure(null);
    window.setTimeout(() => {
      if (method === "upi") upiInputRef.current?.focus();
      else if (method === "card" && !selectedSavedCard) cardNumberRef.current?.focus();
    }, 40);
  }

  let methodHint = "Pick a payment method to continue.";
  if (method === "upi") {
    if (upiIdNormalized) {
      methodHint = upiValid
        ? "UPI ID format looks good."
        : "Enter a valid UPI ID, like name@bank.";
    } else if (upiApp) {
      methodHint = "UPI app selected.";
    } else {
      methodHint = "Pick a UPI app or enter a UPI ID.";
    }
  } else if (method === "card") {
    if (selectedSavedCard) methodHint = "Saved card selected.";
    else if (cardValid) methodHint = `${cardValidation.network} card ready.`;
    else methodHint = "Fill in the card details to continue.";
  } else if (method === "netbanking") {
    methodHint = netbankingValid ? `Paying via ${bank}.` : "Pick a bank to continue.";
  } else if (method === "cod") {
    methodHint = codEligible
      ? "Pay cash when the order lands."
      : `COD is only for orders under ${formatINR(COD_LIMIT)}.`;
  }

  const payHint = processing
    ? "Talking to the mock bank…"
    : couponBlocks
      ? "Remove the coupon to continue."
      : !selectedAddress
        ? "Add a delivery address to continue."
        : methodValid
          ? "All set. Hit pay when ready."
          : methodHint;

  async function handlePay() {
    if (processingRef.current || !canPay || !selectedAddress) return;

    if (method === "cod" && !codEligible) return;
    if (method === "netbanking" && !netbankingValid) return;
    if (method === "card" && !cardValid) return;
    if (method === "upi" && !upiValid) return;

    processingRef.current = true;
    setProcessing(true);
    setFailure(null);

    let payment:
      | { method: "upi"; app?: UpiAppId; upiId?: string }
      | { method: "card"; network: string; last4: string }
      | { method: "netbanking"; bank: string }
      | { method: "cod" };

    if (method === "upi") {
      payment = upiIdNormalized
        ? { method: "upi", upiId: upiIdNormalized }
        : { method: "upi", app: upiApp as UpiAppId };
    } else if (method === "card") {
      payment = selectedSavedCard
        ? {
            method: "card",
            network: selectedSavedCard.network,
            last4: selectedSavedCard.last4,
          }
        : {
            method: "card",
            network: cardValidation.network as string,
            last4: cardValidation.last4,
          };
    } else if (method === "netbanking") {
      payment = { method: "netbanking", bank };
    } else {
      payment = { method: "cod" };
    }

    const addressPayload: AddressInput = {
      label: selectedAddress.label,
      fullName: selectedAddress.fullName,
      phone: selectedAddress.phone,
      line1: selectedAddress.line1,
      line2: selectedAddress.line2,
      city: selectedAddress.city,
      state: selectedAddress.state,
      pincode: selectedAddress.pincode,
    };

    const preference: PaymentPreference = { method };
    if (method === "upi" && upiApp && !upiIdNormalized) preference.upiApp = upiApp;
    if (method === "netbanking" && bank) preference.bank = bank;

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: state.bag.map((item) => ({
            productId: item.productId,
            variant: item.variant,
            quantity: item.quantity,
          })),
          couponCode: state.couponCode,
          address: addressPayload,
          deliverySlotId: slotId,
          payment,
        }),
      });

      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean; order?: Order; error?: string }
        | null;

      if (response.ok && data?.ok && data.order) {
        writeLastOrder(data.order);
        setLastPayment(preference);
        router.push(`/success?order=${encodeURIComponent(data.order.orderId)}`);
        return;
      }

      setFailure(
        data?.error ||
          "The mock payment did not go through. No money was taken. Please try again.",
      );
    } catch {
      setFailure(
        "We could not reach the mock payment server. Check your connection and try again.",
      );
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="page page--checkout">
        <div className="container">
          <div className="state-card" role="status" aria-live="polite">
            <Loader2 className="spin" size={30} aria-hidden="true" />
            <p className="kicker">OPENING CHECKOUT</p>
            <h3>Getting your bag ready…</h3>
          </div>
        </div>
      </div>
    );
  }

  if (totals.itemCount === 0) {
    return (
      <div className="page page--checkout">
        <div className="container">
          <div className="empty-state">
            <div className="empty-illustration" aria-hidden="true">
              <Wallet size={54} strokeWidth={1.8} />
              <span className="empty-zero">0</span>
            </div>
            <p className="kicker">NOTHING TO CHECK OUT</p>
            <h2>YOUR BAG IS EMPTY.</h2>
            <p className="empty-copy">
              Add a piece or two before heading to checkout. Your bag and totals will
              stay in sync when you come back.
            </p>
            <div className="empty-actions">
              <Link href="/" className="btn btn-primary btn-lg">
                Back to the rack
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/bag" className="text-btn">
                View bag
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page page--checkout">
      <div className="container">
        <div className="page-head">
          <Link href="/bag" className="back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to bag
          </Link>
          <div className="page-head-row">
            <div>
              <p className="kicker">STEP 03 / CHECKOUT &amp; PAYMENT</p>
              <h1 className="page-title">
                CHECKOUT. <span>NO DRAMA.</span>
              </h1>
            </div>
            <div className="mock-badge">
              <ShieldCheck size={17} aria-hidden="true" />
              100% MOCK · NO REAL MONEY
            </div>
          </div>
          <p className="page-sub">
            Pick an address, a delivery window and a payment method. Nothing is real
            here except your totals.
          </p>
        </div>

        {couponBlocks ? (
          <div className="inline-alert" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <strong>Coupon {state.couponCode} is not applied.</strong>
              <p>
                {totals.couponMessage} The amount below does not include this coupon.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => {
                removeCoupon();
                showToast("Coupon removed. Totals updated.");
              }}
            >
              Remove coupon
            </button>
          </div>
        ) : null}

        <div className="checkout-layout">
          <div className="checkout-form-col">
            {/* 01 — ADDRESS */}
            <section className="checkout-section" aria-labelledby="address-heading">
              <div className="checkout-section-head">
                <span className="step-num" aria-hidden="true">
                  01
                </span>
                <div>
                  <h2 id="address-heading">DELIVERY ADDRESS</h2>
                  <p>Saved on this device. Pick one or add a new mocked address.</p>
                </div>
              </div>

              {state.addresses.length > 0 ? (
                <div
                  className="choice-grid choice-grid--address"
                  role="radiogroup"
                  aria-label="Saved delivery addresses"
                >
                  {state.addresses.map((address) => {
                    const active = address.id === state.selectedAddressId;
                    return (
                      <label
                        key={address.id}
                        className={`choice-card address-card ${active ? "is-active" : ""}`}
                      >
                        <input
                          type="radio"
                          name="delivery-address"
                          value={address.id}
                          checked={active}
                          onChange={() => selectAddress(address.id)}
                        />
                        <span className="choice-radio" aria-hidden="true" />
                        <span className="address-card-body">
                          <span className="address-card-top">
                            <span className="address-label">{address.label}</span>
                            {active ? (
                              <span className="selected-tag">
                                <Check size={12} aria-hidden="true" />
                                SELECTED
                              </span>
                            ) : null}
                          </span>
                          <strong>{address.fullName}</strong>
                          <span>{address.line1}</span>
                          {address.line2 ? <span>{address.line2}</span> : null}
                          <span>
                            {address.city}, {address.state} — {address.pincode}
                          </span>
                          <span>+91 {address.phone}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : null}

              {addingAddress ? (
                <form className="address-form" onSubmit={handleSaveAddress} noValidate>
                  <p className="form-title">NEW ADDRESS (MOCKED)</p>
                  <div className="address-form-grid">
                    <div className="field">
                      <label htmlFor="address-fullName">Full name</label>
                      <input
                        id="address-fullName"
                        type="text"
                        value={addressForm.fullName}
                        onChange={(event: ChangeEvent<HTMLInputElement>) =>
                          updateAddressField("fullName", event.target.value)
                        }
                        onBlur={() => handleAddressBlur("fullName")}
                        autoComplete="name"
                        placeholder="Aarav Mehta"
                        aria-invalid={showAddressError("fullName")}
                        aria-describedby={
                          showAddressError("fullName") ? "address-fullName-error" : undefined
                        }
                      />
                      {showAddressError("fullName") ? (
                        <p className="field-error" id="address-fullName-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.fullName}
                        </p>
                      ) : null}
                    </div>

                    <div className="field">
                      <label htmlFor="address-phone">Mobile number</label>
                      <div className="prefix-input">
                        <span aria-hidden="true">+91</span>
                        <input
                          id="address-phone"
                          type="tel"
                          inputMode="numeric"
                          value={addressForm.phone}
                          onChange={(event) =>
                            updateAddressField("phone", digitsOnly(event.target.value).slice(0, 10))
                          }
                          onBlur={() => handleAddressBlur("phone")}
                          autoComplete="tel-national"
                          placeholder="98765 43210"
                          aria-invalid={showAddressError("phone")}
                          aria-describedby={
                            showAddressError("phone") ? "address-phone-error" : undefined
                          }
                        />
                      </div>
                      {showAddressError("phone") ? (
                        <p className="field-error" id="address-phone-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.phone}
                        </p>
                      ) : null}
                    </div>

                    <div className="field field--full">
                      <label htmlFor="address-line1">Flat / house no. and street</label>
                      <input
                        id="address-line1"
                        type="text"
                        value={addressForm.line1}
                        onChange={(event) => updateAddressField("line1", event.target.value)}
                        onBlur={() => handleAddressBlur("line1")}
                        autoComplete="address-line1"
                        placeholder="42, Lane No. 9, Bandra West"
                        aria-invalid={showAddressError("line1")}
                        aria-describedby={
                          showAddressError("line1") ? "address-line1-error" : undefined
                        }
                      />
                      {showAddressError("line1") ? (
                        <p className="field-error" id="address-line1-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.line1}
                        </p>
                      ) : null}
                    </div>

                    <div className="field field--full">
                      <label htmlFor="address-line2">Landmark / area (optional)</label>
                      <input
                        id="address-line2"
                        type="text"
                        value={addressForm.line2}
                        onChange={(event) => updateAddressField("line2", event.target.value)}
                        autoComplete="address-line2"
                        placeholder="Near the old chai tapri"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="address-city">City</label>
                      <input
                        id="address-city"
                        type="text"
                        value={addressForm.city}
                        onChange={(event) => updateAddressField("city", event.target.value)}
                        onBlur={() => handleAddressBlur("city")}
                        autoComplete="address-level2"
                        placeholder="Mumbai"
                        aria-invalid={showAddressError("city")}
                        aria-describedby={
                          showAddressError("city") ? "address-city-error" : undefined
                        }
                      />
                      {showAddressError("city") ? (
                        <p className="field-error" id="address-city-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.city}
                        </p>
                      ) : null}
                    </div>

                    <div className="field">
                      <label htmlFor="address-state">State</label>
                      <input
                        id="address-state"
                        type="text"
                        value={addressForm.state}
                        onChange={(event) => updateAddressField("state", event.target.value)}
                        onBlur={() => handleAddressBlur("state")}
                        autoComplete="address-level1"
                        placeholder="Maharashtra"
                        aria-invalid={showAddressError("state")}
                        aria-describedby={
                          showAddressError("state") ? "address-state-error" : undefined
                        }
                      />
                      {showAddressError("state") ? (
                        <p className="field-error" id="address-state-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.state}
                        </p>
                      ) : null}
                    </div>

                    <div className="field">
                      <label htmlFor="address-pincode">PIN code</label>
                      <input
                        id="address-pincode"
                        type="text"
                        inputMode="numeric"
                        value={addressForm.pincode}
                        onChange={(event) =>
                          updateAddressField("pincode", digitsOnly(event.target.value).slice(0, 6))
                        }
                        onBlur={() => handleAddressBlur("pincode")}
                        autoComplete="postal-code"
                        placeholder="400050"
                        aria-invalid={showAddressError("pincode")}
                        aria-describedby={
                          showAddressError("pincode") ? "address-pincode-error" : undefined
                        }
                      />
                      {showAddressError("pincode") ? (
                        <p className="field-error" id="address-pincode-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {addressErrors.pincode}
                        </p>
                      ) : null}
                    </div>

                    <div className="field">
                      <label htmlFor="address-label">Save as (optional)</label>
                      <input
                        id="address-label"
                        type="text"
                        value={addressForm.label}
                        onChange={(event) => updateAddressField("label", event.target.value)}
                        maxLength={20}
                        placeholder="Home, Work, Hostel"
                      />
                    </div>
                  </div>
                  <div className="address-form-actions">
                    <button type="submit" className="btn btn-primary">
                      Save address
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={handleCancelAddress}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost add-address-btn"
                  onClick={() => setAddingAddress(true)}
                >
                  <Plus size={17} aria-hidden="true" />
                  Add a new address
                </button>
              )}
            </section>

            {/* 02 — DELIVERY SLOT */}
            <section className="checkout-section" aria-labelledby="slot-heading">
              <div className="checkout-section-head">
                <span className="step-num" aria-hidden="true">
                  02
                </span>
                <div>
                  <h2 id="slot-heading">DELIVERY SLOT</h2>
                  <p>Mock windows for tomorrow and the day after, in IST.</p>
                </div>
              </div>

              <div
                className="choice-grid choice-grid--slots"
                role="radiogroup"
                aria-label="Delivery slot"
              >
                {slots.map((slot) => {
                  const active = slot.id === slotId;
                  return (
                    <label
                      key={slot.id}
                      className={`choice-card slot-card ${active ? "is-active" : ""}`}
                    >
                      <input
                        type="radio"
                        name="delivery-slot"
                        value={slot.id}
                        checked={active}
                        onChange={() => setSlotId(slot.id)}
                      />
                      <span className="choice-radio" aria-hidden="true" />
                      <Truck size={18} aria-hidden="true" />
                      <span className="slot-card-copy">
                        <strong>{slot.dayLabel}</strong>
                        <span>{slot.window}</span>
                      </span>
                      {active ? (
                        <span className="selected-tag">
                          <Check size={12} aria-hidden="true" />
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </section>

            {/* 03 — PAYMENT */}
            <section className="checkout-section" aria-labelledby="payment-heading">
              <div className="checkout-section-head">
                <span className="step-num" aria-hidden="true">
                  03
                </span>
                <div>
                  <h2 id="payment-heading">PAYMENT METHOD</h2>
                  <p>Everything is mocked. Do not enter a real card or UPI details.</p>
                </div>
              </div>

              {failure ? (
                <div className="pay-failure" role="alert" tabIndex={-1} ref={failureRef}>
                  <span className="pay-failure-icon" aria-hidden="true">
                    <XCircle size={30} />
                  </span>
                  <div className="pay-failure-copy">
                    <p className="kicker">PAYMENT DROPPED</p>
                    <h3>That payment did not go through.</h3>
                    <p>{failure}</p>
                    <p className="pay-failure-note">
                      This is a mock payment. Change the details or retry — nothing was charged.
                    </p>
                  </div>
                  <button type="button" className="btn btn-dark btn-sm" onClick={handleRetry}>
                    <RotateCcw size={15} aria-hidden="true" />
                    Retry payment
                  </button>
                </div>
              ) : null}

              <fieldset className="pay-methods">
                <legend className="sr-only">Choose a payment method</legend>
                {PAYMENT_OPTIONS.map((option) => {
                  const active = method === option.id;
                  const disabled = option.id === "cod" && !codEligible;
                  const Icon = option.icon;
                  return (
                    <label
                      key={option.id}
                      className={`pay-tab ${active ? "is-active" : ""} ${
                        disabled ? "is-disabled" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment-method"
                        value={option.id}
                        checked={active}
                        disabled={disabled}
                        onChange={() => handleMethodChange(option.id)}
                      />
                      <span className="pay-tab-icon" aria-hidden="true">
                        <Icon size={19} />
                      </span>
                      <span className="pay-tab-copy">
                        <strong>{option.label}</strong>
                        <span>{disabled ? `Needs total under ${formatINR(COD_LIMIT)}` : option.sub}</span>
                      </span>
                      {active ? (
                        <span className="pay-tab-check" aria-hidden="true">
                          <Check size={13} />
                        </span>
                      ) : null}
                    </label>
                  );
                })}
              </fieldset>

              <div className="payment-panel" role="region" aria-label="Payment details">
                {method === "upi" ? (
                  <>
                    <p className="panel-intro">
                      Pick a UPI app or enter any UPI ID. <strong>Tip:</strong> use{" "}
                      <code>fail@upi</code> to see the mock failure path, and{" "}
                      <code>demo@upi</code> for success.
                    </p>
                    <div className="upi-apps" role="group" aria-label="UPI apps">
                      {UPI_APPS.map((app) => {
                        const active = upiApp === app.id && !upiId.trim();
                        return (
                          <button
                            key={app.id}
                            type="button"
                            className={`upi-app upi-app--${app.id} ${active ? "is-active" : ""}`}
                            aria-pressed={active}
                            onClick={() => handleUpiApp(app.id)}
                          >
                            <span className="app-mark" aria-hidden="true">
                              {app.mark}
                            </span>
                            <span className="upi-app-name">{app.name}</span>
                            {active ? <Check size={15} aria-hidden="true" /> : null}
                          </button>
                        );
                      })}
                    </div>

                    <div className="or-divider">
                      <span>or pay by UPI ID</span>
                    </div>

                    <div className="field">
                      <label htmlFor="upi-id">UPI ID</label>
                      <input
                        ref={upiInputRef}
                        id="upi-id"
                        type="text"
                        value={upiId}
                        onChange={(event) => handleUpiIdChange(event.target.value)}
                        onBlur={() => setUpiTouched(true)}
                        placeholder="yourname@bank"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        inputMode="email"
                        aria-invalid={upiShowError}
                        aria-describedby={upiShowError ? "upi-id-error" : "upi-id-hint"}
                      />
                      {upiShowError ? (
                        <p className="field-error" id="upi-id-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          {upiId.trim()
                            ? "That UPI ID does not look right. Use a format like name@bank."
                            : "Pick a UPI app or enter a UPI ID."}
                        </p>
                      ) : (
                        <p className="field-hint" id="upi-id-hint">
                          Format: name@bank. Nothing is sent to a real UPI network.
                        </p>
                      )}
                    </div>
                  </>
                ) : null}

                {method === "card" ? (
                  selectedSavedCard ? (
                    <div className="selected-saved-card">
                      <div>
                        <p className="kicker">SAVED CARD · DEMO ONLY</p>
                        <strong>
                          {selectedSavedCard.network} •••• {selectedSavedCard.last4}
                        </strong>
                        <span>
                          {selectedSavedCard.name} · Expires {selectedSavedCard.expiry}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={handleUseNewCard}
                      >
                        Use a different card
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="saved-cards">
                        <p className="field-label">Saved cards (masked demo cards)</p>
                        <div className="saved-card-list">
                          {SAVED_CARDS.map((savedCard) => (
                            <button
                              key={savedCard.id}
                              type="button"
                              className={`saved-card-chip saved-card-chip--${savedCard.network.toLowerCase()}`}
                              aria-label={`Use saved ${savedCard.network} card ending ${savedCard.last4}`}
                              onClick={() => handleSelectSavedCard(savedCard.id)}
                            >
                              <span className="saved-network">{savedCard.network}</span>
                              <span className="saved-mask">•••• {savedCard.last4}</span>
                              <span className="saved-name">{savedCard.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="card-form-grid">
                        <div className="field field--full">
                          <label htmlFor="card-number">Card number</label>
                          <div className="card-number-wrap">
                            <input
                              ref={cardNumberRef}
                              id="card-number"
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              value={card.number}
                              onChange={(event) =>
                                updateCardField("number", formatCardNumberInput(event.target.value))
                              }
                              onBlur={() => markCardTouched("number")}
                              placeholder="1234 5678 9012 3456"
                              maxLength={19}
                              aria-invalid={showCardError("number")}
                              aria-describedby={
                                showCardError("number") ? "card-number-error" : "card-number-hint"
                              }
                            />
                            <span
                              className={`card-network-badge ${
                                cardValidation.network ? "is-visible" : ""
                              }`}
                              aria-hidden="true"
                            >
                              {cardValidation.network ?? "CARD"}
                            </span>
                          </div>
                          {showCardError("number") ? (
                            <p className="field-error" id="card-number-error" role="alert">
                              <AlertCircle size={14} aria-hidden="true" />
                              {cardValidation.errors.number}
                            </p>
                          ) : (
                            <p className="field-hint" id="card-number-hint">
                              We detect Visa, Mastercard and RuPay. Pinky promise: nothing is saved.
                            </p>
                          )}
                        </div>

                        <div className="field field--full">
                          <label htmlFor="card-name">Name on card</label>
                          <input
                            id="card-name"
                            type="text"
                            autoComplete="off"
                            value={card.name}
                            onChange={(event) =>
                              updateCardField("name", event.target.value.toUpperCase())
                            }
                            onBlur={() => markCardTouched("name")}
                            placeholder="AARAV MEHTA"
                            maxLength={40}
                            aria-invalid={showCardError("name")}
                            aria-describedby={
                              showCardError("name") ? "card-name-error" : undefined
                            }
                          />
                          {showCardError("name") ? (
                            <p className="field-error" id="card-name-error" role="alert">
                              <AlertCircle size={14} aria-hidden="true" />
                              {cardValidation.errors.name}
                            </p>
                          ) : null}
                        </div>

                        <div className="field">
                          <label htmlFor="card-expiry">Expiry (MM/YY)</label>
                          <input
                            id="card-expiry"
                            type="text"
                            inputMode="numeric"
                            autoComplete="off"
                            value={card.expiry}
                            onChange={(event) =>
                              updateCardField("expiry", formatExpiryInput(event.target.value))
                            }
                            onBlur={() => markCardTouched("expiry")}
                            placeholder="MM/YY"
                            maxLength={5}
                            aria-invalid={showCardError("expiry")}
                            aria-describedby={
                              showCardError("expiry") ? "card-expiry-error" : undefined
                            }
                          />
                          {showCardError("expiry") ? (
                            <p className="field-error" id="card-expiry-error" role="alert">
                              <AlertCircle size={14} aria-hidden="true" />
                              {cardValidation.errors.expiry}
                            </p>
                          ) : null}
                        </div>

                        <div className="field">
                          <label htmlFor="card-cvv">CVV</label>
                          <input
                            id="card-cvv"
                            type="password"
                            inputMode="numeric"
                            autoComplete="off"
                            value={card.cvv}
                            onChange={(event) =>
                              updateCardField("cvv", digitsOnly(event.target.value).slice(0, 3))
                            }
                            onBlur={() => markCardTouched("cvv")}
                            placeholder="•••"
                            maxLength={3}
                            aria-invalid={showCardError("cvv")}
                            aria-describedby={
                              showCardError("cvv") ? "card-cvv-error" : "card-cvv-hint"
                            }
                          />
                          {showCardError("cvv") ? (
                            <p className="field-error" id="card-cvv-error" role="alert">
                              <AlertCircle size={14} aria-hidden="true" />
                              {cardValidation.errors.cvv}
                            </p>
                          ) : (
                            <p className="field-hint" id="card-cvv-hint">
                              3 digits on the back.
                            </p>
                          )}
                        </div>
                      </div>

                      <p className="demo-hint">
                        <strong>Mock cards only.</strong> Visa {TEST_CARDS.Visa} · Mastercard{" "}
                        {TEST_CARDS.Mastercard} · RuPay {TEST_CARDS.RuPay}. Use any future
                        MM/YY and a 3-digit CVV. No card details are sent to a real network.
                      </p>
                    </>
                  )
                ) : null}

                {method === "netbanking" ? (
                  <>
                    <p className="panel-intro">
                      Popular banks as quick picks, or choose any bank from the full list.
                    </p>
                    <div className="bank-chips" role="group" aria-label="Popular banks">
                      {POPULAR_BANKS.map((bankName) => {
                        const active = bank === bankName;
                        return (
                          <button
                            key={bankName}
                            type="button"
                            className={`bank-chip ${active ? "is-active" : ""}`}
                            aria-pressed={active}
                            onClick={() => handleBank(bankName)}
                          >
                            {active ? <Check size={14} aria-hidden="true" /> : null}
                            {bankName}
                          </button>
                        );
                      })}
                    </div>

                    <div className="field">
                      <label htmlFor="all-banks">All banks</label>
                      <select
                        id="all-banks"
                        value={bank && BANKS.includes(bank) ? bank : ""}
                        onChange={(event) => handleBank(event.target.value)}
                        onBlur={() => setBankTouched(true)}
                        aria-invalid={Boolean(bankTouched && !netbankingValid)}
                        aria-describedby={
                          bankTouched && !netbankingValid ? "all-banks-error" : "all-banks-hint"
                        }
                      >
                        <option value="">Choose a bank</option>
                        {BANKS.map((bankName) => (
                          <option key={bankName} value={bankName}>
                            {bankName}
                          </option>
                        ))}
                      </select>
                      {bankTouched && !netbankingValid ? (
                        <p className="field-error" id="all-banks-error" role="alert">
                          <AlertCircle size={14} aria-hidden="true" />
                          Pick a bank to continue.
                        </p>
                      ) : (
                        <p className="field-hint" id="all-banks-hint">
                          Net banking is mocked. No bank login is opened.
                        </p>
                      )}
                    </div>
                  </>
                ) : null}

                {method === "cod" ? (
                  <div className={`cod-panel ${codEligible ? "" : "is-blocked"}`}>
                    {codEligible ? (
                      <>
                        <Wallet size={22} aria-hidden="true" />
                        <div>
                          <strong>Pay cash when it lands.</strong>
                          <p>
                            Keep <strong>{formatINR(totals.payable)}</strong> ready. COD is
                            available only for orders under {formatINR(COD_LIMIT)}.
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={22} aria-hidden="true" />
                        <div>
                          <strong>Cash on delivery is not available for this order.</strong>
                          <p>
                            COD is only for orders under {formatINR(COD_LIMIT)}. Your total is{" "}
                            {formatINR(totals.payable)} — pay online to continue.
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            </section>
          </div>

          {/* ORDER SUMMARY — sticky bottom on mobile, sticky side panel on desktop */}
          <aside
            className={`checkout-summary ${summaryOpen ? "is-open" : ""}`}
            aria-label="Order summary"
          >
            <div className="summary-head">
              <div>
                <p className="kicker">ORDER SUMMARY</p>
                <h2>
                  {totals.itemCount} {totals.itemCount === 1 ? "piece" : "pieces"} in bag
                </h2>
              </div>
              <button
                type="button"
                className="summary-toggle"
                aria-expanded={summaryOpen}
                aria-controls="checkout-summary-details"
                onClick={() => setSummaryOpen((open) => !open)}
              >
                {summaryOpen ? "Hide details" : "View details"}
                <ChevronUp
                  size={16}
                  aria-hidden="true"
                  className={`chevron ${summaryOpen ? "is-open" : ""}`}
                />
              </button>
            </div>

            <div className="summary-details" id="checkout-summary-details">
              <ul className="checkout-items">
                {totals.lineItems.map((item) => (
                  <li key={item.key}>
                    <img src={item.product.image} alt="" loading="lazy" decoding="async" />
                    <div>
                      <strong>{item.product.name}</strong>
                      <span>
                        {item.variant} · Qty {item.quantity}
                      </span>
                    </div>
                    <span className="checkout-item-price">{formatINR(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>

              {totals.totalSavings > 0 ? (
                <p className="saving-callout">
                  You&apos;re saving <strong>{formatINR(totals.totalSavings)}</strong>
                </p>
              ) : null}

              <dl className="breakdown">
                <div>
                  <dt>Total MRP</dt>
                  <dd>{formatINR(totals.totalMrp)}</dd>
                </div>
                <div className="is-discount">
                  <dt>Product discount</dt>
                  <dd>−{formatINR(totals.productDiscount)}</dd>
                </div>
                <div className="is-discount">
                  <dt>
                    Coupon discount
                    {state.couponCode ? (
                      <span className="breakdown-code"> ({state.couponCode})</span>
                    ) : null}
                  </dt>
                  <dd>
                    {totals.couponDiscount > 0
                      ? `−${formatINR(totals.couponDiscount)}`
                      : formatINR(0)}
                  </dd>
                </div>
                <div>
                  <dt>Delivery fee</dt>
                  <dd>
                    {totals.deliveryFee === 0 ? (
                      <span className="free-tag">FREE</span>
                    ) : (
                      formatINR(totals.deliveryFee)
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="summary-total-row">
              <span>Total payable</span>
              <strong>{formatINR(totals.payable)}</strong>
            </div>

            <p className="pay-hint" aria-live="polite">
              {payHint}
            </p>

            <button
              type="button"
              className="btn btn-primary btn-lg btn-block pay-btn"
              onClick={handlePay}
              disabled={!canPay}
              aria-busy={processing}
            >
              {processing ? (
                <>
                  <Loader2 className="spin" size={19} aria-hidden="true" />
                  Processing…
                </>
              ) : (
                <>
                  <Lock size={18} aria-hidden="true" />
                  Pay {formatINR(totals.payable)}
                </>
              )}
            </button>

            <p className="summary-secure">
              <ShieldCheck size={15} aria-hidden="true" />
              100% mock checkout · no real money moves
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
