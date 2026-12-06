import type { Coupon, OrderStatus, Product } from '../types';

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Packed',
  'Out for Delivery',
  'Delivered',
];

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateIndianMobile(mobile: string): boolean {
  const cleaned = mobile.replace(/[\s\-+]/g, '');
  const digits = cleaned.startsWith('91') && cleaned.length === 12 ? cleaned.slice(2) : cleaned;
  return /^[6-9]\d{9}$/.test(digits);
}

export function normalizeIndianMobile(mobile: string): string {
  const cleaned = mobile.replace(/[\s\-+]/g, '');
  if (cleaned.startsWith('91') && cleaned.length === 12) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  return mobile.trim();
}

export function validatePinCode(pin: string): boolean {
  return /^[1-9]\d{5}$/.test(pin.trim());
}

export function formatINR(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateOrderNumber(date = new Date(), randomSuffix?: number): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const suffix =
    typeof randomSuffix === 'number'
      ? String(randomSuffix).padStart(4, '0').slice(-4)
      : String(Math.floor(1000 + Math.random() * 9000));
  return `ARB-${yyyy}${mm}${dd}-${suffix}`;
}

export interface CalcItemInput {
  unit_price: number;
  quantity: number;
  category_id: number;
}

export interface OrderCalculationInput {
  items: CalcItemInput[];
  coupon?: Coupon | null;
  deliveryChargeBase: number;
  freeDeliveryThreshold: number;
  extraDeliveryCharge?: number;
  taxRatePercent: number;
  now?: Date;
}

export interface OrderCalculationResult {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  taxAmount: number;
  grandTotal: number;
  couponError?: string;
}

export function calculateOrderTotals(input: OrderCalculationInput): OrderCalculationResult {
  const now = input.now ?? new Date();
  const subtotal = Math.round(
    input.items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0) * 100
  ) / 100;

  let discountAmount = 0;
  let couponError: string | undefined;

  if (input.coupon) {
    const c = input.coupon;
    if (!c.is_active) {
      couponError = 'This coupon code is no longer active.';
    } else if (c.expires_at && new Date(c.expires_at).getTime() < now.getTime()) {
      couponError = 'This coupon code has expired.';
    } else if (c.usage_limit !== null && c.used_count >= c.usage_limit) {
      couponError = 'This coupon has reached its maximum usage limit.';
    } else if (subtotal < c.min_order_value) {
      couponError = `Minimum order of ${formatINR(c.min_order_value)} required for code ${c.code}.`;
    } else {
      const eligibleSubtotal =
        c.category_id === null
          ? subtotal
          : input.items
              .filter((i) => i.category_id === c.category_id)
              .reduce((sum, i) => sum + i.unit_price * i.quantity, 0);

      if (eligibleSubtotal <= 0) {
        couponError = `Coupon ${c.code} does not apply to the items in your cart.`;
      } else {
        if (c.discount_type === 'percentage') {
          discountAmount = (eligibleSubtotal * c.discount_value) / 100;
          if (c.max_discount !== null && c.max_discount > 0) {
            discountAmount = Math.min(discountAmount, c.max_discount);
          }
        } else {
          discountAmount = Math.min(eligibleSubtotal, c.discount_value);
        }
        discountAmount = Math.round(discountAmount * 100) / 100;
      }
    }
  }

  const netMerchandise = Math.max(0, subtotal - discountAmount);
  const qualifiesFreeDelivery =
    input.freeDeliveryThreshold > 0 && netMerchandise >= input.freeDeliveryThreshold;
  const baseDelivery = subtotal === 0 || qualifiesFreeDelivery ? 0 : input.deliveryChargeBase;
  const deliveryCharge = Math.round((baseDelivery + (subtotal > 0 ? input.extraDeliveryCharge ?? 0 : 0)) * 100) / 100;
  const taxAmount = Math.round(((netMerchandise * Math.max(0, input.taxRatePercent)) / 100) * 100) / 100;
  const grandTotal = Math.round((netMerchandise + deliveryCharge + taxAmount) * 100) / 100;

  return {
    subtotal,
    discountAmount,
    deliveryCharge,
    taxAmount,
    grandTotal,
    couponError,
  };
}

export function canCancelOrder(status: OrderStatus): boolean {
  return status === 'Order Placed' || status === 'Confirmed' || status === 'Processing';
}

export function getProductStartingPrice(product: Product): number {
  const activeVariants = product.variants.filter((v) => v.is_active);
  if (activeVariants.length === 0) return 0;
  return Math.min(...activeVariants.map((v) => v.price));
}

export function getProductTotalStock(product: Product): number {
  return product.variants.filter((v) => v.is_active).reduce((sum, v) => sum + v.stock_qty, 0);
}

export type SortOption = 'popularity' | 'price_asc' | 'price_desc' | 'newest' | 'name_asc';

export interface ProductFilterOptions {
  search?: string;
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: 'all' | 'in_stock' | 'out_of_stock';
  sort?: SortOption;
}

export function filterAndSortProducts(
  products: Product[],
  options: ProductFilterOptions
): Product[] {
  const query = (options.search ?? '').trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (!p.is_active) return false;

    if (options.categorySlug && options.categorySlug !== 'all' && p.category_slug !== options.categorySlug) {
      return false;
    }

    if (query) {
      const hay = `${p.name} ${p.category_name} ${p.short_description} ${p.full_description}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    const minVariantPrice = getProductStartingPrice(p);
    if (options.minPrice !== undefined && minVariantPrice < options.minPrice) return false;
    if (options.maxPrice !== undefined && minVariantPrice > options.maxPrice) return false;

    const totalStock = getProductTotalStock(p);
    if (options.availability === 'in_stock' && totalStock <= 0) return false;
    if (options.availability === 'out_of_stock' && totalStock > 0) return false;

    return true;
  });

  const sorted = [...filtered];
  switch (options.sort) {
    case 'price_asc':
      sorted.sort((a, b) => getProductStartingPrice(a) - getProductStartingPrice(b));
      break;
    case 'price_desc':
      sorted.sort((a, b) => getProductStartingPrice(b) - getProductStartingPrice(a));
      break;
    case 'newest':
      sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case 'name_asc':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    case 'popularity':
    default:
      sorted.sort((a, b) => b.popularity_score - a.popularity_score);
      break;
  }

  return sorted;
}
