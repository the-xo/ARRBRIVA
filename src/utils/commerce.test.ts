import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  canCancelOrder,
  filterAndSortProducts,
  generateOrderNumber,
  validateEmail,
  validateIndianMobile,
  validatePinCode,
} from './commerce';
import type { Coupon, Product } from '../types';

test('validates Indian mobile numbers and PIN codes accurately', () => {
  assert.equal(validateIndianMobile('9876543210'), true);
  assert.equal(validateIndianMobile('+91 98765-43210'), true);
  assert.equal(validateIndianMobile('1234567890'), false);
  assert.equal(validateIndianMobile('98765'), false);

  assert.equal(validatePinCode('410501'), true);
  assert.equal(validatePinCode('400001'), true);
  assert.equal(validatePinCode('012345'), false);
  assert.equal(validatePinCode('41050'), false);

  assert.equal(validateEmail('customer@arrbriva.in'), true);
  assert.equal(validateEmail('invalid-email'), false);
});

test('generates ARB-YYYYMMDD-XXXX formatted order numbers', () => {
  const num = generateOrderNumber(new Date('2026-12-06T10:00:00Z'), 42);
  assert.equal(num, 'ARB-20261206-0042');
});

test('calculates subtotal, percentage coupon with cap, free delivery threshold, and total', () => {
  const coupon: Coupon = {
    id: 1,
    code: 'FRESH15',
    description: '15% off',
    discount_type: 'percentage',
    discount_value: 15,
    min_order_value: 200,
    max_discount: 100,
    category_id: null,
    usage_limit: 100,
    used_count: 5,
    expires_at: '2099-12-31T00:00:00Z',
    is_active: 1,
  };

  const result = calculateOrderTotals({
    items: [
      { unit_price: 120, quantity: 2, category_id: 2 },
      { unit_price: 60, quantity: 2, category_id: 1 },
    ],
    coupon,
    deliveryChargeBase: 40,
    freeDeliveryThreshold: 500,
    taxRatePercent: 0,
    now: new Date('2026-12-06T00:00:00Z'),
  });

  // Subtotal = 240 + 120 = 360. Discount = 15% of 360 = 54. Net = 306 (< 500 threshold -> delivery 40). Total = 346
  assert.equal(result.subtotal, 360);
  assert.equal(result.discountAmount, 54);
  assert.equal(result.deliveryCharge, 40);
  assert.equal(result.grandTotal, 346);
  assert.equal(result.couponError, undefined);
});

test('rejects expired coupon and applies free delivery above threshold', () => {
  const expired: Coupon = {
    id: 2,
    code: 'OLD20',
    description: 'Expired',
    discount_type: 'fixed',
    discount_value: 50,
    min_order_value: 100,
    max_discount: null,
    category_id: null,
    usage_limit: null,
    used_count: 0,
    expires_at: '2020-01-01T00:00:00Z',
    is_active: 1,
  };

  const result = calculateOrderTotals({
    items: [{ unit_price: 300, quantity: 2, category_id: 3 }],
    coupon: expired,
    deliveryChargeBase: 40,
    freeDeliveryThreshold: 500,
    taxRatePercent: 5,
    now: new Date('2026-12-06T00:00:00Z'),
  });

  assert.equal(result.subtotal, 600);
  assert.equal(result.discountAmount, 0);
  assert.equal(result.deliveryCharge, 0);
  assert.equal(result.taxAmount, 30);
  assert.equal(result.grandTotal, 630);
  assert.match(result.couponError ?? '', /expired/i);
});

test('filters and sorts products accurately', () => {
  const sample: Product[] = [
    {
      id: 1,
      name: 'Basil',
      slug: 'basil',
      category_id: 1,
      category_name: 'Fresh Herbs',
      category_slug: 'fresh-herbs',
      short_description: 'Sweet aromatic basil',
      full_description: 'Fresh basil leaves',
      nutrition_info: '',
      additional_info: '',
      main_image: '/assets/products/basil.jpg',
      gallery_images: [],
      is_active: 1,
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 0,
      popularity_score: 95,
      variants: [{ id: 1, product_id: 1, pack_size: '100g', price: 60, original_price: null, stock_qty: 20, low_stock_threshold: 5, sku: 'HERB-BAS-100', is_active: 1 }],
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    },
    {
      id: 2,
      name: 'Broccoli',
      slug: 'broccoli',
      category_id: 2,
      category_name: 'Exotic Vegetables',
      category_slug: 'exotic-vegetables',
      short_description: 'Crisp green florets',
      full_description: 'Fresh broccoli crown',
      nutrition_info: '',
      additional_info: '',
      main_image: '/assets/products/broccoli.jpg',
      gallery_images: [],
      is_active: 1,
      is_featured: 1,
      is_best_seller: 1,
      is_new_arrival: 1,
      popularity_score: 88,
      variants: [{ id: 2, product_id: 2, pack_size: '250g', price: 120, original_price: null, stock_qty: 0, low_stock_threshold: 5, sku: 'VEG-BRO-250', is_active: 1 }],
      created_at: '2026-12-05T00:00:00Z',
      updated_at: '2026-12-05T00:00:00Z',
    },
  ];

  const herbs = filterAndSortProducts(sample, { categorySlug: 'fresh-herbs', availability: 'in_stock' });
  assert.equal(herbs.length, 1);
  assert.equal(herbs[0].name, 'Basil');

  const outOfStock = filterAndSortProducts(sample, { availability: 'out_of_stock' });
  assert.equal(outOfStock.length, 1);
  assert.equal(outOfStock[0].name, 'Broccoli');

  const priceDesc = filterAndSortProducts(sample, { sort: 'price_desc' });
  assert.equal(priceDesc[0].name, 'Broccoli');

  assert.equal(canCancelOrder('Order Placed'), true);
  assert.equal(canCancelOrder('Out for Delivery'), false);
});
