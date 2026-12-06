import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Heart,
  Minus,
  Plus,
  ShoppingCart,
  Sprout,
  ShieldCheck,
  PackageCheck,
  Star,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Product, ProductReview } from '../types';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../utils/commerce';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isInWishlist, user, showToast } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedImage, setSelectedImage] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<number>(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'nutrition' | 'reviews'>('description');

  // Review form state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    (async () => {
      try {
        const data = await apiRequest<{
          product: Product;
          reviews: ProductReview[];
          related: Product[];
        }>(`/api/products/${slug}`);
        if (!active) return;
        setProduct(data.product);
        setReviews(data.reviews);
        setRelated(data.related);
        setSelectedImage(data.product.main_image);
        const firstActive = data.product.variants.find((v) => v.is_active) ?? data.product.variants[0];
        setSelectedVariantId(firstActive?.id ?? 0);
        setQuantity(1);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load product');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (user?.full_name && !revName) {
      setRevName(user.full_name);
    }
  }, [user, revName]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="aspect-square bg-[#E5E7EB] rounded-xl animate-pulse" />
        <div className="space-y-4">
          <div className="h-8 bg-[#E5E7EB] rounded w-2/3 animate-pulse" />
          <div className="h-20 bg-[#E5E7EB] rounded animate-pulse" />
          <div className="h-12 bg-[#E5E7EB] rounded w-1/2 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#1F2937]">Product Unavailable</h1>
        <p className="text-sm text-[#6B7280] mt-2">{error || 'This product could not be found.'}</p>
        <Link
          to="/shop"
          className="mt-6 inline-block px-5 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-medium"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  const activeVariants = product.variants.filter((v) => v.is_active);
  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) ?? activeVariants[0];
  const inStock = (selectedVariant?.stock_qty ?? 0) > 0;
  const maxQty = Math.max(1, selectedVariant?.stock_qty ?? 1);
  const wishlisted = isInWishlist(product.id);
  const gallery = Array.from(new Set([product.main_image, ...product.gallery_images].filter(Boolean)));

  const handleAddToCart = async () => {
    if (!selectedVariant || !inStock) return;
    await addToCart(selectedVariant.id, quantity, true);
  };

  const handleBuyNow = async () => {
    if (!selectedVariant || !inStock) return;
    const ok = await addToCart(selectedVariant.id, quantity, false);
    if (ok) navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingReview) return;
    setSubmittingReview(true);
    try {
      const data = await apiRequest<{ review: ProductReview }>(
        `/api/products/${product.slug}/reviews`,
        {
          method: 'POST',
          body: JSON.stringify({
            reviewer_name: revName,
            rating: revRating,
            title: revTitle,
            comment: revComment,
          }),
        }
      );
      setReviews((prev) => [data.review, ...prev]);
      setRevTitle('');
      setRevComment('');
      showToast('Thank you! Your review has been published.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const avgRating =
    reviews.length > 0
      ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
      : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-20 sm:pb-12">
      <SeoHead
        title={`${product.name} — ${product.category_name} | ARRBRIVA`}
        description={product.short_description}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.full_description || product.short_description,
          category: product.category_name,
          sku: selectedVariant?.sku,
          offers: selectedVariant
            ? {
                '@type': 'Offer',
                priceCurrency: 'INR',
                price: selectedVariant.price,
                availability: inStock
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
              }
            : undefined,
        }}
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#6B7280] flex items-center gap-2 mb-6 flex-wrap">
        <Link to="/" className="hover:text-[#1B4332]">Home</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/category/${product.category_slug}`} className="hover:text-[#1B4332]">
          {product.category_name}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#1F2937] font-medium">{product.name}</span>
      </nav>

      {/* Main Split Module */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        {/* LEFT: Image Gallery */}
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E7EB] rounded-xl aspect-square flex items-center justify-center p-6 overflow-hidden">
            <img
              src={selectedImage || product.main_image}
              alt={product.name}
              className="w-full h-full object-contain mix-blend-multiply brightness-[1.03] contrast-[1.03]"
            />
          </div>
          {gallery.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={imgUrl + idx}
                  type="button"
                  onClick={() => setSelectedImage(imgUrl)}
                  aria-label={`View thumbnail ${idx + 1}`}
                  className={`w-20 h-20 rounded-lg border bg-white p-1.5 shrink-0 ${
                    selectedImage === imgUrl
                      ? 'border-[#1B4332] ring-2 ring-[#1B4332]/20'
                      : 'border-[#E5E7EB]'
                  }`}
                >
                  <img src={imgUrl} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Contiguous Purchase Module */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6B7280] mb-1">
              <Link to={`/category/${product.category_slug}`} className="text-[#2D6A4F] font-semibold hover:underline">
                {product.category_name}
              </Link>
              {selectedVariant && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{selectedVariant.sku}</span>
                </>
              )}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F2937]">
              {product.name}
            </h1>

            {/* Rating only shown from real database reviews */}
            <div className="mt-2 flex items-center gap-2 text-sm">
              {avgRating !== null ? (
                <>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#1B4332]">
                    <Star className="w-4 h-4 fill-current" />
                    <span className="tabular-nums">{avgRating}</span>
                  </span>
                  <span className="text-[#6B7280] tabular-nums">
                    ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                  </span>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="text-xs text-[#6B7280] hover:text-[#1B4332] underline underline-offset-2"
                >
                  No reviews yet — Be the first to review
                </button>
              )}
            </div>

            <p className="mt-4 text-sm sm:text-base text-[#4B5563] leading-relaxed">
              {product.short_description}
            </p>
          </div>

          <div className="pt-4 border-t border-[#F3F4F6] flex items-baseline gap-3 tabular-nums">
            <span className="text-3xl font-bold text-[#1F2937]" data-testid="pdp-price">
              {selectedVariant ? formatINR(selectedVariant.price) : '—'}
            </span>
            {selectedVariant?.original_price && selectedVariant.original_price > selectedVariant.price && (
              <span className="text-base text-[#9CA3AF] line-through">
                {formatINR(selectedVariant.original_price)}
              </span>
            )}
            <span
              className={`ml-auto text-xs font-semibold ${
                inStock ? 'text-[#2D6A4F]' : 'text-[#B91C1C]'
              }`}
            >
              {inStock
                ? `In Stock (${selectedVariant.stock_qty} available)`
                : 'Currently Out of Stock'}
            </span>
          </div>

          {/* Pack Size Selector */}
          <div>
            <p className="text-xs font-semibold text-[#374151] mb-2.5">Pack Size</p>
            <div className="flex flex-wrap gap-2.5" role="group" aria-label="Select pack size">
              {activeVariants.map((v) => {
                const selected = v.id === selectedVariant?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(v.id);
                      setQuantity(1);
                    }}
                    className={`px-4 py-2.5 rounded-lg border text-left transition-colors ${
                      selected
                        ? 'border-[#1B4332] bg-[#EEF4EC] text-[#1B4332]'
                        : 'border-[#E5E7EB] hover:border-[#9CA3AF] text-[#374151]'
                    }`}
                  >
                    <div className="text-sm font-semibold">{v.pack_size}</div>
                    <div className="text-xs tabular-nums opacity-85">{formatINR(v.price)}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <span className="text-xs font-semibold text-[#374151]">Quantity</span>
              <div className="inline-flex items-center border border-[#D1D5DB] rounded-md">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-[#374151] hover:bg-[#F3F4F6]"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  className="p-2.5 text-[#374151] hover:bg-[#F3F4F6]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleAddToCart}
                className="flex-1 py-3 px-5 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                className={`p-3 rounded-md border transition-colors ${
                  wishlisted
                    ? 'border-[#1B4332] bg-[#EEF4EC] text-[#1B4332]'
                    : 'border-[#D1D5DB] text-[#374151] hover:border-[#1B4332]'
                }`}
              >
                <Heart className="w-5 h-5" fill={wishlisted ? 'currentColor' : 'none'} />
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={handleBuyNow}
              className="w-full py-2.5 px-5 rounded-md border border-[#1B4332] text-[#1B4332] hover:bg-[#EEF4EC] disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Zap className="w-4 h-4" />
              <span>Buy Now</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#F3F4F6] text-center text-xs text-[#4B5563]">
            <div className="flex flex-col items-center gap-1">
              <Sprout className="w-4 h-4 text-[#2D6A4F]" />
              <span>Fresh Produce</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <PackageCheck className="w-4 h-4 text-[#2D6A4F]" />
              <span>Cleanly Packed</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
              <span>Quality Checked</span>
            </div>
          </div>
        </div>
      </div>

      {/* BELOW: Tabs (Description / Additional & Nutrition / Reviews) */}
      <section className="mt-12 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="flex border-b border-[#E5E7EB] overflow-x-auto" role="tablist">
          {[
            { id: 'description', label: 'Product Description' },
            { id: 'nutrition', label: 'Additional & Nutritional Info' },
            { id: 'reviews', label: `Customer Reviews (${reviews.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-6 py-3.5 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-[#1B4332] text-[#1B4332] bg-[#FAF9F5]'
                  : 'border-transparent text-[#6B7280] hover:text-[#1F2937]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === 'description' && (
            <div className="prose max-w-none text-sm sm:text-base text-[#374151] leading-relaxed space-y-3">
              <p>{product.full_description || product.short_description}</p>
            </div>
          )}

          {activeTab === 'nutrition' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
              <div>
                <h3 className="font-semibold text-[#1F2937] mb-2">Nutritional Information</h3>
                <p className="text-[#4B5563] leading-relaxed">
                  {product.nutrition_info || 'Natural fresh produce nutrition varies slightly by seasonal harvest.'}
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-[#1F2937] mb-2">Storage & Handling</h3>
                <p className="text-[#4B5563] leading-relaxed">
                  {product.additional_info || 'Keep refrigerated between 2°C and 4°C after delivery.'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="space-y-4">
                <h3 className="font-semibold text-base text-[#1F2937]">Customer Reviews</h3>
                {reviews.length === 0 ? (
                  <p className="text-sm text-[#6B7280]">
                    No reviews yet for {product.name}. Share your experience using the form.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {reviews.map((r) => (
                      <div key={r.id} className="border border-[#E5E7EB] rounded-lg p-4">
                        <div className="flex items-center justify-between text-xs text-[#6B7280]">
                          <span className="font-semibold text-[#1F2937]">{r.reviewer_name}</span>
                          <span>{new Date(r.created_at).toLocaleDateString('en-IN')}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[#1B4332] my-1.5">
                          {Array.from({ length: r.rating }).map((_, idx) => (
                            <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                          ))}
                        </div>
                        {r.title && <p className="text-sm font-semibold text-[#1F2937]">{r.title}</p>}
                        <p className="text-sm text-[#4B5563] mt-1">{r.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleReviewSubmit} className="bg-[#FAF9F5] border border-[#E5E7EB] rounded-lg p-5 space-y-3">
                <h3 className="font-semibold text-base text-[#1F2937]">Write a Review</h3>
                <div>
                  <label htmlFor="rev-name" className="block text-xs font-medium text-[#374151] mb-1">
                    Your Name
                  </label>
                  <input
                    id="rev-name"
                    type="text"
                    required
                    value={revName}
                    onChange={(e) => setRevName(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="rev-rating" className="block text-xs font-medium text-[#374151] mb-1">
                    Rating
                  </label>
                  <select
                    id="rev-rating"
                    value={revRating}
                    onChange={(e) => setRevRating(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white text-sm"
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rev-title" className="block text-xs font-medium text-[#374151] mb-1">
                    Headline (Optional)
                  </label>
                  <input
                    id="rev-title"
                    type="text"
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="rev-comment" className="block text-xs font-medium text-[#374151] mb-1">
                    Review
                  </label>
                  <textarea
                    id="rev-comment"
                    required
                    rows={3}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-semibold text-[#1F2937] mb-6">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
