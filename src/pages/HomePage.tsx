import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Sprout,
  Award,
  ShoppingBag,
  Truck,
  CheckCircle2,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';
import { apiRequest } from '../lib/api';

export default function HomePage() {
  const { homepage, categories, products, loading, showToast } = useStore();
  const [slideIdx, setSlideIdx] = useState(0);
  const [nlEmail, setNlEmail] = useState('');
  const [nlConsent, setNlConsent] = useState(true);
  const [nlSubmitting, setNlSubmitting] = useState(false);

  const slides = homepage?.hero.slides ?? [];
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const bestSellers = products
    .filter((p) => p.is_active && p.is_best_seller)
    .slice(0, 4);
  const fallbackBestSellers =
    bestSellers.length > 0 ? bestSellers : products.filter((p) => p.is_active).slice(0, 4);

  const newArrivals = products
    .filter((p) => p.is_active && p.is_new_arrival)
    .slice(0, 4);
  const fallbackNewArrivals =
    newArrivals.length > 0 ? newArrivals : products.filter((p) => p.is_active).slice(-4);

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nlSubmitting) return;
    setNlSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: nlEmail, consent: nlConsent }),
      });
      showToast(res.message, 'success');
      setNlEmail('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
    } finally {
      setNlSubmitting(false);
    }
  };

  const renderWhyIcon = (iconName: string) => {
    switch (iconName) {
      case 'sprout':
        return <Sprout className="w-6 h-6 text-[#1B4332]" />;
      case 'award':
        return <Award className="w-6 h-6 text-[#1B4332]" />;
      case 'shopping-bag':
        return <ShoppingBag className="w-6 h-6 text-[#1B4332]" />;
      case 'truck':
      default:
        return <Truck className="w-6 h-6 text-[#1B4332]" />;
    }
  };

  if (loading && !homepage) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="h-[440px] rounded-xl bg-[#E5E7EB] animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-lg bg-[#E5E7EB] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <SeoHead
        title="ARRBRIVA — Fresh Herbs, Exotic Vegetables & Ready-to-Eat Salads"
        description={
          homepage?.hero.description ||
          'Discover premium fresh herbs, exotic vegetables and thoughtfully prepared ready-to-eat salads.'
        }
        canonicalPath="/"
      />

      {/* SECTION 3: Hero Banner */}
      <section className="relative overflow-hidden bg-[#132E21] text-white">
        {/* Full-bleed Background Slide Images */}
        {slides.map((slide, idx) => (
          <img
            key={slide.image + idx}
            src={slide.image}
            alt={slide.alt}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-center sm:object-right transition-opacity duration-700 ${
              idx === slideIdx ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}
        {/* Measured dark scrim on left for guaranteed WCAG AA readability */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#132E21]/95 via-[#132E21]/78 to-[#132E21]/20"
          aria-hidden="true"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="relative min-h-[430px] sm:min-h-[490px] flex items-center py-14 sm:py-20">

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="relative z-10 max-w-xl space-y-6"
            >
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.1] tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                {homepage?.hero.headline || 'Freshness, Delivered to Your Door.'}
              </h1>
              <p className="text-base sm:text-lg text-[#E5EFE2] leading-relaxed max-w-lg">
                {homepage?.hero.description ||
                  'Discover premium fresh herbs, exotic vegetables and thoughtfully prepared ready-to-eat salads.'}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={homepage?.hero.primary_cta_url || '/shop'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#40916C] hover:bg-[#2D6A4F] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{homepage?.hero.primary_cta_text || 'Shop Now'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to={homepage?.hero.secondary_cta_url || '/category/ready-to-eat'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-white/60 bg-black/25 hover:bg-white/15 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>{homepage?.hero.secondary_cta_text || 'Explore Collection'}</span>
                </Link>
              </div>
            </motion.div>

            {slides.length > 1 && (
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
                {slides.map((s, idx) => (
                  <button
                    key={s.caption + idx}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    aria-label={`View slide ${idx + 1}: ${s.caption}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === slideIdx ? 'w-6 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 4: Shop by Category */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-10">
        <div className="flex items-end justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
              Shop by Category
            </h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Explore our three fresh-food collections
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/category/${cat.slug}`}
              className="group bg-white border border-[#E5E7EB] rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="aspect-[16/10] bg-white overflow-hidden border-b border-[#F3F4F6]">
                <img
                  src={cat.image_url}
                  alt={cat.name}
                  loading="lazy"
                  className="w-full h-full object-contain p-4 mix-blend-multiply brightness-[1.03] contrast-[1.03] transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1F2937] group-hover:text-[#1B4332]">
                    {cat.name}
                  </h3>
                  <p className="text-sm text-[#6B7280] mt-1 leading-relaxed">
                    {cat.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4332]">
                  <span>Shop Now</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* SECTION 5: Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
              Best Sellers
            </h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Customer favourites across herbs, vegetables, and salad boxes
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4332] hover:underline whitespace-nowrap"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {fallbackBestSellers.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* SECTION 6: Featured Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="mb-7">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
            Featured Collections
          </h2>
          <p className="text-sm text-[#6B7280] mt-1">
            Curated selections tailored for your daily kitchen
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(homepage?.featured_collections ?? []).map((col) => {
            const targetUrl = col.filter_query
              ? `/shop?category=${encodeURIComponent(col.filter_category)}&q=${encodeURIComponent(col.filter_query)}`
              : `/category/${col.filter_category}`;
            return (
              <Link
                key={col.slug}
                to={targetUrl}
                className="group bg-white border border-[#E5E7EB] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-all"
              >
                <div className="aspect-[4/3] bg-white overflow-hidden border-b border-[#F3F4F6]">
                  <img
                    src={col.image}
                    alt={col.title}
                    loading="lazy"
                    className="w-full h-full object-contain p-3 mix-blend-multiply brightness-[1.03] contrast-[1.03] transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-base text-[#1F2937] group-hover:text-[#1B4332]">
                    {col.title}
                  </h3>
                  <p className="text-xs text-[#6B7280] mt-1">{col.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* SECTION 7: Why ARRBRIVA? */}
      <section className="bg-[#EEF4EC] border-y border-[#D8E8D4] py-12 my-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937] text-center mb-8">
            Why ARRBRIVA?
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {(homepage?.why_arrbriva ?? []).map((item) => (
              <div
                key={item.title}
                className="bg-white border border-[#D8E8D4] rounded-xl p-6 text-center flex flex-col items-center"
              >
                <div className="w-12 h-12 rounded-full bg-[#EEF4EC] flex items-center justify-center mb-4">
                  {renderWhyIcon(item.icon)}
                </div>
                <h3 className="font-semibold text-base text-[#1F2937]">{item.title}</h3>
                <p className="text-sm text-[#6B7280] mt-1.5 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 8: Promotional Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="relative rounded-2xl overflow-hidden bg-[#132E21] text-white min-h-[300px] flex items-center">
          <img
            src={homepage?.promo_banner.image || '/src/assets/images/promo_healthy_salads_1796572190322.jpg'}
            alt={homepage?.promo_banner.headline || 'Healthy Salads Made Simple'}
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#132E21]/95 via-[#132E21]/80 to-[#132E21]/25"
            aria-hidden="true"
          />
          <div className="relative z-10 p-8 sm:p-12 max-w-lg space-y-4">
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold leading-tight"
              style={{ textWrap: 'balance' }}
            >
              {homepage?.promo_banner.headline || 'Healthy Salads. Made Simple.'}
            </h2>
            <p className="text-sm sm:text-base text-[#E5EFE2] leading-relaxed">
              {homepage?.promo_banner.description ||
                'Fresh, ready-to-eat salads for your healthy lifestyle.'}
            </p>
            <Link
              to={homepage?.promo_banner.cta_url || '/category/ready-to-eat'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#40916C] hover:bg-[#2D6A4F] text-white text-sm font-semibold transition-colors"
            >
              <span>{homepage?.promo_banner.cta_text || 'Explore Salads'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 9: New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between gap-4 mb-7">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
              New Arrivals
            </h2>
            <p className="text-sm text-[#6B7280] mt-1">
              Newly added produce and microgreens packs
            </p>
          </div>
          <Link
            to="/shop?sort=newest"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B4332] hover:underline whitespace-nowrap"
          >
            <span>Explore New</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {fallbackNewArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* SECTION 10: Customer Testimonials (only displayed when genuine admin-entered testimonials exist) */}
      {(homepage?.testimonials?.length ?? 0) > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937] mb-7 text-center">
            Customer Feedback
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {homepage!.testimonials.map((t) => (
              <div
                key={t.id}
                className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-[#1B4332] mb-3">
                    {Array.from({ length: Math.min(5, Math.max(1, t.rating || 5)) }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <p className="text-sm text-[#374151] leading-relaxed">"{t.quote}"</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#F3F4F6] text-xs text-[#6B7280]">
                  <span className="font-semibold text-[#1F2937]">{t.name}</span>
                  {t.location && <span> · {t.location}</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 11: Newsletter */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-4">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-10 text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
            {homepage?.newsletter.headline || 'Stay Fresh with ARRBRIVA'}
          </h2>
          <p className="text-sm text-[#6B7280] mt-2 max-w-lg mx-auto">
            {homepage?.newsletter.description ||
              'Receive seasonal harvest updates, new salad arrivals, and store offers.'}
          </p>
          <form onSubmit={handleNewsletter} className="mt-6 max-w-md mx-auto space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="home-newsletter-email" className="sr-only">
                Email address
              </label>
              <input
                id="home-newsletter-email"
                type="email"
                required
                value={nlEmail}
                onChange={(e) => setNlEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 px-4 py-2.5 rounded-md border border-[#D1D5DB] text-sm focus:outline-none focus:border-[#1B4332]"
              />
              <button
                type="submit"
                disabled={nlSubmitting}
                className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                {nlSubmitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </div>
            <label className="flex items-center justify-center gap-2 text-xs text-[#6B7280] cursor-pointer">
              <input
                type="checkbox"
                checked={nlConsent}
                onChange={(e) => setNlConsent(e.target.checked)}
                className="rounded"
              />
              <span>
                {homepage?.newsletter.consent_text ||
                  'I consent to receive updates from ARRBRIVA and can unsubscribe anytime.'}
              </span>
            </label>
          </form>
        </div>
      </section>
    </>
  );
}
