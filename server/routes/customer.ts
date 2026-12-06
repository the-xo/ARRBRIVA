import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db';
import {
  clearSessionCookie,
  hashPassword,
  requireAuth,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth';
import {
  getCouponByCode,
  getDeliveryZoneByPin,
  getRazorpayConfig,
  getStoreSettings,
  hydrateOrder,
} from '../helpers';
import {
  calculateOrderTotals,
  canCancelOrder,
  generateOrderNumber,
  normalizeIndianMobile,
  validateEmail,
  validateIndianMobile,
  validatePinCode,
} from '../../src/utils/commerce';
import type { CartItem, UserAddress } from '../../src/types';

const router = Router();

// --- AUTHENTICATION ---

router.post('/auth/register', (req, res) => {
  const fullName = String(req.body?.full_name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const mobile = String(req.body?.mobile || '').trim();
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirm_password || '');
  const acceptTerms = Boolean(req.body?.accept_terms);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (!validateIndianMobile(mobile)) {
    res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }
  if (!acceptTerms) {
    res.status(400).json({ error: 'You must accept the Terms & Conditions to register.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const info = db
    .prepare(
      'INSERT INTO users (full_name, email, mobile, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)'
    )
    .run(fullName, email, normalizeIndianMobile(mobile), passwordHash, 'customer');

  const userId = Number(info.lastInsertRowid);
  db.prepare('INSERT OR IGNORE INTO wishlists (user_id) VALUES (?)').run(userId);
  db.prepare('INSERT OR IGNORE INTO carts (user_id) VALUES (?)').run(userId);

  const user = db
    .prepare('SELECT id, full_name, email, mobile, role, is_active, created_at FROM users WHERE id = ?')
    .get(userId) as AuthenticatedRequest['authUser'];

  const token = signSessionToken({ userId, role: 'customer', email });
  setSessionCookie(res, token);

  res.status(201).json({ user, token });
});

router.post('/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!validateEmail(email) || !password) {
    res.status(400).json({ error: 'Email address and password are required.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        mobile: string;
        password_hash: string;
        role: 'customer' | 'admin';
        is_active: number;
        created_at: string;
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }
  if (!userRow.is_active) {
    res.status(403).json({ error: 'This account has been deactivated. Please contact support.' });
    return;
  }

  const token = signSessionToken({ userId: userRow.id, role: userRow.role, email: userRow.email });
  setSessionCookie(res, token);

  const { password_hash: _ph, ...safeUser } = userRow;
  res.json({ user: safeUser, token });
});

router.post('/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

router.get('/auth/me', (req: AuthenticatedRequest, res) => {
  if (!req.authUser) {
    res.json({ user: null });
    return;
  }
  res.json({ user: req.authUser });
});

router.post('/auth/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number } | undefined;
  let devResetToken: string | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
      user.id,
      tokenHash,
      expiresAt
    );
    if (process.env.NODE_ENV !== 'production') {
      devResetToken = rawToken;
    }
  }

  res.json({
    message:
      'If an account exists for that email, a password reset code has been generated.',
    devResetToken,
  });
});

router.post('/auth/reset-password', (req, res) => {
  const token = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.new_password || '');
  if (!token || newPassword.length < 6) {
    res.status(400).json({ error: 'Valid reset token and a new password (min 6 characters) are required.' });
    return;
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const record = db
    .prepare(
      'SELECT * FROM password_reset_tokens WHERE token_hash = ? AND used = 0 ORDER BY id DESC LIMIT 1'
    )
    .get(tokenHash) as { id: number; user_id: number; expires_at: string } | undefined;

  if (!record || new Date(record.expires_at).getTime() < Date.now()) {
    res.status(400).json({ error: 'Reset token is invalid or has expired.' });
    return;
  }

  const newHash = hashPassword(newPassword);
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
      newHash,
      record.user_id
    );
    db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE id = ?').run(record.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ message: 'Password updated successfully. You can now sign in.' });
});

router.put('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const fullName = String(req.body?.full_name || '').trim();
  const mobile = String(req.body?.mobile || '').trim();

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!validateIndianMobile(mobile)) {
    res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    return;
  }

  db.prepare(
    'UPDATE users SET full_name = ?, mobile = ?, updated_at = datetime(\'now\') WHERE id = ?'
  ).run(fullName, normalizeIndianMobile(mobile), req.authUser!.id);

  const updated = db
    .prepare('SELECT id, full_name, email, mobile, role, is_active, created_at FROM users WHERE id = ?')
    .get(req.authUser!.id);
  res.json({ user: updated });
});

// --- SERVER-PERSISTED CART ---

function getOrCreateCartId(req: AuthenticatedRequest): number | null {
  if (req.authUser) {
    let row = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(req.authUser.id) as
      | { id: number }
      | undefined;
    if (!row) {
      const info = db.prepare('INSERT INTO carts (user_id) VALUES (?)').run(req.authUser.id);
      row = { id: Number(info.lastInsertRowid) };
    }
    return row.id;
  }
  const guestToken = String(req.headers['x-guest-token'] || '').trim();
  if (!guestToken) return null;
  let row = db.prepare('SELECT id FROM carts WHERE guest_token = ?').get(guestToken) as
    | { id: number }
    | undefined;
  if (!row) {
    const info = db.prepare('INSERT INTO carts (guest_token) VALUES (?)').run(guestToken);
    row = { id: Number(info.lastInsertRowid) };
  }
  return row.id;
}

function loadCartItems(cartId: number): CartItem[] {
  const rows = db
    .prepare(
      `SELECT
        ci.id, ci.product_id, ci.variant_id, ci.quantity,
        p.name as product_name, p.slug as product_slug, p.main_image,
        c.name as category_name,
        pv.pack_size, pv.price as unit_price, pv.original_price, pv.stock_qty, pv.sku
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       JOIN categories c ON c.id = p.category_id
       JOIN product_variants pv ON pv.id = ci.variant_id
       WHERE ci.cart_id = ? AND p.is_active = 1 AND pv.is_active = 1
       ORDER BY ci.id ASC`
    )
    .all(cartId) as unknown as CartItem[];

  return rows.map((row) => {
    const variants = db
      .prepare('SELECT * FROM product_variants WHERE product_id = ? AND is_active = 1 ORDER BY price ASC')
      .all(row.product_id);
    return { ...row, variants: variants as unknown as CartItem['variants'] };
  });
}

router.get('/cart', (req: AuthenticatedRequest, res) => {
  const cartId = getOrCreateCartId(req);
  if (!cartId) {
    res.json({ items: [] });
    return;
  }
  res.json({ items: loadCartItems(cartId) });
});

router.post('/cart/items', (req: AuthenticatedRequest, res) => {
  const cartId = getOrCreateCartId(req);
  if (!cartId) {
    res.status(400).json({ error: 'Cart session missing.' });
    return;
  }
  const variantId = Number(req.body?.variant_id);
  const quantity = Math.max(1, Number(req.body?.quantity) || 1);

  const variant = db
    .prepare(
      `SELECT pv.*, p.id as prod_id, p.is_active as prod_active
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.id = ?`
    )
    .get(variantId) as
    | { id: number; prod_id: number; stock_qty: number; is_active: number; prod_active: number }
    | undefined;

  if (!variant || !variant.is_active || !variant.prod_active) {
    res.status(404).json({ error: 'This product pack size is unavailable.' });
    return;
  }
  if (variant.stock_qty <= 0) {
    res.status(400).json({ error: 'This pack size is currently out of stock.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?')
    .get(cartId, variantId) as { id: number; quantity: number } | undefined;

  const targetQty = existing ? existing.quantity + quantity : quantity;
  if (targetQty > variant.stock_qty) {
    res.status(400).json({
      error: `Only ${variant.stock_qty} unit(s) available in stock for this pack size.`,
    });
    return;
  }

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
      targetQty,
      existing.id
    );
  } else {
    db.prepare(
      'INSERT INTO cart_items (cart_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)'
    ).run(cartId, variant.prod_id, variantId, targetQty);
  }

  res.json({ items: loadCartItems(cartId) });
});

router.patch('/cart/items/:variantId', (req: AuthenticatedRequest, res) => {
  const cartId = getOrCreateCartId(req);
  if (!cartId) {
    res.status(400).json({ error: 'Cart session missing.' });
    return;
  }
  const oldVariantId = Number(req.params.variantId);
  const newVariantId = req.body?.new_variant_id ? Number(req.body.new_variant_id) : oldVariantId;
  const quantity = Number(req.body?.quantity);

  if (quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?').run(cartId, oldVariantId);
    res.json({ items: loadCartItems(cartId) });
    return;
  }

  const variant = db
    .prepare('SELECT id, product_id, stock_qty, is_active FROM product_variants WHERE id = ?')
    .get(newVariantId) as { id: number; product_id: number; stock_qty: number; is_active: number } | undefined;

  if (!variant || !variant.is_active) {
    res.status(404).json({ error: 'Pack size unavailable.' });
    return;
  }
  if (quantity > variant.stock_qty) {
    res.status(400).json({
      error: `Requested quantity (${quantity}) exceeds available stock (${variant.stock_qty}).`,
    });
    return;
  }

  if (newVariantId !== oldVariantId) {
    db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?').run(cartId, oldVariantId);
    const destExisting = db
      .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?')
      .get(cartId, newVariantId) as { id: number; quantity: number } | undefined;
    if (destExisting) {
      const mergedQty = Math.min(variant.stock_qty, destExisting.quantity + quantity);
      db.prepare('UPDATE cart_items SET quantity = ?, updated_at = datetime(\'now\') WHERE id = ?').run(
        mergedQty,
        destExisting.id
      );
    } else {
      db.prepare(
        'INSERT INTO cart_items (cart_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)'
      ).run(cartId, variant.product_id, newVariantId, quantity);
    }
  } else {
    db.prepare('UPDATE cart_items SET quantity = ?, updated_at = datetime(\'now\') WHERE cart_id = ? AND variant_id = ?').run(
      quantity,
      cartId,
      oldVariantId
    );
  }

  res.json({ items: loadCartItems(cartId) });
});

router.delete('/cart/items/:variantId', (req: AuthenticatedRequest, res) => {
  const cartId = getOrCreateCartId(req);
  if (!cartId) {
    res.json({ items: [] });
    return;
  }
  db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?').run(
    cartId,
    Number(req.params.variantId)
  );
  res.json({ items: loadCartItems(cartId) });
});

router.delete('/cart', (req: AuthenticatedRequest, res) => {
  const cartId = getOrCreateCartId(req);
  if (cartId) {
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cartId);
  }
  res.json({ items: [] });
});

router.post('/cart/merge', requireAuth, (req: AuthenticatedRequest, res) => {
  const guestToken = String(req.headers['x-guest-token'] || req.body?.guest_token || '').trim();
  const userCartId = getOrCreateCartId(req)!;
  const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];

  if (guestToken) {
    const guestCart = db.prepare('SELECT id FROM carts WHERE guest_token = ?').get(guestToken) as
      | { id: number }
      | undefined;
    if (guestCart && guestCart.id !== userCartId) {
      const guestItems = db
        .prepare('SELECT product_id, variant_id, quantity FROM cart_items WHERE cart_id = ?')
        .all(guestCart.id) as { product_id: number; variant_id: number; quantity: number }[];
      for (const gi of guestItems) {
        itemsInput.push(gi);
      }
      db.prepare('DELETE FROM carts WHERE id = ?').run(guestCart.id);
    }
  }

  for (const item of itemsInput) {
    const variant = db
      .prepare('SELECT id, product_id, stock_qty, is_active FROM product_variants WHERE id = ?')
      .get(Number(item.variant_id)) as { id: number; product_id: number; stock_qty: number; is_active: number } | undefined;
    if (!variant || !variant.is_active || variant.stock_qty <= 0) continue;

    const existing = db
      .prepare('SELECT id, quantity FROM cart_items WHERE cart_id = ? AND variant_id = ?')
      .get(userCartId, variant.id) as { id: number; quantity: number } | undefined;

    const qty = Math.min(
      variant.stock_qty,
      (existing?.quantity ?? 0) + Math.max(1, Number(item.quantity) || 1)
    );
    if (existing) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(qty, existing.id);
    } else {
      db.prepare(
        'INSERT INTO cart_items (cart_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)'
      ).run(userCartId, variant.product_id, variant.id, qty);
    }
  }

  res.json({ items: loadCartItems(userCartId) });
});

// --- WISHLIST ---

function getOrCreateWishlistId(userId: number): number {
  let row = db.prepare('SELECT id FROM wishlists WHERE user_id = ?').get(userId) as { id: number } | undefined;
  if (!row) {
    const info = db.prepare('INSERT INTO wishlists (user_id) VALUES (?)').run(userId);
    row = { id: Number(info.lastInsertRowid) };
  }
  return row.id;
}

router.get('/wishlist', requireAuth, (req: AuthenticatedRequest, res) => {
  const wishlistId = getOrCreateWishlistId(req.authUser!.id);
  const rows = db
    .prepare('SELECT product_id FROM wishlist_items WHERE wishlist_id = ? ORDER BY created_at DESC')
    .all(wishlistId) as { product_id: number }[];
  res.json({ productIds: rows.map((r) => r.product_id) });
});

router.post('/wishlist/merge', requireAuth, (req: AuthenticatedRequest, res) => {
  const wishlistId = getOrCreateWishlistId(req.authUser!.id);
  const ids = Array.isArray(req.body?.productIds) ? req.body.productIds : [];
  for (const id of ids) {
    const pid = Number(id);
    if (Number.isInteger(pid) && pid > 0) {
      db.prepare('INSERT OR IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)').run(
        wishlistId,
        pid
      );
    }
  }
  const rows = db
    .prepare('SELECT product_id FROM wishlist_items WHERE wishlist_id = ? ORDER BY created_at DESC')
    .all(wishlistId) as { product_id: number }[];
  res.json({ productIds: rows.map((r) => r.product_id) });
});

router.post('/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
  const productId = Number(req.params.productId);
  const prod = db.prepare('SELECT id FROM products WHERE id = ? AND is_active = 1').get(productId);
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const wishlistId = getOrCreateWishlistId(req.authUser!.id);
  db.prepare('INSERT OR IGNORE INTO wishlist_items (wishlist_id, product_id) VALUES (?, ?)').run(
    wishlistId,
    productId
  );
  const rows = db
    .prepare('SELECT product_id FROM wishlist_items WHERE wishlist_id = ? ORDER BY created_at DESC')
    .all(wishlistId) as { product_id: number }[];
  res.json({ productIds: rows.map((r) => r.product_id) });
});

router.delete('/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
  const wishlistId = getOrCreateWishlistId(req.authUser!.id);
  db.prepare('DELETE FROM wishlist_items WHERE wishlist_id = ? AND product_id = ?').run(
    wishlistId,
    Number(req.params.productId)
  );
  const rows = db
    .prepare('SELECT product_id FROM wishlist_items WHERE wishlist_id = ? ORDER BY created_at DESC')
    .all(wishlistId) as { product_id: number }[];
  res.json({ productIds: rows.map((r) => r.product_id) });
});

// --- SAVED ADDRESSES ---

router.get('/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
  const addresses = db
    .prepare('SELECT * FROM user_addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.authUser!.id);
  res.json({ addresses });
});

router.post('/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const label = ['Home', 'Work', 'Other'].includes(b.label) ? b.label : 'Home';
  const fullName = String(b.full_name || '').trim();
  const mobile = String(b.mobile || '').trim();
  const houseFlat = String(b.house_flat || '').trim();
  const buildingName = String(b.building_name || '').trim();
  const street = String(b.street || '').trim();
  const area = String(b.area || '').trim();
  const landmark = String(b.landmark || '').trim();
  const city = String(b.city || '').trim();
  const state = String(b.state || '').trim();
  const pinCode = String(b.pin_code || '').trim();
  const deliveryInstructions = String(b.delivery_instructions || '').trim();
  const isDefault = b.is_default ? 1 : 0;

  if (!fullName || !houseFlat || !street || !area || !city || !state) {
    res.status(400).json({ error: 'Please complete all required address fields.' });
    return;
  }
  if (!validateIndianMobile(mobile)) {
    res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    return;
  }
  if (!validatePinCode(pinCode)) {
    res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
    return;
  }

  db.exec('BEGIN');
  try {
    const countRow = db
      .prepare('SELECT COUNT(*) as cnt FROM user_addresses WHERE user_id = ?')
      .get(req.authUser!.id) as { cnt: number };
    const makeDefault = isDefault || countRow.cnt === 0 ? 1 : 0;
    if (makeDefault) {
      db.prepare('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?').run(req.authUser!.id);
    }

    const info = db
      .prepare(
        `INSERT INTO user_addresses (
          user_id, label, full_name, mobile, house_flat, building_name,
          street, area, landmark, city, state, pin_code, delivery_instructions, is_default
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.authUser!.id,
        label,
        fullName,
        normalizeIndianMobile(mobile),
        houseFlat,
        buildingName,
        street,
        area,
        landmark,
        city,
        state,
        pinCode,
        deliveryInstructions,
        makeDefault
      );
    db.exec('COMMIT');
    const address = db.prepare('SELECT * FROM user_addresses WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ address });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.put('/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const addrId = Number(req.params.id);
  const existing = db
    .prepare('SELECT * FROM user_addresses WHERE id = ? AND user_id = ?')
    .get(addrId, req.authUser!.id);
  if (!existing) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }

  const b = req.body ?? {};
  const label = ['Home', 'Work', 'Other'].includes(b.label) ? b.label : 'Home';
  const fullName = String(b.full_name || '').trim();
  const mobile = String(b.mobile || '').trim();
  const houseFlat = String(b.house_flat || '').trim();
  const buildingName = String(b.building_name || '').trim();
  const street = String(b.street || '').trim();
  const area = String(b.area || '').trim();
  const landmark = String(b.landmark || '').trim();
  const city = String(b.city || '').trim();
  const state = String(b.state || '').trim();
  const pinCode = String(b.pin_code || '').trim();
  const deliveryInstructions = String(b.delivery_instructions || '').trim();
  const isDefault = b.is_default ? 1 : 0;

  if (!fullName || !houseFlat || !street || !area || !city || !state) {
    res.status(400).json({ error: 'Please complete all required address fields.' });
    return;
  }
  if (!validateIndianMobile(mobile) || !validatePinCode(pinCode)) {
    res.status(400).json({ error: 'Please provide a valid mobile number and 6-digit PIN code.' });
    return;
  }

  db.exec('BEGIN');
  try {
    if (isDefault) {
      db.prepare('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?').run(req.authUser!.id);
    }
    db.prepare(
      `UPDATE user_addresses SET
        label = ?, full_name = ?, mobile = ?, house_flat = ?, building_name = ?,
        street = ?, area = ?, landmark = ?, city = ?, state = ?, pin_code = ?,
        delivery_instructions = ?, is_default = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`
    ).run(
      label,
      fullName,
      normalizeIndianMobile(mobile),
      houseFlat,
      buildingName,
      street,
      area,
      landmark,
      city,
      state,
      pinCode,
      deliveryInstructions,
      isDefault,
      addrId,
      req.authUser!.id
    );
    db.exec('COMMIT');
    const address = db.prepare('SELECT * FROM user_addresses WHERE id = ?').get(addrId);
    res.json({ address });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.delete('/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const addrId = Number(req.params.id);
  const info = db
    .prepare('DELETE FROM user_addresses WHERE id = ? AND user_id = ?')
    .run(addrId, req.authUser!.id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  res.json({ success: true });
});

// --- CHECKOUT & ORDERS ---

interface ResolvedCartLine {
  product_id: number;
  variant_id: number;
  product_name: string;
  category_id: number;
  pack_size: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  stock_qty: number;
  product_image: string;
}

function resolveCheckoutItems(rawItems: { variant_id: number; quantity: number }[]): {
  lines: ResolvedCartLine[];
  error?: string;
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { lines: [], error: 'Your cart is empty.' };
  }

  const lines: ResolvedCartLine[] = [];
  for (const raw of rawItems) {
    const variantId = Number(raw.variant_id);
    const quantity = Math.floor(Number(raw.quantity));
    if (!Number.isInteger(variantId) || !Number.isInteger(quantity) || quantity <= 0) {
      return { lines: [], error: 'Invalid cart item quantity.' };
    }

    const row = db
      .prepare(
        `SELECT pv.id as variant_id, pv.product_id, pv.pack_size, pv.price, pv.stock_qty, pv.sku, pv.is_active as v_active,
                p.name as product_name, p.category_id, p.main_image, p.is_active as p_active
         FROM product_variants pv
         JOIN products p ON p.id = pv.product_id
         WHERE pv.id = ?`
      )
      .get(variantId) as
      | {
          variant_id: number;
          product_id: number;
          pack_size: string;
          price: number;
          stock_qty: number;
          sku: string;
          v_active: number;
          product_name: string;
          category_id: number;
          main_image: string;
          p_active: number;
        }
      | undefined;

    if (!row || !row.v_active || !row.p_active) {
      return { lines: [], error: 'One or more products in your cart are no longer available.' };
    }
    if (row.stock_qty < quantity) {
      return {
        lines: [],
        error: `Insufficient stock for ${row.product_name} (${row.pack_size}). Available: ${row.stock_qty}.`,
      };
    }

    lines.push({
      product_id: row.product_id,
      variant_id: row.variant_id,
      product_name: row.product_name,
      category_id: row.category_id,
      pack_size: row.pack_size,
      sku: row.sku,
      unit_price: row.price,
      quantity,
      line_total: Math.round(row.price * quantity * 100) / 100,
      stock_qty: row.stock_qty,
      product_image: row.main_image,
    });
  }
  return { lines };
}

router.post('/checkout/preview', requireAuth, (req: AuthenticatedRequest, res) => {
  const { items, pin_code, delivery_option_id, coupon_code } = req.body ?? {};
  const { lines, error } = resolveCheckoutItems(items);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const settings = getStoreSettings();
  let zone = null;
  if (pin_code) {
    if (!validatePinCode(String(pin_code))) {
      res.status(400).json({ error: 'Invalid 6-digit Indian PIN code.' });
      return;
    }
    zone = getDeliveryZoneByPin(String(pin_code));
    if (!zone || !zone.is_serviceable) {
      res.status(400).json({
        error: `Sorry, PIN code ${pin_code} is currently outside our delivery service area.`,
      });
      return;
    }
  }

  const deliveryBase = zone ? zone.delivery_charge : settings.default_delivery_charge;
  const freeThreshold = zone ? zone.free_delivery_threshold : settings.default_free_delivery_threshold;
  const minOrder = zone ? zone.min_order_value : settings.default_min_order_value;

  const selectedOption = zone?.delivery_options.find((o) => o.id === delivery_option_id) ?? zone?.delivery_options[0];
  const extraDelivery = selectedOption ? selectedOption.extra_charge : 0;

  const coupon = coupon_code ? getCouponByCode(String(coupon_code)) : null;
  if (coupon_code && !coupon) {
    res.status(400).json({ error: `Coupon "${coupon_code}" is invalid.` });
    return;
  }

  const totals = calculateOrderTotals({
    items: lines.map((l) => ({
      unit_price: l.unit_price,
      quantity: l.quantity,
      category_id: l.category_id,
    })),
    coupon,
    deliveryChargeBase: deliveryBase,
    freeDeliveryThreshold: freeThreshold,
    extraDeliveryCharge: extraDelivery,
    taxRatePercent: settings.tax_rate_percent,
  });

  if (totals.couponError) {
    res.status(400).json({ error: totals.couponError });
    return;
  }
  if (totals.subtotal < minOrder) {
    res.status(400).json({
      error: `Minimum order value for this delivery zone is ₹${minOrder}.`,
    });
    return;
  }

  res.json({
    lines,
    zone,
    selectedOption,
    totals,
    codAvailable: settings.cod_enabled && (zone ? Boolean(zone.cod_available) : true),
  });
});

router.post('/orders', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { items, address_id, delivery_option_id, coupon_code, payment_method, notes, idempotency_key } =
    req.body ?? {};

  if (payment_method !== 'cod' && payment_method !== 'razorpay') {
    res.status(400).json({ error: 'Please select a valid payment method.' });
    return;
  }

  // Prevent duplicate submission via idempotency key if supplied
  if (idempotency_key) {
    const existing = db
      .prepare('SELECT * FROM orders WHERE user_id = ? AND notes LIKE ? ORDER BY id DESC LIMIT 1')
      .get(req.authUser!.id, `%[idemp:${String(idempotency_key).slice(0, 40)}]%`) as
      | Record<string, unknown>
      | undefined;
    if (existing) {
      res.json({ order: hydrateOrder(existing) });
      return;
    }
  }

  const address = db
    .prepare('SELECT * FROM user_addresses WHERE id = ? AND user_id = ?')
    .get(Number(address_id), req.authUser!.id) as UserAddress | undefined;

  if (!address) {
    res.status(400).json({ error: 'Please select a valid delivery address.' });
    return;
  }

  const zone = getDeliveryZoneByPin(address.pin_code);
  if (!zone || !zone.is_serviceable) {
    res.status(400).json({
      error: `PIN code ${address.pin_code} is not currently serviceable for delivery.`,
    });
    return;
  }

  const settings = getStoreSettings();
  if (payment_method === 'cod' && (!settings.cod_enabled || !zone.cod_available)) {
    res.status(400).json({ error: 'Cash on Delivery is unavailable for this delivery zone.' });
    return;
  }

  const razorpayCfg = getRazorpayConfig();
  if (payment_method === 'razorpay' && !razorpayCfg.configured) {
    res.status(400).json({
      error:
        'Razorpay online payments require merchant API credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) to be configured on the server. Please select Cash on Delivery or configure Razorpay credentials.',
      code: 'RAZORPAY_UNCONFIGURED',
    });
    return;
  }

  const { lines, error } = resolveCheckoutItems(items);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const coupon = coupon_code ? getCouponByCode(String(coupon_code)) : null;
  if (coupon_code && !coupon) {
    res.status(400).json({ error: `Coupon "${coupon_code}" is invalid.` });
    return;
  }

  const selectedOption =
    zone.delivery_options.find((o) => o.id === delivery_option_id) ?? zone.delivery_options[0];
  const extraDelivery = selectedOption ? selectedOption.extra_charge : 0;

  const totals = calculateOrderTotals({
    items: lines.map((l) => ({
      unit_price: l.unit_price,
      quantity: l.quantity,
      category_id: l.category_id,
    })),
    coupon,
    deliveryChargeBase: zone.delivery_charge,
    freeDeliveryThreshold: zone.free_delivery_threshold,
    extraDeliveryCharge: extraDelivery,
    taxRatePercent: settings.tax_rate_percent,
  });

  if (totals.couponError) {
    res.status(400).json({ error: totals.couponError });
    return;
  }
  if (totals.subtotal < zone.min_order_value) {
    res.status(400).json({
      error: `Minimum order value for PIN ${zone.pin_code} is ₹${zone.min_order_value}.`,
    });
    return;
  }

  const orderNumber = generateOrderNumber();
  const safeNotes = [notes ? String(notes).trim() : '', idempotency_key ? `[idemp:${String(idempotency_key).slice(0, 40)}]` : '']
    .filter(Boolean)
    .join(' ');

  // If Razorpay, create Razorpay Order on server first
  let gatewayOrderId: string | null = null;
  let razorpayRaw: string | null = null;
  if (payment_method === 'razorpay') {
    try {
      const auth = Buffer.from(
        `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
      ).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(totals.grandTotal * 100),
          currency: 'INR',
          receipt: orderNumber,
          notes: {
            customer_email: req.authUser!.email,
            order_number: orderNumber,
          },
        }),
      });
      const rzpJson = (await rzpRes.json()) as Record<string, unknown>;
      if (!rzpRes.ok || !rzpJson.id) {
        res.status(502).json({
          error: 'Unable to initialize Razorpay payment order. Please check gateway credentials.',
        });
        return;
      }
      gatewayOrderId = String(rzpJson.id);
      razorpayRaw = JSON.stringify(rzpJson);
    } catch {
      res.status(502).json({
        error: 'Network error communicating with Razorpay payment gateway.',
      });
      return;
    }
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    // For COD, decrement stock immediately inside transaction; for Razorpay, verify stock now and decrement on verified payment
    if (payment_method === 'cod') {
      const decStmt = db.prepare(
        'UPDATE product_variants SET stock_qty = stock_qty - ?, updated_at = datetime(\'now\') WHERE id = ? AND stock_qty >= ?'
      );
      const txStmt = db.prepare(
        'INSERT INTO inventory_transactions (product_id, variant_id, change_qty, previous_qty, new_qty, reason, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      for (const line of lines) {
        const resUpdate = decStmt.run(line.quantity, line.variant_id, line.quantity);
        if (resUpdate.changes === 0) {
          throw new Error(`INSUFFICIENT_STOCK:${line.product_name}`);
        }
        txStmt.run(
          line.product_id,
          line.variant_id,
          -line.quantity,
          line.stock_qty,
          line.stock_qty - line.quantity,
          'order_placed_cod',
          orderNumber
        );
      }
    }

    const orderInfo = db
      .prepare(
        `INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_mobile,
          delivery_address_json, delivery_option, subtotal, discount_amount, coupon_code,
          delivery_charge, tax_amount, grand_total, payment_method, payment_status, order_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        req.authUser!.id,
        address.full_name,
        req.authUser!.email,
        address.mobile,
        JSON.stringify(address),
        selectedOption?.label || 'Standard Fresh Delivery',
        totals.subtotal,
        totals.discountAmount,
        coupon && totals.discountAmount > 0 ? coupon.code : null,
        totals.deliveryCharge,
        totals.taxAmount,
        totals.grandTotal,
        payment_method,
        payment_method === 'cod' ? 'cod_pending' : 'pending',
        payment_method === 'cod' ? 'Confirmed' : 'Order Placed',
        safeNotes || null
      );

    const orderId = Number(orderInfo.lastInsertRowid);
    const itemStmt = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, variant_id, product_name, pack_size, sku,
        unit_price, quantity, line_total, product_image
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const line of lines) {
      itemStmt.run(
        orderId,
        line.product_id,
        line.variant_id,
        line.product_name,
        line.pack_size,
        line.sku,
        line.unit_price,
        line.quantity,
        line.line_total,
        line.product_image
      );
    }

    db.prepare(
      'INSERT INTO payments (order_id, gateway, gateway_order_id, amount, currency, status, raw_response_json) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      orderId,
      payment_method === 'razorpay' ? 'razorpay' : 'cod',
      gatewayOrderId,
      totals.grandTotal,
      'INR',
      payment_method === 'cod' ? 'cod_pending' : 'created',
      razorpayRaw
    );

    if (payment_method === 'cod' && coupon && totals.discountAmount > 0) {
      db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').run(coupon.id);
      db.prepare(
        'INSERT INTO coupon_redemptions (coupon_id, order_id, user_id, discount_applied) VALUES (?, ?, ?, ?)'
      ).run(coupon.id, orderId, req.authUser!.id, totals.discountAmount);
    }

    if (payment_method === 'cod') {
      const userCart = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(req.authUser!.id) as
        | { id: number }
        | undefined;
      if (userCart) {
        db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(userCart.id);
      }
    }

    db.exec('COMMIT');

    const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<
      string,
      unknown
    >;
    res.status(201).json({
      order: hydrateOrder(createdRow),
      razorpayOrder:
        payment_method === 'razorpay'
          ? {
              keyId: razorpayCfg.keyId,
              orderId: gatewayOrderId,
              amount: Math.round(totals.grandTotal * 100),
              currency: 'INR',
            }
          : null,
    });
  } catch (err) {
    db.exec('ROLLBACK');
    const msg = err instanceof Error ? err.message : '';
    if (msg.startsWith('INSUFFICIENT_STOCK:')) {
      res.status(409).json({
        error: `Sorry, "${msg.split(':')[1]}" just ran out of available stock.`,
      });
      return;
    }
    throw err;
  }
});

router.post('/payments/razorpay/verify', requireAuth, (req: AuthenticatedRequest, res) => {
  const { order_number, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  const secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!secret) {
    res.status(400).json({ error: 'Razorpay verification secret is not configured.' });
    return;
  }

  const orderRow = db
    .prepare('SELECT * FROM orders WHERE order_number = ? AND user_id = ?')
    .get(String(order_number || ''), req.authUser!.id) as Record<string, unknown> | undefined;

  if (!orderRow) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (orderRow.payment_status === 'paid') {
    res.json({ verified: true, order: hydrateOrder(orderRow) });
    return;
  }

  const paymentRec = db
    .prepare('SELECT * FROM payments WHERE order_id = ? AND gateway_order_id = ?')
    .get(Number(orderRow.id), String(razorpay_order_id || '')) as
    | { id: number; gateway_order_id: string }
    | undefined;

  if (!paymentRec) {
    res.status(400).json({ error: 'Payment order mismatch.' });
    return;
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuf = Buffer.from(String(razorpay_signature || ''));
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    db.prepare('UPDATE orders SET payment_status = \'failed\', updated_at = datetime(\'now\') WHERE id = ?').run(
      Number(orderRow.id)
    );
    db.prepare('UPDATE payments SET status = \'failed\', updated_at = datetime(\'now\') WHERE id = ?').run(
      paymentRec.id
    );
    res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    return;
  }

  const orderItems = db
    .prepare('SELECT * FROM order_items WHERE order_id = ?')
    .all(Number(orderRow.id)) as { product_id: number; variant_id: number; quantity: number; product_name: string }[];

  db.exec('BEGIN IMMEDIATE');
  try {
    const decStmt = db.prepare(
      'UPDATE product_variants SET stock_qty = stock_qty - ?, updated_at = datetime(\'now\') WHERE id = ? AND stock_qty >= ?'
    );
    for (const item of orderItems) {
      const cur = db
        .prepare('SELECT stock_qty FROM product_variants WHERE id = ?')
        .get(item.variant_id) as { stock_qty: number };
      const upd = decStmt.run(item.quantity, item.variant_id, item.quantity);
      if (upd.changes === 0) {
        throw new Error(`INSUFFICIENT_STOCK:${item.product_name}`);
      }
      db.prepare(
        'INSERT INTO inventory_transactions (product_id, variant_id, change_qty, previous_qty, new_qty, reason, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(
        item.product_id,
        item.variant_id,
        -item.quantity,
        cur.stock_qty,
        cur.stock_qty - item.quantity,
        'order_paid_razorpay',
        String(orderRow.order_number)
      );
    }

    db.prepare(
      'UPDATE orders SET payment_status = \'paid\', order_status = \'Confirmed\', updated_at = datetime(\'now\') WHERE id = ?'
    ).run(Number(orderRow.id));

    db.prepare(
      `UPDATE payments SET
        gateway_payment_id = ?, gateway_signature = ?, status = 'paid', updated_at = datetime('now')
       WHERE id = ?`
    ).run(String(razorpay_payment_id), String(razorpay_signature), paymentRec.id);

    if (orderRow.coupon_code && Number(orderRow.discount_amount) > 0) {
      const coupon = getCouponByCode(String(orderRow.coupon_code));
      if (coupon) {
        db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').run(coupon.id);
        db.prepare(
          'INSERT INTO coupon_redemptions (coupon_id, order_id, user_id, discount_applied) VALUES (?, ?, ?, ?)'
        ).run(coupon.id, Number(orderRow.id), req.authUser!.id, Number(orderRow.discount_amount));
      }
    }

    const userCart = db.prepare('SELECT id FROM carts WHERE user_id = ?').get(req.authUser!.id) as
      | { id: number }
      | undefined;
    if (userCart) {
      db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(userCart.id);
    }

    db.exec('COMMIT');
    const updatedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(orderRow.id)) as Record<
      string,
      unknown
    >;
    res.json({ verified: true, order: hydrateOrder(updatedOrder) });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.post('/payments/razorpay/failed', requireAuth, (req: AuthenticatedRequest, res) => {
  const { order_number, reason } = req.body ?? {};
  const orderRow = db
    .prepare('SELECT id FROM orders WHERE order_number = ? AND user_id = ?')
    .get(String(order_number || ''), req.authUser!.id) as { id: number } | undefined;
  if (orderRow) {
    db.prepare(
      'UPDATE orders SET payment_status = \'failed\', updated_at = datetime(\'now\') WHERE id = ? AND payment_status = \'pending\''
    ).run(orderRow.id);
    db.prepare(
      'UPDATE payments SET status = \'failed\', raw_response_json = ?, updated_at = datetime(\'now\') WHERE order_id = ?'
    ).run(JSON.stringify({ reason: String(reason || 'Payment cancelled or failed') }), orderRow.id);
  }
  res.json({ recorded: true });
});

router.get('/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(req.authUser!.id) as Record<string, unknown>[];
  res.json({ orders: rows.map(hydrateOrder) });
});

router.get('/orders/:orderNumber', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare('SELECT * FROM orders WHERE order_number = ? AND user_id = ?')
    .get(req.params.orderNumber, req.authUser!.id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  res.json({ order: hydrateOrder(row) });
});

router.post('/orders/:orderNumber/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
  const row = db
    .prepare('SELECT * FROM orders WHERE order_number = ? AND user_id = ?')
    .get(req.params.orderNumber, req.authUser!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const order = hydrateOrder(row);
  if (!canCancelOrder(order.order_status)) {
    res.status(400).json({
      error: `Orders in "${order.order_status}" status cannot be cancelled directly. Please contact support for assistance.`,
    });
    return;
  }

  const reason = String(req.body?.reason || 'Cancelled by customer').trim();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE orders SET
        order_status = 'Cancelled', cancellation_requested = 1, cancellation_reason = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(reason, order.id);

    // Restore stock if order had already deducted stock (COD confirmed or Razorpay paid)
    if (order.payment_status === 'cod_pending' || order.payment_status === 'paid') {
      for (const item of order.items) {
        const cur = db
          .prepare('SELECT stock_qty FROM product_variants WHERE id = ?')
          .get(item.variant_id) as { stock_qty: number } | undefined;
        if (cur) {
          db.prepare('UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?').run(
            item.quantity,
            item.variant_id
          );
          db.prepare(
            'INSERT INTO inventory_transactions (product_id, variant_id, change_qty, previous_qty, new_qty, reason, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
          ).run(
            item.product_id,
            item.variant_id,
            item.quantity,
            cur.stock_qty,
            cur.stock_qty + item.quantity,
            'order_cancelled_restock',
            order.order_number
          );
        }
      }
    }

    db.exec('COMMIT');
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as Record<
      string,
      unknown
    >;
    res.json({ order: hydrateOrder(updated) });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

export default router;
