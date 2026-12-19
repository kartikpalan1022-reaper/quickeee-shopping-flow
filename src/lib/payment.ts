import type { UpiAppId } from "@/lib/types";

export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/;

export const UPI_APPS: { id: UpiAppId; name: string; mark: string }[] = [
  { id: "gpay", name: "Google Pay", mark: "G" },
  { id: "phonepe", name: "PhonePe", mark: "Pe" },
  { id: "paytm", name: "Paytm", mark: "P" },
];

export const POPULAR_BANKS = [
  "HDFC Bank",
  "ICICI Bank",
  "State Bank of India",
  "Axis Bank",
  "Kotak Mahindra Bank",
];

export const BANKS = [
  ...POPULAR_BANKS,
  "Punjab National Bank",
  "Bank of Baroda",
  "Canara Bank",
  "IndusInd Bank",
  "IDFC FIRST Bank",
  "Yes Bank",
  "Union Bank of India",
  "Bank of Maharashtra",
  "Federal Bank",
  "RBL Bank",
];

export type CardNetwork = "Visa" | "Mastercard" | "RuPay";

export const CARD_NETWORKS: CardNetwork[] = ["Visa", "Mastercard", "RuPay"];

export const SAVED_CARDS = [
  {
    id: "demo-visa",
    network: "Visa" as CardNetwork,
    last4: "4242",
    name: "AARAV MEHTA",
    expiry: "12/34",
  },
  {
    id: "demo-mc",
    network: "Mastercard" as CardNetwork,
    last4: "4444",
    name: "AARAV MEHTA",
    expiry: "08/35",
  },
];

export const TEST_CARDS = {
  Visa: "4242 4242 4242 4242",
  Mastercard: "5555 5555 5555 4444",
  RuPay: "6521 5678 9012 3453",
};

export function isValidUpiId(value: string): boolean {
  return UPI_ID_REGEX.test(value.trim());
}

export function maskUpiId(value: string): string {
  const [handle, bank] = value.trim().split("@");
  if (!bank || !handle) return value.trim();
  return `${handle.slice(0, 1)}•••@${bank}`;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function formatCardNumberInput(value: string): string {
  return digitsOnly(value).slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function formatExpiryInput(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function luhnCheck(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}

export function detectCardNetwork(cardNumber: string): CardNetwork | null {
  const digits = digitsOnly(cardNumber);
  if (digits.length < 4) return null;

  if (digits.startsWith("4")) return "Visa";

  const firstTwo = Number(digits.slice(0, 2));
  const firstFour = Number(digits.slice(0, 4));
  if ((firstTwo >= 51 && firstTwo <= 55) || (firstFour >= 2221 && firstFour <= 2720)) {
    return "Mastercard";
  }

  if (/^(60|65|81|82)/.test(digits) || digits.startsWith("508")) return "RuPay";

  return null;
}

export function isExpiryValid(value: string, now: Date = new Date()): boolean {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const nowMonth = now.getMonth() + 1;
  const nowYear = now.getFullYear();
  return year > nowYear || (year === nowYear && month >= nowMonth);
}

export interface CardFormValues {
  name: string;
  number: string;
  expiry: string;
  cvv: string;
}

export interface CardValidation {
  valid: boolean;
  network: CardNetwork | null;
  last4: string;
  errors: Partial<Record<keyof CardFormValues, string>>;
}

/** Validates the mocked card form. No card number ever leaves this function. */
export function validateCardForm(
  values: CardFormValues,
  now: Date = new Date(),
): CardValidation {
  const errors: Partial<Record<keyof CardFormValues, string>> = {};
  const digits = digitsOnly(values.number);
  const network = detectCardNetwork(digits);
  const last4 = digits.slice(-4);

  const name = values.name.trim();
  if (name.length < 2 || !/^[a-zA-Z .'-]+$/.test(name)) {
    errors.name = "Enter the name printed on the card.";
  }

  if (digits.length === 0) {
    errors.number = "Enter your 16-digit card number.";
  } else if (digits.length !== 16) {
    errors.number = "A card number needs 16 digits.";
  } else if (!network) {
    errors.number = "Use a Visa, Mastercard or RuPay card.";
  } else if (!luhnCheck(digits)) {
    errors.number = "This card number looks wrong. Check the digits.";
  }

  if (!values.expiry) {
    errors.expiry = "Enter the expiry as MM/YY.";
  } else if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(values.expiry)) {
    errors.expiry = "Use the MM/YY format.";
  } else if (!isExpiryValid(values.expiry, now)) {
    errors.expiry = "That card has expired.";
  }

  if (!/^\d{3}$/.test(values.cvv)) {
    errors.cvv = "CVV must be 3 digits.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    network,
    last4,
    errors,
  };
}

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case "upi":
      return "UPI";
    case "card":
      return "Card";
    case "netbanking":
      return "Net Banking";
    case "cod":
      return "Cash on Delivery";
    default:
      return method;
  }
}
