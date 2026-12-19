"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import { bagKey, calculateTotals, MAX_QTY, PRODUCTS } from "@/lib/pricing";
import type {
  Address,
  AddressInput,
  BagItem,
  PaymentMethod,
  PaymentPreference,
  Totals,
  UpiAppId,
} from "@/lib/types";

export const STORAGE_KEY = "gully-gravity-store-v1";

export const DEFAULT_ADDRESSES: Address[] = [
  {
    id: "addr-home",
    label: "Home",
    fullName: "Aarav Mehta",
    phone: "9876543210",
    line1: "42, Lane No. 9, Bandra West",
    line2: "Near the old chai tapri",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400050",
  },
  {
    id: "addr-work",
    label: "Work",
    fullName: "Aarav Mehta",
    phone: "9876543210",
    line1: "14th Floor, One BKC, G Block",
    line2: "Bandra Kurla Complex",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400051",
  },
];

interface PersistedState {
  bag: BagItem[];
  wishlist: string[];
  couponCode: string | null;
  addresses: Address[];
  selectedAddressId: string;
  lastPayment: PaymentPreference | null;
}

interface StoreState extends PersistedState {
  hydrated: boolean;
}

interface UndoState {
  item: BagItem;
  index: number;
}

type StoreAction =
  | { type: "hydrate"; payload: PersistedState }
  | { type: "add"; item: BagItem }
  | { type: "setQty"; key: string; quantity: number }
  | { type: "changeVariant"; key: string; variant: string }
  | { type: "remove"; key: string }
  | { type: "restore"; item: BagItem; index: number }
  | { type: "moveToWishlist"; key: string }
  | { type: "toggleWishlist"; productId: string }
  | { type: "applyCoupon"; code: string }
  | { type: "removeCoupon" }
  | { type: "clearAfterOrder" }
  | { type: "addAddress"; address: Address }
  | { type: "selectAddress"; id: string }
  | { type: "setLastPayment"; pref: PaymentPreference };

const EMPTY_PERSISTED: PersistedState = {
  bag: [],
  wishlist: [],
  couponCode: null,
  addresses: DEFAULT_ADDRESSES,
  selectedAddressId: DEFAULT_ADDRESSES[0].id,
  lastPayment: null,
};

const INITIAL_STATE: StoreState = { ...EMPTY_PERSISTED, hydrated: false };

const PAYMENT_METHODS: PaymentMethod[] = ["upi", "card", "netbanking", "cod"];
const UPI_APP_IDS: UpiAppId[] = ["gpay", "phonepe", "paytm"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isAddress(value: unknown): value is Address {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.fullName) &&
    isNonEmptyString(value.phone) &&
    isNonEmptyString(value.line1) &&
    typeof value.line2 === "string" &&
    isNonEmptyString(value.city) &&
    isNonEmptyString(value.state) &&
    isNonEmptyString(value.pincode)
  );
}

function sanitizeBag(value: unknown): BagItem[] {
  if (!Array.isArray(value)) return [];
  const result: BagItem[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) continue;
    if (typeof raw.productId !== "string" || typeof raw.variant !== "string") continue;
    const product = PRODUCTS.find((item) => item.id === raw.productId);
    if (!product || !product.variants.includes(raw.variant)) continue;
    if (typeof raw.quantity !== "number" || !Number.isFinite(raw.quantity)) continue;
    const quantity = Math.min(MAX_QTY, Math.max(1, Math.floor(raw.quantity)));
    const existing = result.find(
      (item) => item.productId === raw.productId && item.variant === raw.variant,
    );
    if (existing) existing.quantity = Math.min(MAX_QTY, existing.quantity + quantity);
    else result.push({ productId: raw.productId, variant: raw.variant, quantity });
  }
  return result;
}

function sanitizePaymentPreference(value: unknown): PaymentPreference | null {
  if (!isRecord(value)) return null;
  if (!PAYMENT_METHODS.includes(value.method as PaymentMethod)) return null;
  const pref: PaymentPreference = { method: value.method as PaymentMethod };
  if (UPI_APP_IDS.includes(value.upiApp as UpiAppId)) pref.upiApp = value.upiApp as UpiAppId;
  if (isNonEmptyString(value.bank)) pref.bank = value.bank;
  return pref;
}

function loadPersistedState(): PersistedState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;

    const storedAddresses = Array.isArray(parsed.addresses)
      ? parsed.addresses.filter(isAddress)
      : [];
    const addresses = storedAddresses.length > 0 ? storedAddresses : DEFAULT_ADDRESSES;
    const selectedAddressId =
      typeof parsed.selectedAddressId === "string" &&
      addresses.some((address) => address.id === parsed.selectedAddressId)
        ? parsed.selectedAddressId
        : addresses[0].id;

    return {
      bag: sanitizeBag(parsed.bag),
      wishlist: Array.isArray(parsed.wishlist)
        ? parsed.wishlist.filter(
            (id): id is string =>
              typeof id === "string" && PRODUCTS.some((product) => product.id === id),
          )
        : [],
      couponCode: isNonEmptyString(parsed.couponCode)
        ? parsed.couponCode.trim().toUpperCase()
        : null,
      addresses,
      selectedAddressId,
      lastPayment: sanitizePaymentPreference(parsed.lastPayment),
    };
  } catch {
    return null;
  }
}

function mergeIntoBag(bag: BagItem[], incoming: BagItem): BagItem[] {
  const key = bagKey(incoming.productId, incoming.variant);
  const exists = bag.some((item) => bagKey(item.productId, item.variant) === key);
  if (!exists) {
    return [
      ...bag,
      { ...incoming, quantity: Math.min(MAX_QTY, Math.max(1, incoming.quantity)) },
    ];
  }
  return bag.map((item) =>
    bagKey(item.productId, item.variant) === key
      ? { ...item, quantity: Math.min(MAX_QTY, item.quantity + incoming.quantity) }
      : item,
  );
}

function storeReducer(state: StoreState, action: StoreAction): StoreState {
  switch (action.type) {
    case "hydrate":
      return { ...action.payload, hydrated: true };

    case "add":
      return { ...state, bag: mergeIntoBag(state.bag, action.item) };

    case "setQty": {
      const quantity = Math.min(MAX_QTY, Math.max(1, Math.floor(action.quantity)));
      return {
        ...state,
        bag: state.bag.map((item) =>
          bagKey(item.productId, item.variant) === action.key ? { ...item, quantity } : item,
        ),
      };
    }

    case "changeVariant": {
      const index = state.bag.findIndex(
        (item) => bagKey(item.productId, item.variant) === action.key,
      );
      if (index === -1) return state;
      const item = state.bag[index];
      if (item.variant === action.variant) return state;

      const targetKey = bagKey(item.productId, action.variant);
      const targetIndex = state.bag.findIndex(
        (other) => bagKey(other.productId, other.variant) === targetKey,
      );

      if (targetIndex !== -1 && targetIndex !== index) {
        return {
          ...state,
          bag: state.bag
            .map((other, i) =>
              i === targetIndex
                ? {
                    ...other,
                    quantity: Math.min(MAX_QTY, other.quantity + item.quantity),
                  }
                : other,
            )
            .filter((_, i) => i !== index),
        };
      }

      return {
        ...state,
        bag: state.bag.map((other, i) =>
          i === index ? { ...other, variant: action.variant } : other,
        ),
      };
    }

    case "remove": {
      return {
        ...state,
        bag: state.bag.filter((item) => bagKey(item.productId, item.variant) !== action.key),
      };
    }

    case "restore": {
      const key = bagKey(action.item.productId, action.item.variant);
      const existing = state.bag.findIndex(
        (item) => bagKey(item.productId, item.variant) === key,
      );
      if (existing !== -1) {
        return {
          ...state,
          bag: state.bag.map((item, i) =>
            i === existing
              ? {
                  ...item,
                  quantity: Math.min(MAX_QTY, item.quantity + action.item.quantity),
                }
              : item,
          ),
        };
      }
      const next = [...state.bag];
      next.splice(Math.min(Math.max(action.index, 0), next.length), 0, action.item);
      return { ...state, bag: next };
    }

    case "moveToWishlist": {
      const item = state.bag.find(
        (entry) => bagKey(entry.productId, entry.variant) === action.key,
      );
      if (!item) return state;
      return {
        ...state,
        bag: state.bag.filter(
          (entry) => bagKey(entry.productId, entry.variant) !== action.key,
        ),
        wishlist: state.wishlist.includes(item.productId)
          ? state.wishlist
          : [...state.wishlist, item.productId],
      };
    }

    case "toggleWishlist":
      return {
        ...state,
        wishlist: state.wishlist.includes(action.productId)
          ? state.wishlist.filter((id) => id !== action.productId)
          : [...state.wishlist, action.productId],
      };

    case "applyCoupon":
      return { ...state, couponCode: action.code.trim().toUpperCase() };

    case "removeCoupon":
      return { ...state, couponCode: null };

    case "clearAfterOrder":
      return { ...state, bag: [], couponCode: null };

    case "addAddress":
      return {
        ...state,
        addresses: [...state.addresses, action.address],
        selectedAddressId: action.address.id,
      };

    case "selectAddress":
      return state.addresses.some((address) => address.id === action.id)
        ? { ...state, selectedAddressId: action.id }
        : state;

    case "setLastPayment":
      return { ...state, lastPayment: action.pref };

    default:
      return state;
  }
}

interface StoreContextValue {
  state: StoreState;
  hydrated: boolean;
  totals: Totals;
  bagCount: number;
  undo: UndoState | null;
  addToBag: (productId: string, variant: string, quantity?: number) => void;
  updateQuantity: (key: string, quantity: number) => void;
  changeVariant: (key: string, variant: string) => void;
  removeItem: (key: string) => void;
  undoRemove: () => void;
  dismissUndo: () => void;
  moveToWishlist: (key: string) => void;
  toggleWishlist: (productId: string) => void;
  applyCoupon: (code: string) => void;
  removeCoupon: () => void;
  clearAfterOrder: () => void;
  addAddress: (input: AddressInput) => string;
  selectAddress: (id: string) => void;
  setLastPayment: (pref: PaymentPreference) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(storeReducer, INITIAL_STATE);
  const [undo, setUndo] = useState<UndoState | null>(null);

  useEffect(() => {
    const loaded = loadPersistedState();
    dispatch({ type: "hydrate", payload: loaded ?? EMPTY_PERSISTED });
  }, []);

  useEffect(() => {
    if (!state.hydrated) return;
    const payload: PersistedState = {
      bag: state.bag,
      wishlist: state.wishlist,
      couponCode: state.couponCode,
      addresses: state.addresses,
      selectedAddressId: state.selectedAddressId,
      lastPayment: state.lastPayment,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage can be full or blocked. The app keeps working for this visit.
    }
  }, [
    state.hydrated,
    state.bag,
    state.wishlist,
    state.couponCode,
    state.addresses,
    state.selectedAddressId,
    state.lastPayment,
  ]);

  const totals = useMemo(
    () => calculateTotals(state.bag, PRODUCTS, state.couponCode),
    [state.bag, state.couponCode],
  );

  const bagCount = useMemo(
    () => state.bag.reduce((sum, item) => sum + item.quantity, 0),
    [state.bag],
  );

  const addToBag = useCallback((productId: string, variant: string, quantity = 1) => {
    dispatch({ type: "add", item: { productId, variant, quantity } });
  }, []);

  const updateQuantity = useCallback((key: string, quantity: number) => {
    dispatch({ type: "setQty", key, quantity });
  }, []);

  const changeVariant = useCallback((key: string, variant: string) => {
    dispatch({ type: "changeVariant", key, variant });
  }, []);

  const removeItem = useCallback(
    (key: string) => {
      const index = state.bag.findIndex((item) => bagKey(item.productId, item.variant) === key);
      if (index === -1) return;
      const item = { ...state.bag[index] };
      dispatch({ type: "remove", key });
      setUndo({ item, index });
    },
    [state.bag],
  );

  const undoRemove = useCallback(() => {
    if (!undo) return;
    dispatch({ type: "restore", item: undo.item, index: undo.index });
    setUndo(null);
  }, [undo]);

  const dismissUndo = useCallback(() => setUndo(null), []);

  const moveToWishlist = useCallback(
    (key: string) => {
      const item = state.bag.find((entry) => bagKey(entry.productId, entry.variant) === key);
      if (!item) return;
      dispatch({ type: "moveToWishlist", key });
      setUndo((current) =>
        current &&
        current.item.productId === item.productId &&
        current.item.variant === item.variant
          ? null
          : current,
      );
    },
    [state.bag],
  );

  const toggleWishlist = useCallback((productId: string) => {
    dispatch({ type: "toggleWishlist", productId });
  }, []);

  const applyCoupon = useCallback((code: string) => {
    dispatch({ type: "applyCoupon", code });
  }, []);

  const removeCoupon = useCallback(() => dispatch({ type: "removeCoupon" }), []);

  const clearAfterOrder = useCallback(() => {
    dispatch({ type: "clearAfterOrder" });
    setUndo(null);
  }, []);

  const addAddress = useCallback((input: AddressInput) => {
    const id = `addr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    dispatch({ type: "addAddress", address: { ...input, id } });
    return id;
  }, []);

  const selectAddress = useCallback((id: string) => {
    dispatch({ type: "selectAddress", id });
  }, []);

  const setLastPayment = useCallback((pref: PaymentPreference) => {
    dispatch({ type: "setLastPayment", pref });
  }, []);

  const value: StoreContextValue = {
    state,
    hydrated: state.hydrated,
    totals,
    bagCount,
    undo,
    addToBag,
    updateQuantity,
    changeVariant,
    removeItem,
    undoRemove,
    dismissUndo,
    moveToWishlist,
    toggleWishlist,
    applyCoupon,
    removeCoupon,
    clearAfterOrder,
    addAddress,
    selectAddress,
    setLastPayment,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
