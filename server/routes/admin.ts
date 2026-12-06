import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { db } from '../db';
import {
  clearSessionCookie,
  constantTimeCompareStrings,
  hashPassword,
  requireAdmin,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from '../auth';
import {
  getHomepageContent,
  getRazorpayConfig,
  getStoreSettings,
  hydrateOrder,
  hydrateProducts,
  logAdminAction,
} from '../helpers';
import { ORDER_STATUS_FLOW, validateEmail, validatePinCode } from '../../src/utils/commerce';

const router = Router();
const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

function getAdminEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getClaimedAdminSecret(): string | null {
  const row = db.prepare('SELECT value_hash FROM system_secrets WHERE key = ?').get('admin_passcode_hash') as
    | { value_hash: string }
    | undefined;
  return row?.value_hash ?? null;
}

// --- ADMIN AUTHENTICATION ---

router.get('/auth/status', (req: AuthenticatedRequest, res) => {
  const envPass = getAdminEnvPasscode();
  const claimedHash = getClaimedAdminSecret();
  const needsSetup = !envPass && !claimedHash;

  res.json({
    authenticated: req.authUser?.role === 'admin',
    user: req.authUser?.role === 'admin' ? req.authUser : null,
    needsSetup,
    envPasscodeConfigured: Boolean(envPass),
  });
});

router.post('/auth/claim', (req, res) => {
  const envPass = getAdminEnvPasscode();
  if (envPass) {
    res.status(403).json({
      error: 'Administrator passcode is configured via server environment variables. Use the login form.',
    });
    return;
  }
  const existingSecret = getClaimedAdminSecret();
  if (existingSecret) {
    res.status(403).json({ error: 'Initial administrator setup has already been completed.' });
    return;
  }

  const fullName = String(req.body?.full_name || 'Store Administrator').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const confirm = String(req.body?.confirm_password || '');

  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid administrator email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
    return;
  }
  if (password !== confirm) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const passHash = hashPassword(password);
  db.exec('BEGIN IMMEDIATE');
  try {
    const doubleCheck = getClaimedAdminSecret();
    if (doubleCheck) {
      db.exec('ROLLBACK');
      res.status(403).json({ error: 'Administrator setup already claimed.' });
      return;
    }

    db.prepare('INSERT INTO system_secrets (key, value_hash) VALUES (?, ?)').run(
      'admin_passcode_hash',
      passHash
    );

    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      | { id: number }
      | undefined;

    let adminUserId: number;
    if (existingUser) {
      db.prepare('UPDATE users SET full_name = ?, password_hash = ?, role = \'admin\', is_active = 1 WHERE id = ?').run(
        fullName,
        passHash,
        existingUser.id
      );
      adminUserId = existingUser.id;
    } else {
      const info = db
        .prepare(
          'INSERT INTO users (full_name, email, mobile, password_hash, role, is_active) VALUES (?, ?, \'\', ?, \'admin\', 1)'
        )
        .run(fullName, email, passHash);
      adminUserId = Number(info.lastInsertRowid);
    }

    logAdminAction(adminUserId, 'admin_account_claimed', 'user', adminUserId, { email });
    db.exec('COMMIT');

    const user = db
      .prepare('SELECT id, full_name, email, mobile, role, is_active, created_at FROM users WHERE id = ?')
      .get(adminUserId);

    const token = signSessionToken({ userId: adminUserId, role: 'admin', email });
    setSessionCookie(res, token);
    res.status(201).json({ user, token });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.post('/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  const envPass = getAdminEnvPasscode();
  const claimedHash = getClaimedAdminSecret();

  if (!envPass && !claimedHash) {
    res.status(400).json({ error: 'Administrator account has not been claimed yet. Complete initial setup first.' });
    return;
  }

  if (!password) {
    res.status(400).json({ error: 'Password / passcode is required.' });
    return;
  }

  if (envPass) {
    // Server env ADMIN_PASSCODE overrides any claimed hash
    if (!constantTimeCompareStrings(password, envPass)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    const adminEmail = validateEmail(email) ? email : 'admin@arrbriva.local';
    let adminUser = db.prepare('SELECT * FROM users WHERE role = \'admin\' ORDER BY id ASC LIMIT 1').get() as
      | { id: number; email: string }
      | undefined;
    if (!adminUser) {
      const info = db
        .prepare(
          'INSERT INTO users (full_name, email, mobile, password_hash, role, is_active) VALUES (?, ?, \'\', ?, \'admin\', 1)'
        )
        .run('Store Administrator', adminEmail, hashPassword(envPass));
      adminUser = { id: Number(info.lastInsertRowid), email: adminEmail };
    }
    const safeUser = db
      .prepare('SELECT id, full_name, email, mobile, role, is_active, created_at FROM users WHERE id = ?')
      .get(adminUser.id);
    const token = signSessionToken({ userId: adminUser.id, role: 'admin', email: adminUser.email });
    setSessionCookie(res, token);
    logAdminAction(adminUser.id, 'admin_login', 'session', adminUser.id);
    res.json({ user: safeUser, token });
    return;
  }

  if (!validateEmail(email)) {
    res.status(400).json({ error: 'Please enter your administrator email address.' });
    return;
  }

  const userRow = db
    .prepare('SELECT * FROM users WHERE email = ? AND role = \'admin\'')
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        mobile: string;
        password_hash: string;
        role: 'admin';
        is_active: number;
        created_at: string;
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid administrator email or password.' });
    return;
  }

  const token = signSessionToken({ userId: userRow.id, role: 'admin', email: userRow.email });
  setSessionCookie(res, token);
  logAdminAction(userRow.id, 'admin_login', 'session', userRow.id);

  const { password_hash: _ph, ...safeUser } = userRow;
  res.json({ user: safeUser, token });
});

router.post('/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

// Protect all routes below with requireAdmin
router.use(requireAdmin);

// --- ANALYTICS DASHBOARD ---

router.get('/analytics', (_req, res) => {
  const salesRow = db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN grand_total ELSE 0 END), 0) as total_sales,
        COUNT(*) as total_orders,
        SUM(CASE WHEN order_status IN ('Order Placed', 'Confirmed', 'Processing', 'Packed', 'Out for Delivery') THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN order_status = 'Delivered' THEN 1 ELSE 0 END) as delivered_orders,
        SUM(CASE WHEN order_status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled_orders
       FROM orders`
    )
    .get() as Record<string, number>;

  const customerCount = db
    .prepare('SELECT COUNT(*) as cnt FROM users WHERE role = \'customer\'')
    .get() as { cnt: number };

  const productCount = db
    .prepare('SELECT COUNT(*) as cnt FROM products WHERE is_active = 1')
    .get() as { cnt: number };

  const lowStockRows = db
    .prepare(
      `SELECT pv.id as variant_id, pv.sku, pv.pack_size, pv.stock_qty, pv.low_stock_threshold, p.name as product_name, p.id as product_id
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       WHERE pv.is_active = 1 AND p.is_active = 1 AND pv.stock_qty <= pv.low_stock_threshold
       ORDER BY pv.stock_qty ASC`
    )
    .all();

  const recentOrderRows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 8')
    .all() as Record<string, unknown>[];

  const dailySales = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as date,
              COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN grand_total ELSE 0 END), 0) as revenue,
              COUNT(*) as orders
       FROM orders
       GROUP BY substr(created_at, 1, 10)
       ORDER BY date DESC
       LIMIT 14`
    )
    .all()
    .reverse();

  const monthlySales = db
    .prepare(
      `SELECT substr(created_at, 1, 7) as month,
              COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN grand_total ELSE 0 END), 0) as revenue,
              COUNT(*) as orders
       FROM orders
       GROUP BY substr(created_at, 1, 7)
       ORDER BY month DESC
       LIMIT 12`
    )
    .all()
    .reverse();

  const statusBreakdown = db
    .prepare('SELECT order_status as status, COUNT(*) as count FROM orders GROUP BY order_status')
    .all();

  const topProducts = db
    .prepare(
      `SELECT oi.product_id, oi.product_name, SUM(oi.quantity) as units_sold, SUM(oi.line_total) as revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.order_status != 'Cancelled'
       GROUP BY oi.product_id, oi.product_name
       ORDER BY units_sold DESC
       LIMIT 6`
    )
    .all();

  res.json({
    metrics: {
      totalSales: Number(salesRow.total_sales ?? 0),
      totalOrders: Number(salesRow.total_orders ?? 0),
      pendingOrders: Number(salesRow.pending_orders ?? 0),
      deliveredOrders: Number(salesRow.delivered_orders ?? 0),
      cancelledOrders: Number(salesRow.cancelled_orders ?? 0),
      totalCustomers: Number(customerCount.cnt ?? 0),
      totalProducts: Number(productCount.cnt ?? 0),
      lowStockCount: lowStockRows.length,
    },
    lowStockProducts: lowStockRows,
    recentOrders: recentOrderRows.map(hydrateOrder),
    charts: {
      dailySales,
      monthlySales,
      statusBreakdown,
      topProducts,
    },
  });
});

// --- IMAGE UPLOAD ---

router.post('/upload', (req: AuthenticatedRequest, res) => {
  const { dataUrl, filename } = req.body ?? {};
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    res.status(400).json({ error: 'Invalid image payload.' });
    return;
  }
  const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Only PNG, JPG, and WebP images are supported.' });
    return;
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Image file size must be 5 MB or smaller.' });
    return;
  }

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
  const safeBase = String(filename || 'upload')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 24);
  const outName = `${safeBase || 'img'}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, outName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path.' });
    return;
  }

  fs.writeFileSync(resolved, buffer);
  const publicUrl = `/uploads/${outName}`;
  logAdminAction(req.authUser!.id, 'upload_image', 'media', outName, { publicUrl });
  res.status(201).json({ url: publicUrl });
});

// --- PRODUCTS CRUD ---

router.get('/products', (_req, res) => {
  const products = hydrateProducts('');
  res.json({ products });
});

router.post('/products', (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const name = String(b.name || '').trim();
  const slug = String(b.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim();
  const categoryId = Number(b.category_id);
  const shortDesc = String(b.short_description || '').trim();
  const fullDesc = String(b.full_description || '').trim();
  const nutritionInfo = String(b.nutrition_info || '').trim();
  const additionalInfo = String(b.additional_info || '').trim();
  const mainImage = String(b.main_image || '/assets/products/basil.jpg').trim();
  const galleryImages = Array.isArray(b.gallery_images) ? b.gallery_images : [mainImage];
  const variants = Array.isArray(b.variants) ? b.variants : [];

  if (!name || !slug || !categoryId) {
    res.status(400).json({ error: 'Product name, slug, and category are required.' });
    return;
  }
  if (variants.length === 0) {
    res.status(400).json({ error: 'At least one pack-size variant is required.' });
    return;
  }

  const dupSlug = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug);
  if (dupSlug) {
    res.status(409).json({ error: `A product with slug "${slug}" already exists.` });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const info = db
      .prepare(
        `INSERT INTO products (
          name, slug, category_id, short_description, full_description, nutrition_info, additional_info,
          main_image, gallery_images_json, is_active, is_featured, is_best_seller, is_new_arrival, popularity_score
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        slug,
        categoryId,
        shortDesc,
        fullDesc,
        nutritionInfo,
        additionalInfo,
        mainImage,
        JSON.stringify(galleryImages),
        b.is_active ? 1 : 0,
        b.is_featured ? 1 : 0,
        b.is_best_seller ? 1 : 0,
        b.is_new_arrival ? 1 : 0,
        Number(b.popularity_score ?? 60)
      );
    const productId = Number(info.lastInsertRowid);

    const vStmt = db.prepare(
      `INSERT INTO product_variants (product_id, pack_size, price, original_price, stock_qty, low_stock_threshold, sku, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const v of variants) {
      const packSize = String(v.pack_size || '').trim();
      const price = Number(v.price);
      const originalPrice = v.original_price ? Number(v.original_price) : null;
      const stockQty = Math.max(0, Math.floor(Number(v.stock_qty ?? 0)));
      const threshold = Math.max(0, Math.floor(Number(v.low_stock_threshold ?? 8)));
      const sku = String(v.sku || `${slug.toUpperCase()}-${packSize.toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`);
      if (!packSize || Number.isNaN(price) || price < 0) {
        throw new Error('INVALID_VARIANT');
      }
      vStmt.run(productId, packSize, price, originalPrice, stockQty, threshold, sku, v.is_active === 0 ? 0 : 1);
    }

    logAdminAction(req.authUser!.id, 'create_product', 'product', productId, { name, slug });
    db.exec('COMMIT');
    const created = hydrateProducts('WHERE p.id = ?', [productId])[0];
    res.status(201).json({ product: created });
  } catch (err) {
    db.exec('ROLLBACK');
    if (err instanceof Error && err.message === 'INVALID_VARIANT') {
      res.status(400).json({ error: 'All pack-size variants must have a valid size label and non-negative price.' });
      return;
    }
    throw err;
  }
});

router.put('/products/:id', (req: AuthenticatedRequest, res) => {
  const productId = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const b = req.body ?? {};
  const name = String(b.name || '').trim();
  const slug = String(b.slug || '').trim();
  const categoryId = Number(b.category_id);
  const variants = Array.isArray(b.variants) ? b.variants : [];

  if (!name || !slug || !categoryId || variants.length === 0) {
    res.status(400).json({ error: 'Name, slug, category, and at least one pack variant are required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      `UPDATE products SET
        name = ?, slug = ?, category_id = ?, short_description = ?, full_description = ?,
        nutrition_info = ?, additional_info = ?, main_image = ?, gallery_images_json = ?,
        is_active = ?, is_featured = ?, is_best_seller = ?, is_new_arrival = ?,
        updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      name,
      slug,
      categoryId,
      String(b.short_description || '').trim(),
      String(b.full_description || '').trim(),
      String(b.nutrition_info || '').trim(),
      String(b.additional_info || '').trim(),
      String(b.main_image || '').trim(),
      JSON.stringify(Array.isArray(b.gallery_images) ? b.gallery_images : [b.main_image]),
      b.is_active ? 1 : 0,
      b.is_featured ? 1 : 0,
      b.is_best_seller ? 1 : 0,
      b.is_new_arrival ? 1 : 0,
      productId
    );

    const existingVariantIds = new Set(
      (db.prepare('SELECT id FROM product_variants WHERE product_id = ?').all(productId) as { id: number }[]).map(
        (r) => r.id
      )
    );
    const keepIds = new Set<number>();

    for (const v of variants) {
      const packSize = String(v.pack_size || '').trim();
      const price = Number(v.price);
      const originalPrice = v.original_price ? Number(v.original_price) : null;
      const stockQty = Math.max(0, Math.floor(Number(v.stock_qty ?? 0)));
      const threshold = Math.max(0, Math.floor(Number(v.low_stock_threshold ?? 8)));
      const sku = String(v.sku || '').trim();

      if (v.id && existingVariantIds.has(Number(v.id))) {
        keepIds.add(Number(v.id));
        db.prepare(
          `UPDATE product_variants SET
            pack_size = ?, price = ?, original_price = ?, stock_qty = ?,
            low_stock_threshold = ?, sku = ?, is_active = ?, updated_at = datetime('now')
           WHERE id = ? AND product_id = ?`
        ).run(packSize, price, originalPrice, stockQty, threshold, sku, v.is_active === 0 ? 0 : 1, Number(v.id), productId);
      } else {
        const resIns = db
          .prepare(
            `INSERT INTO product_variants (product_id, pack_size, price, original_price, stock_qty, low_stock_threshold, sku, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            productId,
            packSize,
            price,
            originalPrice,
            stockQty,
            threshold,
            sku || `${slug.toUpperCase()}-${packSize.toUpperCase()}-${crypto.randomBytes(2).toString('hex')}`,
            v.is_active === 0 ? 0 : 1
          );
        keepIds.add(Number(resIns.lastInsertRowid));
      }
    }

    // Soft-deactivate variants removed in UI if referenced by orders, else delete
    for (const oldId of existingVariantIds) {
      if (!keepIds.has(oldId)) {
        const ref = db.prepare('SELECT 1 FROM order_items WHERE variant_id = ? LIMIT 1').get(oldId);
        if (ref) {
          db.prepare('UPDATE product_variants SET is_active = 0 WHERE id = ?').run(oldId);
        } else {
          db.prepare('DELETE FROM product_variants WHERE id = ?').run(oldId);
        }
      }
    }

    logAdminAction(req.authUser!.id, 'update_product', 'product', productId, { name });
    db.exec('COMMIT');
    const updated = hydrateProducts('WHERE p.id = ?', [productId])[0];
    res.json({ product: updated });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

router.delete('/products/:id', (req: AuthenticatedRequest, res) => {
  const productId = Number(req.params.id);
  const ref = db.prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1').get(productId);
  if (ref) {
    // Archive instead of destroying historical order references
    db.prepare('UPDATE products SET is_active = 0, updated_at = datetime(\'now\') WHERE id = ?').run(productId);
    logAdminAction(req.authUser!.id, 'archive_product', 'product', productId);
    res.json({ archived: true, message: 'Product has past orders, so it was deactivated instead of deleted.' });
    return;
  }
  const info = db.prepare('DELETE FROM products WHERE id = ?').run(productId);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  logAdminAction(req.authUser!.id, 'delete_product', 'product', productId);
  res.json({ deleted: true });
});

// --- CATEGORIES CRUD ---

router.get('/categories', (_req, res) => {
  const categories = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count
       FROM categories c ORDER BY c.display_order ASC, c.id ASC`
    )
    .all();
  res.json({ categories });
});

router.post('/categories', (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const name = String(b.name || '').trim();
  const slug = String(b.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).trim();
  if (!name || !slug) {
    res.status(400).json({ error: 'Category name and slug are required.' });
    return;
  }
  const info = db
    .prepare(
      'INSERT INTO categories (name, slug, description, image_url, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name, slug, String(b.description || ''), String(b.image_url || ''), Number(b.display_order ?? 1), b.is_active === 0 ? 0 : 1);
  logAdminAction(req.authUser!.id, 'create_category', 'category', Number(info.lastInsertRowid), { name });
  res.status(201).json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid) });
});

router.put('/categories/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const name = String(b.name || '').trim();
  const slug = String(b.slug || '').trim();
  if (!name || !slug) {
    res.status(400).json({ error: 'Category name and slug are required.' });
    return;
  }
  db.prepare(
    `UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, display_order = ?, is_active = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, slug, String(b.description || ''), String(b.image_url || ''), Number(b.display_order ?? 1), b.is_active === 0 ? 0 : 1, id);
  logAdminAction(req.authUser!.id, 'update_category', 'category', id, { name });
  res.json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
});

router.delete('/categories/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM products WHERE category_id = ?').get(id) as {
    cnt: number;
  };
  if (countRow.cnt > 0) {
    res.status(400).json({
      error: `Cannot delete category while ${countRow.cnt} product(s) still belong to it. Reassign or remove those products first.`,
    });
    return;
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  logAdminAction(req.authUser!.id, 'delete_category', 'category', id);
  res.json({ deleted: true });
});

// --- INVENTORY MANAGEMENT ---

router.get('/inventory', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT pv.*, p.name as product_name, p.slug as product_slug, p.main_image, c.name as category_name
       FROM product_variants pv
       JOIN products p ON p.id = pv.product_id
       JOIN categories c ON c.id = p.category_id
       ORDER BY pv.stock_qty ASC, p.name ASC`
    )
    .all();
  const transactions = db
    .prepare(
      `SELECT it.*, p.name as product_name, pv.pack_size, pv.sku
       FROM inventory_transactions it
       JOIN products p ON p.id = it.product_id
       JOIN product_variants pv ON pv.id = it.variant_id
       ORDER BY it.created_at DESC, it.id DESC LIMIT 40`
    )
    .all();
  res.json({ inventory: rows, transactions });
});

router.post('/inventory/adjust', (req: AuthenticatedRequest, res) => {
  const variantId = Number(req.body?.variant_id);
  const mode = String(req.body?.mode || 'set'); // 'add' | 'remove' | 'set'
  const amount = Math.floor(Number(req.body?.amount ?? 0));
  const threshold = req.body?.low_stock_threshold !== undefined ? Math.max(0, Math.floor(Number(req.body.low_stock_threshold))) : null;
  const reason = String(req.body?.reason || 'manual_adjustment').trim();

  if (amount < 0 || Number.isNaN(amount)) {
    res.status(400).json({ error: 'Adjustment quantity must be a non-negative integer.' });
    return;
  }

  const variant = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(variantId) as
    | { id: number; product_id: number; stock_qty: number; low_stock_threshold: number }
    | undefined;
  if (!variant) {
    res.status(404).json({ error: 'Variant not found.' });
    return;
  }

  let newQty = variant.stock_qty;
  if (mode === 'add') newQty = variant.stock_qty + amount;
  else if (mode === 'remove') newQty = variant.stock_qty - amount;
  else newQty = amount;

  if (newQty < 0) {
    res.status(400).json({ error: 'Stock quantity cannot become negative.' });
    return;
  }

  const changeQty = newQty - variant.stock_qty;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'UPDATE product_variants SET stock_qty = ?, low_stock_threshold = COALESCE(?, low_stock_threshold), updated_at = datetime(\'now\') WHERE id = ?'
    ).run(newQty, threshold, variantId);

    if (changeQty !== 0) {
      db.prepare(
        'INSERT INTO inventory_transactions (product_id, variant_id, change_qty, previous_qty, new_qty, reason, admin_user_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(variant.product_id, variantId, changeQty, variant.stock_qty, newQty, reason, req.authUser!.id);
    }

    logAdminAction(req.authUser!.id, 'adjust_inventory', 'variant', variantId, {
      previous_qty: variant.stock_qty,
      new_qty: newQty,
      reason,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({ variant: db.prepare('SELECT * FROM product_variants WHERE id = ?').get(variantId) });
});

// --- ORDER MANAGEMENT ---

router.get('/orders', (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();
  const paymentStatus = String(req.query.paymentStatus || '').trim();

  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all() as Record<
    string,
    unknown
  >[];
  let orders = rows.map(hydrateOrder);

  if (search) {
    orders = orders.filter(
      (o) =>
        o.order_number.toLowerCase().includes(search) ||
        o.customer_name.toLowerCase().includes(search) ||
        o.customer_email.toLowerCase().includes(search) ||
        o.customer_mobile.toLowerCase().includes(search)
    );
  }
  if (status && status !== 'all') {
    orders = orders.filter((o) => o.order_status === status);
  }
  if (paymentStatus && paymentStatus !== 'all') {
    orders = orders.filter((o) => o.payment_status === paymentStatus);
  }

  res.json({ orders });
});

router.patch('/orders/:id/status', (req: AuthenticatedRequest, res) => {
  const orderId = Number(req.params.id);
  const newStatus = String(req.body?.order_status || '');
  const newPaymentStatus = req.body?.payment_status ? String(req.body.payment_status) : null;

  const validStatuses = [...ORDER_STATUS_FLOW, 'Cancelled'];
  if (!validStatuses.includes(newStatus as (typeof validStatuses)[number])) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  db.prepare(
    'UPDATE orders SET order_status = ?, payment_status = COALESCE(?, payment_status), updated_at = datetime(\'now\') WHERE id = ?'
  ).run(newStatus, newPaymentStatus, orderId);

  logAdminAction(req.authUser!.id, 'update_order_status', 'order', orderId, {
    order_number: existing.order_number,
    order_status: newStatus,
    payment_status: newPaymentStatus,
  });

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
  res.json({ order: hydrateOrder(updated) });
});

router.post('/orders/:id/refund', (req: AuthenticatedRequest, res) => {
  const orderId = Number(req.params.id);
  const refundStatus = String(req.body?.refund_status || 'processed');
  const refundAmount = Number(req.body?.refund_amount ?? 0);

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
    | Record<string, unknown>
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(
      'UPDATE payments SET refund_status = ?, refund_amount = ?, status = \'refunded\', updated_at = datetime(\'now\') WHERE order_id = ?'
    ).run(refundStatus, refundAmount || Number(order.grand_total), orderId);

    db.prepare(
      'UPDATE orders SET payment_status = \'refunded\', order_status = \'Cancelled\', updated_at = datetime(\'now\') WHERE id = ?'
    ).run(orderId);

    logAdminAction(req.authUser!.id, 'process_refund', 'order', orderId, {
      refund_status: refundStatus,
      refund_amount: refundAmount || Number(order.grand_total),
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
  res.json({ order: hydrateOrder(updated) });
});

// --- CUSTOMERS & PAYMENTS ---

router.get('/customers', (_req, res) => {
  const customers = db
    .prepare(
      `SELECT
        u.id, u.full_name, u.email, u.mobile, u.is_active, u.created_at,
        COUNT(o.id) as order_count,
        COALESCE(SUM(CASE WHEN o.order_status != 'Cancelled' THEN o.grand_total ELSE 0 END), 0) as total_spent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       WHERE u.role = 'customer'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    )
    .all();
  res.json({ customers });
});

router.patch('/customers/:id/status', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const isActive = req.body?.is_active ? 1 : 0;
  db.prepare('UPDATE users SET is_active = ?, updated_at = datetime(\'now\') WHERE id = ? AND role = \'customer\'').run(
    isActive,
    id
  );
  logAdminAction(req.authUser!.id, 'toggle_customer_status', 'user', id, { is_active: isActive });
  res.json({ success: true });
});

router.get('/payments', (_req, res) => {
  const payments = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_name, o.customer_email, o.order_status
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all();
  res.json({ payments, gatewayStatus: getRazorpayConfig() });
});

// --- COUPONS ---

router.get('/coupons', (_req, res) => {
  const coupons = db
    .prepare(
      `SELECT c.*, cat.name as category_name
       FROM coupons c
       LEFT JOIN categories cat ON cat.id = c.category_id
       ORDER BY c.id DESC`
    )
    .all();
  res.json({ coupons });
});

router.post('/coupons', (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const code = String(b.code || '').trim().toUpperCase();
  const discountType = b.discount_type === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(b.discount_value);
  if (!code || Number.isNaN(discountValue) || discountValue <= 0) {
    res.status(400).json({ error: 'Valid coupon code and positive discount value are required.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_value, max_discount, category_id, usage_limit, expires_at, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      code,
      String(b.description || ''),
      discountType,
      discountValue,
      Number(b.min_order_value ?? 0),
      b.max_discount ? Number(b.max_discount) : null,
      b.category_id ? Number(b.category_id) : null,
      b.usage_limit ? Number(b.usage_limit) : null,
      b.expires_at ? String(b.expires_at) : null,
      b.is_active === 0 ? 0 : 1
    );

  logAdminAction(req.authUser!.id, 'create_coupon', 'coupon', Number(info.lastInsertRowid), { code });
  res.status(201).json({ coupon: db.prepare('SELECT * FROM coupons WHERE id = ?').get(info.lastInsertRowid) });
});

router.put('/coupons/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const code = String(b.code || '').trim().toUpperCase();
  const discountType = b.discount_type === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(b.discount_value);
  if (!code || Number.isNaN(discountValue) || discountValue <= 0) {
    res.status(400).json({ error: 'Valid coupon code and discount value are required.' });
    return;
  }
  db.prepare(
    `UPDATE coupons SET code = ?, description = ?, discount_type = ?, discount_value = ?, min_order_value = ?,
     max_discount = ?, category_id = ?, usage_limit = ?, expires_at = ?, is_active = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    code,
    String(b.description || ''),
    discountType,
    discountValue,
    Number(b.min_order_value ?? 0),
    b.max_discount ? Number(b.max_discount) : null,
    b.category_id ? Number(b.category_id) : null,
    b.usage_limit ? Number(b.usage_limit) : null,
    b.expires_at ? String(b.expires_at) : null,
    b.is_active === 0 ? 0 : 1,
    id
  );
  logAdminAction(req.authUser!.id, 'update_coupon', 'coupon', id, { code });
  res.json({ coupon: db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) });
});

router.delete('/coupons/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
  logAdminAction(req.authUser!.id, 'delete_coupon', 'coupon', id);
  res.json({ deleted: true });
});

// --- HOMEPAGE CONTENT, DELIVERY ZONES, STORE SETTINGS ---

router.get('/homepage', (_req, res) => {
  res.json({ homepage: getHomepageContent() });
});

router.put('/homepage', (req: AuthenticatedRequest, res) => {
  const content = req.body?.homepage;
  if (!content || typeof content !== 'object') {
    res.status(400).json({ error: 'Invalid homepage content payload.' });
    return;
  }
  db.prepare(
    `INSERT INTO homepage_content (key, value_json, updated_at) VALUES ('main', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(content));
  logAdminAction(req.authUser!.id, 'update_homepage', 'homepage_content', 'main');
  res.json({ homepage: getHomepageContent() });
});

router.get('/delivery-zones', (_req, res) => {
  const rows = db.prepare('SELECT * FROM delivery_zones ORDER BY pin_code ASC').all() as Record<
    string,
    unknown
  >[];
  const zones = rows.map((r) => ({
    ...r,
    delivery_options: JSON.parse(String(r.delivery_options_json || '[]')),
  }));
  res.json({ zones });
});

router.post('/delivery-zones', (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const pinCode = String(b.pin_code || '').trim();
  if (!validatePinCode(pinCode)) {
    res.status(400).json({ error: 'Please provide a valid 6-digit Indian PIN code.' });
    return;
  }
  const options = Array.isArray(b.delivery_options)
    ? b.delivery_options
    : [
        {
          id: 'standard',
          label: 'Standard Fresh Delivery',
          description: 'Delivered within 4–8 hours or next morning slot',
          extra_charge: 0,
        },
      ];

  const info = db
    .prepare(
      `INSERT INTO delivery_zones (
        pin_code, city, state, delivery_charge, free_delivery_threshold,
        min_order_value, estimated_delivery_text, delivery_options_json, cod_available, is_serviceable
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      pinCode,
      String(b.city || '').trim(),
      String(b.state || '').trim(),
      Number(b.delivery_charge ?? 40),
      Number(b.free_delivery_threshold ?? 500),
      Number(b.min_order_value ?? 100),
      String(b.estimated_delivery_text || 'Same-day or next-morning delivery'),
      JSON.stringify(options),
      b.cod_available === 0 ? 0 : 1,
      b.is_serviceable === 0 ? 0 : 1
    );
  logAdminAction(req.authUser!.id, 'create_delivery_zone', 'delivery_zone', pinCode);
  res.status(201).json({ zone: db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(info.lastInsertRowid) });
});

router.put('/delivery-zones/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body ?? {};
  const pinCode = String(b.pin_code || '').trim();
  if (!validatePinCode(pinCode)) {
    res.status(400).json({ error: 'Invalid 6-digit Indian PIN code.' });
    return;
  }
  db.prepare(
    `UPDATE delivery_zones SET
      pin_code = ?, city = ?, state = ?, delivery_charge = ?, free_delivery_threshold = ?,
      min_order_value = ?, estimated_delivery_text = ?, delivery_options_json = ?,
      cod_available = ?, is_serviceable = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    pinCode,
    String(b.city || '').trim(),
    String(b.state || '').trim(),
    Number(b.delivery_charge ?? 40),
    Number(b.free_delivery_threshold ?? 500),
    Number(b.min_order_value ?? 100),
    String(b.estimated_delivery_text || ''),
    JSON.stringify(Array.isArray(b.delivery_options) ? b.delivery_options : []),
    b.cod_available ? 1 : 0,
    b.is_serviceable ? 1 : 0,
    id
  );
  logAdminAction(req.authUser!.id, 'update_delivery_zone', 'delivery_zone', pinCode);
  res.json({ zone: db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(id) });
});

router.delete('/delivery-zones/:id', (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM delivery_zones WHERE id = ?').run(id);
  logAdminAction(req.authUser!.id, 'delete_delivery_zone', 'delivery_zone', id);
  res.json({ deleted: true });
});

router.get('/settings', (_req, res) => {
  res.json({ settings: getStoreSettings(), razorpay: getRazorpayConfig() });
});

router.put('/settings', (req: AuthenticatedRequest, res) => {
  const settings = req.body?.settings;
  if (!settings || typeof settings !== 'object') {
    res.status(400).json({ error: 'Invalid settings payload.' });
    return;
  }
  db.prepare(
    `INSERT INTO store_settings (key, value_json, updated_at) VALUES ('main', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(settings));
  logAdminAction(req.authUser!.id, 'update_store_settings', 'store_settings', 'main');
  res.json({ settings: getStoreSettings() });
});

router.get('/inquiries', (_req, res) => {
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all();
  const subscribers = db.prepare('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC').all();
  res.json({ messages, subscribers });
});

router.get('/logs', (_req, res) => {
  const logs = db
    .prepare(
      `SELECT l.*, u.email as admin_email
       FROM admin_activity_logs l
       LEFT JOIN users u ON u.id = l.admin_user_id
       ORDER BY l.created_at DESC, l.id DESC LIMIT 60`
    )
    .all();
  res.json({ logs });
});

export default router;
