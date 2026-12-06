import { db } from './db';
import type {
  Coupon,
  DeliveryZone,
  HomepageContent,
  Order,
  OrderItem,
  Product,
  ProductVariant,
  StoreSettings,
  UserAddress,
} from '../src/types';

export function getStoreSettings(): StoreSettings {
  const row = db.prepare('SELECT value_json FROM store_settings WHERE key = ?').get('main') as
    | { value_json: string }
    | undefined;
  return row ? (JSON.parse(row.value_json) as StoreSettings) : ({} as StoreSettings);
}

export function getHomepageContent(): HomepageContent {
  const row = db.prepare('SELECT value_json FROM homepage_content WHERE key = ?').get('main') as
    | { value_json: string }
    | undefined;
  return row ? (JSON.parse(row.value_json) as HomepageContent) : ({} as HomepageContent);
}

export function hydrateProducts(whereClause = 'WHERE p.is_active = 1', params: (string | number)[] = []): Product[] {
  const rows = db
    .prepare(
      `
      SELECT
        p.*,
        c.name as category_name,
        c.slug as category_slug,
        (SELECT ROUND(AVG(r.rating), 1) FROM product_reviews r WHERE r.product_id = p.id AND r.is_approved = 1) as avg_rating,
        (SELECT COUNT(*) FROM product_reviews r WHERE r.product_id = p.id AND r.is_approved = 1) as review_count
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY p.popularity_score DESC, p.id ASC
    `
    )
    .all(...params) as Record<string, unknown>[];

  if (rows.length === 0) return [];

  const variantRows = db
    .prepare('SELECT * FROM product_variants ORDER BY price ASC, id ASC')
    .all() as unknown as ProductVariant[];

  const variantsByProduct = new Map<number, ProductVariant[]>();
  for (const v of variantRows) {
    const arr = variantsByProduct.get(v.product_id) ?? [];
    arr.push(v);
    variantsByProduct.set(v.product_id, arr);
  }

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    slug: String(r.slug),
    category_id: Number(r.category_id),
    category_name: String(r.category_name),
    category_slug: String(r.category_slug),
    short_description: String(r.short_description ?? ''),
    full_description: String(r.full_description ?? ''),
    nutrition_info: String(r.nutrition_info ?? ''),
    additional_info: String(r.additional_info ?? ''),
    main_image: String(r.main_image ?? ''),
    gallery_images: JSON.parse(String(r.gallery_images_json || '[]')) as string[],
    is_active: Number(r.is_active),
    is_featured: Number(r.is_featured),
    is_best_seller: Number(r.is_best_seller),
    is_new_arrival: Number(r.is_new_arrival),
    popularity_score: Number(r.popularity_score),
    avg_rating: r.avg_rating !== null && r.avg_rating !== undefined ? Number(r.avg_rating) : null,
    review_count: Number(r.review_count ?? 0),
    variants: variantsByProduct.get(Number(r.id)) ?? [],
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

export function hydrateOrder(orderRow: Record<string, unknown>): Order {
  const orderId = Number(orderRow.id);
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .all(orderId) as unknown as OrderItem[];

  const paymentRow = db
    .prepare(
      'SELECT gateway, gateway_order_id, gateway_payment_id, status, refund_status, refund_amount FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1'
    )
    .get(orderId) as Order['payment'] | undefined;

  return {
    id: orderId,
    order_number: String(orderRow.order_number),
    user_id: Number(orderRow.user_id),
    customer_name: String(orderRow.customer_name),
    customer_email: String(orderRow.customer_email),
    customer_mobile: String(orderRow.customer_mobile),
    delivery_address: JSON.parse(String(orderRow.delivery_address_json)) as UserAddress,
    delivery_option: String(orderRow.delivery_option),
    subtotal: Number(orderRow.subtotal),
    discount_amount: Number(orderRow.discount_amount),
    coupon_code: orderRow.coupon_code ? String(orderRow.coupon_code) : null,
    delivery_charge: Number(orderRow.delivery_charge),
    tax_amount: Number(orderRow.tax_amount),
    grand_total: Number(orderRow.grand_total),
    payment_method: orderRow.payment_method as Order['payment_method'],
    payment_status: orderRow.payment_status as Order['payment_status'],
    order_status: orderRow.order_status as Order['order_status'],
    cancellation_requested: Number(orderRow.cancellation_requested ?? 0),
    cancellation_reason: orderRow.cancellation_reason ? String(orderRow.cancellation_reason) : null,
    notes: orderRow.notes ? String(orderRow.notes) : null,
    items,
    payment: paymentRow ?? null,
    created_at: String(orderRow.created_at),
    updated_at: String(orderRow.updated_at),
  };
}

export function getDeliveryZoneByPin(pinCode: string): DeliveryZone | null {
  const row = db
    .prepare('SELECT * FROM delivery_zones WHERE pin_code = ?')
    .get(pinCode.trim()) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: Number(row.id),
    pin_code: String(row.pin_code),
    city: String(row.city),
    state: String(row.state),
    delivery_charge: Number(row.delivery_charge),
    free_delivery_threshold: Number(row.free_delivery_threshold),
    min_order_value: Number(row.min_order_value),
    estimated_delivery_text: String(row.estimated_delivery_text),
    delivery_options: JSON.parse(String(row.delivery_options_json || '[]')),
    cod_available: Number(row.cod_available),
    is_serviceable: Number(row.is_serviceable),
  };
}

export function getCouponByCode(code: string): Coupon | null {
  const row = db
    .prepare(
      `SELECT c.*, cat.name as category_name
       FROM coupons c
       LEFT JOIN categories cat ON cat.id = c.category_id
       WHERE UPPER(c.code) = UPPER(?)`
    )
    .get(code.trim()) as Coupon | undefined;
  return row ?? null;
}

export function getRazorpayConfig(): {
  configured: boolean;
  keyId: string | null;
  mode: 'test' | 'live' | 'unconfigured';
  webhookConfigured: boolean;
} {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const configured = Boolean(keyId && keySecret);
  const mode = !configured
    ? 'unconfigured'
    : keyId.startsWith('rzp_live_')
    ? 'live'
    : 'test';
  return {
    configured,
    keyId: configured ? keyId : null,
    mode,
    webhookConfigured: Boolean(webhookSecret),
  };
}

export function logAdminAction(
  adminUserId: number | null,
  action: string,
  entityType: string,
  entityId: string | number | null,
  details: Record<string, unknown> = {}
): void {
  db.prepare(
    'INSERT INTO admin_activity_logs (admin_user_id, action, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?)'
  ).run(adminUserId, action, entityType, entityId !== null ? String(entityId) : null, JSON.stringify(details));
}
