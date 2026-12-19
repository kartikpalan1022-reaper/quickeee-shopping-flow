export type Category =
  | "Tees"
  | "Hoodies"
  | "Outerwear"
  | "Bottoms"
  | "Footwear"
  | "Accessories";

export interface Product {
  id: string;
  brand: string;
  name: string;
  category: Category | string;
  price: number;
  mrp: number;
  image: string;
  variantLabel: string;
  variants: string[];
  badge: string;
  description: string;
}

export type CouponType = "flat" | "percent";

export interface Coupon {
  code: string;
  title: string;
  description: string;
  type: CouponType;
  value: number;
  maxDiscount?: number;
  minOrder: number;
  expiry: string;
  terms: string[];
}

export interface BagItem {
  productId: string;
  variant: string;
  quantity: number;
}

export interface PricedItem extends BagItem {
  product: Product;
  key: string;
  unitPrice: number;
  unitMrp: number;
  lineTotal: number;
  lineMrp: number;
  lineDiscount: number;
}

export interface CouponEvaluation {
  eligible: boolean;
  reason: "expired" | "min-order" | null;
  message: string | null;
  shortfall: number;
}

export interface Totals {
  itemCount: number;
  lineItems: PricedItem[];
  totalMrp: number;
  productDiscount: number;
  subtotal: number;
  couponCode: string | null;
  coupon: Coupon | null;
  couponValid: boolean;
  couponMessage: string | null;
  couponShortfall: number;
  couponDiscount: number;
  deliveryFee: number;
  freeDeliveryThreshold: number;
  amountForFreeDelivery: number;
  freeDeliveryProgress: number;
  payable: number;
  totalSavings: number;
}

export type PaymentMethod = "upi" | "card" | "netbanking" | "cod";
export type UpiAppId = "gpay" | "phonepe" | "paytm";

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
}

export type AddressInput = Omit<Address, "id">;

export interface PaymentPreference {
  method: PaymentMethod;
  upiApp?: UpiAppId;
  bank?: string;
}

export interface PaymentSummary {
  method: PaymentMethod;
  label: string;
  detail?: string;
}

export interface DeliverySlot {
  id: string;
  dayLabel: string;
  window: string;
  label: string;
  estimatedDeliveryDate: string;
}

export interface OrderItem {
  productId: string;
  brand: string;
  name: string;
  image: string;
  variant: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
  unitMrp: number;
  lineTotal: number;
}

export interface Order {
  orderId: string;
  status: "confirmed";
  createdAt: string;
  estimatedDeliveryDate: string;
  deliverySlot: DeliverySlot;
  items: OrderItem[];
  totals: Totals;
  couponCode: string | null;
  address: AddressInput;
  payment: PaymentSummary;
}
