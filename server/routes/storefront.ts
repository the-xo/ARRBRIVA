import { Router } from 'express';
import { db } from '../db';
import {
  getCouponByCode,
  getDeliveryZoneByPin,
  getHomepageContent,
  getRazorpayConfig,
  getStoreSettings,
  hydrateOrder,
  hydrateProducts,
} from '../helpers';
import type { AuthenticatedRequest } from '../auth';
import {
  calculateOrderTotals,
  filterAndSortProducts,
  validateEmail,
  validatePinCode,
  type SortOption,
} from '../../src/utils/commerce';

const router = Router();

router.get('/bootstrap', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) as product_count
       FROM categories c WHERE c.is_active = 1 ORDER BY c.display_order ASC, c.id ASC`
    )
    .all();

  const homepage = getHomepageContent();
  const settings = getStoreSettings();
  const razorpay = getRazorpayConfig();

  res.json({
    categories,
    homepage,
    settings,
    paymentGateway: {
      razorpayConfigured: razorpay.configured,
      razorpayMode: razorpay.mode,
      razorpayKeyId: razorpay.keyId,
    },
  });
});

router.get('/products', (req, res) => {
  const all = hydrateProducts('WHERE p.is_active = 1');
  const filtered = filterAndSortProducts(all, {
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    categorySlug: typeof req.query.category === 'string' ? req.query.category : undefined,
    minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
    maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
    availability:
      req.query.availability === 'in_stock' || req.query.availability === 'out_of_stock'
        ? req.query.availability
        : 'all',
    sort: typeof req.query.sort === 'string' ? (req.query.sort as SortOption) : 'popularity',
  });
  res.json({ products: filtered, total: filtered.length });
});

router.get('/products/:slug', (req, res) => {
  const matches = hydrateProducts('WHERE p.slug = ? AND p.is_active = 1', [req.params.slug]);
  const product = matches[0];
  if (!product) {
    res.status(404).json({ error: 'Product not found or currently unavailable.' });
    return;
  }

  const reviews = db
    .prepare(
      'SELECT * FROM product_reviews WHERE product_id = ? AND is_approved = 1 ORDER BY created_at DESC'
    )
    .all(product.id);

  const related = hydrateProducts('WHERE p.category_id = ? AND p.id != ? AND p.is_active = 1', [
    product.category_id,
    product.id,
  ]).slice(0, 4);

  res.json({ product, reviews, related });
});

router.post('/products/:slug/reviews', (req: AuthenticatedRequest, res) => {
  const prod = db
    .prepare('SELECT id FROM products WHERE slug = ? AND is_active = 1')
    .get(req.params.slug) as { id: number } | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const { reviewer_name, rating, title, comment } = req.body ?? {};
  const cleanName = String(req.authUser?.full_name || reviewer_name || '').trim();
  const numRating = Number(rating);
  const cleanComment = String(comment || '').trim();
  const cleanTitle = String(title || '').trim();

  if (!cleanName || cleanName.length < 2) {
    res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    return;
  }
  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    return;
  }
  if (!cleanComment || cleanComment.length < 5) {
    res.status(400).json({ error: 'Please write a short review (at least 5 characters).' });
    return;
  }

  let verifiedPurchase = 0;
  if (req.authUser) {
    const bought = db
      .prepare(
        `SELECT 1 FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE o.user_id = ? AND oi.product_id = ? AND o.order_status != 'Cancelled'
         LIMIT 1`
      )
      .get(req.authUser.id, prod.id);
    verifiedPurchase = bought ? 1 : 0;
  }

  const info = db
    .prepare(
      `INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_verified_purchase, is_approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(prod.id, req.authUser?.id ?? null, cleanName, numRating, cleanTitle, cleanComment, verifiedPurchase);

  const created = db.prepare('SELECT * FROM product_reviews WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ review: created });
});

router.post('/newsletter', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const consent = Boolean(req.body?.consent);

  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!consent) {
    res.status(400).json({ error: 'Please confirm subscription consent before subscribing.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM newsletter_subscribers WHERE email = ?').get(email);
  if (existing) {
    res.json({ subscribed: true, message: 'You are already subscribed to ARRBRIVA updates.' });
    return;
  }

  db.prepare('INSERT INTO newsletter_subscribers (email, consent_accepted) VALUES (?, 1)').run(email);
  res.status(201).json({ subscribed: true, message: 'Thank you for subscribing to ARRBRIVA updates.' });
});

router.post('/contact', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim();
  const mobile = String(req.body?.mobile || '').trim();
  const subject = String(req.body?.subject || 'General Inquiry').trim();
  const message = String(req.body?.message || '').trim();

  if (!name || !validateEmail(email) || message.length < 5) {
    res.status(400).json({ error: 'Please provide your name, a valid email, and a message.' });
    return;
  }

  db.prepare(
    'INSERT INTO contact_messages (name, email, mobile, subject, message) VALUES (?, ?, ?, ?, ?)'
  ).run(name, email, mobile, subject, message);

  res.status(201).json({ message: 'Your message has been received. Our team will respond shortly.' });
});

router.get('/delivery-zones/check', (req, res) => {
  const pin = String(req.query.pin || '').trim();
  if (!validatePinCode(pin)) {
    res.status(400).json({ serviceable: false, error: 'Please enter a valid 6-digit Indian PIN code.' });
    return;
  }
  const zone = getDeliveryZoneByPin(pin);
  if (!zone || !zone.is_serviceable) {
    res.json({
      serviceable: false,
      pin_code: pin,
      message: `Sorry, delivery is currently unavailable for PIN code ${pin}.`,
    });
    return;
  }
  res.json({ serviceable: true, zone });
});

router.post('/coupons/validate', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!code) {
    res.status(400).json({ valid: false, error: 'Please enter a coupon code.' });
    return;
  }

  const coupon = getCouponByCode(code);
  if (!coupon) {
    res.status(404).json({ valid: false, error: `Coupon code "${code}" is invalid.` });
    return;
  }

  const settings = getStoreSettings();
  const resolvedItems: { unit_price: number; quantity: number; category_id: number }[] = [];

  for (const row of itemsInput) {
    const variant = db
      .prepare(
        `SELECT pv.price, p.category_id
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ? AND pv.is_active = 1 AND p.is_active = 1`
      )
      .get(Number(row.variant_id)) as { price: number; category_id: number } | undefined;
    if (variant) {
      resolvedItems.push({
        unit_price: variant.price,
        quantity: Math.max(1, Number(row.quantity) || 1),
        category_id: variant.category_id,
      });
    }
  }

  const calc = calculateOrderTotals({
    items: resolvedItems,
    coupon,
    deliveryChargeBase: settings.default_delivery_charge,
    freeDeliveryThreshold: settings.default_free_delivery_threshold,
    taxRatePercent: settings.tax_rate_percent,
  });

  if (calc.couponError) {
    res.status(400).json({ valid: false, error: calc.couponError });
    return;
  }

  res.json({
    valid: true,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
    },
    discountAmount: calc.discountAmount,
  });
});

router.get('/orders/track', (req, res) => {
  const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
  if (!orderNumber) {
    res.status(400).json({ error: 'Please provide an order number (e.g. ARB-20261206-1234).' });
    return;
  }

  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
    .get(orderNumber) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: `No order found matching "${orderNumber}".` });
    return;
  }

  const full = hydrateOrder(row);
  // Return safe tracking summary without full customer PII unless authenticated owner/admin
  res.json({
    tracking: {
      order_number: full.order_number,
      order_status: full.order_status,
      payment_status: full.payment_status,
      payment_method: full.payment_method,
      delivery_option: full.delivery_option,
      city: full.delivery_address.city,
      state: full.delivery_address.state,
      pin_code: full.delivery_address.pin_code,
      grand_total: full.grand_total,
      item_count: full.items.reduce((s, i) => s + i.quantity, 0),
      items: full.items.map((i) => ({
        product_name: i.product_name,
        pack_size: i.pack_size,
        quantity: i.quantity,
        product_image: i.product_image,
      })),
      created_at: full.created_at,
      updated_at: full.updated_at,
    },
  });
});

export default router;
