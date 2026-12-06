import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import SeoHead from '../components/SeoHead';
import {
  filterAndSortProducts,
  formatINR,
  getProductStartingPrice,
  type SortOption,
} from '../utils/commerce';

export default function ShopPage({ mode = 'shop' }: { mode?: 'shop' | 'category' | 'search' }) {
  const { categorySlug } = useParams<{ categorySlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, loading } = useStore();

  const initialQuery = searchParams.get('q') || '';
  const initialCat =
    mode === 'category' && categorySlug
      ? categorySlug
      : searchParams.get('category') || 'all';
  const initialSort = (searchParams.get('sort') as SortOption) || 'popularity';

  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCat !== 'all' ? [initialCat] : []
  );
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [maxPrice, setMaxPrice] = useState<number>(600);
  const [availability, setAvailability] = useState<'all' | 'in_stock' | 'out_of_stock'>('all');
  const [sort, setSort] = useState<SortOption>(initialSort);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (mode === 'category' && categorySlug) {
      setSelectedCategories([categorySlug]);
    } else if (mode === 'shop') {
      const paramCat = searchParams.get('category');
      setSelectedCategories(paramCat && paramCat !== 'all' ? [paramCat] : []);
    }
    setSearchQuery(searchParams.get('q') || '');
    if (searchParams.get('sort')) {
      setSort(searchParams.get('sort') as SortOption);
    }
  }, [mode, categorySlug, searchParams]);

  const ceilingPrice = useMemo(() => {
    const prices = products.map(getProductStartingPrice);
    return Math.max(500, ...prices);
  }, [products]);

  const toggleCategory = (slug: string) => {
    setSelectedCategories((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const filteredProducts = useMemo(() => {
    const base = filterAndSortProducts(products, {
      search: searchQuery,
      minPrice: 0,
      maxPrice,
      availability,
      sort,
    });
    if (selectedCategories.length === 0) return base;
    return base.filter((p) => selectedCategories.includes(p.category_slug));
  }, [products, searchQuery, maxPrice, availability, sort, selectedCategories]);

  const activeCategoryObj =
    mode === 'category' && categorySlug
      ? categories.find((c) => c.slug === categorySlug)
      : selectedCategories.length === 1
      ? categories.find((c) => c.slug === selectedCategories[0])
      : null;

  const pageTitle = activeCategoryObj
    ? activeCategoryObj.name
    : mode === 'search' || searchQuery
    ? `Search Results${searchQuery ? `: "${searchQuery}"` : ''}`
    : 'All Products';

  const clearAll = () => {
    setSelectedCategories(mode === 'category' && categorySlug ? [categorySlug] : []);
    setSearchQuery('');
    setMaxPrice(ceilingPrice);
    setAvailability('all');
    setSort('popularity');
    if (searchParams.has('q')) {
      searchParams.delete('q');
      setSearchParams(searchParams);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <SeoHead
        title={`${pageTitle} — ARRBRIVA`}
        description={
          activeCategoryObj?.description ||
          'Browse fresh herbs, exotic vegetables, and ready-to-eat salad products at ARRBRIVA.'
        }
      />

      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#6B7280] flex items-center gap-2 mb-4">
        <Link to="/" className="hover:text-[#1B4332]">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/shop" className="hover:text-[#1B4332]">
          Shop
        </Link>
        {activeCategoryObj && (
          <>
            <span aria-hidden="true">/</span>
            <span className="text-[#1F2937] font-medium">{activeCategoryObj.name}</span>
          </>
        )}
      </nav>

      {/* Top Heading & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1F2937]">{pageTitle}</h1>
          <p className="text-sm text-[#6B7280] mt-1 tabular-nums">
            Showing {filteredProducts.length} of {products.length} products
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="catalog-search" className="sr-only">
              Search for herbs, vegetables, salads
            </label>
            <input
              id="catalog-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for herbs, vegetables, salads..."
              className="w-full pl-9 pr-9 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm focus:outline-none focus:border-[#1B4332]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1F2937]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-2 px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm font-medium"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 items-start">
        {/* LEFT SIDEBAR: Filters */}
        <aside
          className={`${
            mobileFiltersOpen ? 'block' : 'hidden'
          } lg:block bg-white border border-[#E5E7EB] rounded-xl p-5 space-y-6`}
          aria-label="Product filters"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#1F2937]">Categories</h2>
              {selectedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCategories([])}
                  className="text-xs text-[#1B4332] hover:underline"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="space-y-2">
              {categories.map((cat) => {
                const count = products.filter((p) => p.category_id === cat.id).length;
                const checked = selectedCategories.includes(cat.slug);
                return (
                  <label
                    key={cat.id}
                    className="flex items-center justify-between text-sm text-[#374151] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCategory(cat.slug)}
                        className="rounded border-[#D1D5DB] text-[#1B4332] focus:ring-[#1B4332]"
                      />
                      <span>{cat.name}</span>
                    </span>
                    <span className="text-xs text-[#6B7280] tabular-nums">({count})</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="price-range" className="text-sm font-semibold text-[#1F2937]">
                Max Starting Price
              </label>
              <span className="text-xs font-semibold text-[#1B4332] tabular-nums">
                {formatINR(maxPrice)}
              </span>
            </div>
            <input
              id="price-range"
              type="range"
              min={30}
              max={ceilingPrice}
              step={10}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-[#1B4332]"
            />
            <div className="flex justify-between text-xs text-[#6B7280] mt-1 tabular-nums">
              <span>₹0</span>
              <span>{formatINR(ceilingPrice)}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F3F4F6]">
            <h2 className="text-sm font-semibold text-[#1F2937] mb-3">Availability</h2>
            <div className="space-y-2 text-sm text-[#374151]">
              {[
                { value: 'all', label: 'All Products' },
                { value: 'in_stock', label: 'In Stock' },
                { value: 'out_of_stock', label: 'Out of Stock' },
              ].map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="availability"
                    checked={availability === opt.value}
                    onChange={() => setAvailability(opt.value as typeof availability)}
                    className="text-[#1B4332] focus:ring-[#1B4332]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#F3F4F6]">
            <label htmlFor="sort-select" className="block text-sm font-semibold text-[#1F2937] mb-2">
              Sort By
            </label>
            <select
              id="sort-select"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              className="w-full px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm focus:outline-none focus:border-[#1B4332]"
            >
              <option value="popularity">Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest First</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>

          <button
            type="button"
            onClick={clearAll}
            className="w-full py-2 px-3 rounded-md border border-[#D1D5DB] text-xs font-semibold text-[#374151] hover:bg-[#FAF9F5]"
          >
            Clear All Filters
          </button>
        </aside>

        {/* MAIN PRODUCT GRID */}
        <div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 rounded-lg bg-[#E5E7EB] animate-pulse" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center">
              <p className="font-display text-xl font-semibold text-[#1F2937]">
                No matching products found
              </p>
              <p className="text-sm text-[#6B7280] mt-2">
                Try adjusting your search keywords, price ceiling, or category filters.
              </p>
              <button
                type="button"
                onClick={clearAll}
                className="mt-5 px-5 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-medium hover:bg-[#132E21]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
