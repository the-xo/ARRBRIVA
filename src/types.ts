export type OrderStatus =
  | 'Order Placed'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'razorpay' | 'cod';

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'cod_pending';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  display_order: number;
  is_active: number;
  product_count?: number;
}

export interface ProductVariant {
  id: number;
  product_id: number;
  pack_size: string;
  price: number;
  original_price: number | null;
  stock_qty: number;
  low_stock_threshold: number;
  sku: string;
  is_active: number;
  updated_at?: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  short_description: string;
  full_description: string;
  nutrition_info: string;
  additional_info: string;
  main_image: string;
  gallery_images: string[];
  is_active: number;
  is_featured: number;
  is_best_seller: number;
  is_new_arrival: number;
  popularity_score: number;
  variants: ProductVariant[];
  avg_rating?: number | null;
  review_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ProductReview {
  id: number;
  product_id: number;
  user_id: number | null;
  reviewer_name: string;
  rating: number;
  title: string;
  comment: string;
  is_verified_purchase: number;
  is_approved: number;
  created_at: string;
}

export interface CartItem {
  id?: number;
  product_id: number;
  variant_id: number;
  quantity: number;
  product_name: string;
  product_slug: string;
  category_name: string;
  main_image: string;
  pack_size: string;
  unit_price: number;
  original_price: number | null;
  stock_qty: number;
  sku: string;
  variants?: ProductVariant[];
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  mobile: string;
  role: 'customer' | 'admin';
  is_active: number;
  created_at: string;
}

export interface UserAddress {
  id: number;
  user_id: number;
  label: 'Home' | 'Work' | 'Other';
  full_name: string;
  mobile: string;
  house_flat: string;
  building_name: string;
  street: string;
  area: string;
  landmark: string;
  city: string;
  state: string;
  pin_code: string;
  delivery_instructions: string;
  is_default: number;
}

export interface DeliveryZone {
  id: number;
  pin_code: string;
  city: string;
  state: string;
  delivery_charge: number;
  free_delivery_threshold: number;
  min_order_value: number;
  estimated_delivery_text: string;
  delivery_options: { id: string; label: string; description: string; extra_charge: number }[];
  cod_available: number;
  is_serviceable: number;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_value: number;
  max_discount: number | null;
  category_id: number | null;
  category_name?: string | null;
  usage_limit: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  variant_id: number;
  product_name: string;
  pack_size: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  product_image: string;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  customer_name: string;
  customer_email: string;
  customer_mobile: string;
  delivery_address: UserAddress;
  delivery_option: string;
  subtotal: number;
  discount_amount: number;
  coupon_code: string | null;
  delivery_charge: number;
  tax_amount: number;
  grand_total: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  cancellation_requested: number;
  cancellation_reason: string | null;
  notes: string | null;
  items: OrderItem[];
  payment?: {
    gateway: string;
    gateway_order_id: string | null;
    gateway_payment_id: string | null;
    status: string;
    refund_status: string | null;
    refund_amount: number | null;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface HomepageContent {
  announcement_bar: {
    enabled: boolean;
    text: string;
    link_text: string;
    link_url: string;
  };
  hero: {
    headline: string;
    description: string;
    primary_cta_text: string;
    primary_cta_url: string;
    secondary_cta_text: string;
    secondary_cta_url: string;
    slides: { image: string; alt: string; caption: string }[];
  };
  promo_banner: {
    headline: string;
    description: string;
    cta_text: string;
    cta_url: string;
    image: string;
  };
  featured_collections: {
    title: string;
    subtitle: string;
    slug: string;
    filter_category: string;
    filter_query: string;
    image: string;
  }[];
  why_arrbriva: {
    title: string;
    description: string;
    icon: string;
  }[];
  testimonials: {
    id: string;
    name: string;
    location: string;
    quote: string;
    rating: number;
  }[];
  newsletter: {
    headline: string;
    description: string;
    consent_text: string;
  };
}

export interface StoreSettings {
  store_name: string;
  tagline: string;
  logo_url: string;
  contact_email: string;
  contact_phone: string;
  business_address: string;
  gstin: string;
  currency_symbol: string;
  currency_code: string;
  tax_rate_percent: number;
  cod_enabled: boolean;
  default_delivery_charge: number;
  default_free_delivery_threshold: number;
  default_min_order_value: number;
  social_links: {
    instagram: string;
    youtube: string;
    twitter: string;
  };
  about_content: {
    headline: string;
    intro: string;
    paragraphs: string[];
  };
  faqs: { id: string; question: string; answer: string }[];
  policies: {
    shipping: string;
    returns: string;
    privacy: string;
    terms: string;
  };
}
