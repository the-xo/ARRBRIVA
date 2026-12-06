import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import SeoHead from '../components/SeoHead';
import { formatINR } from '../utils/commerce';

export default function WishlistPage() {
  const { products, wishlistIds, toggleWishlist, addToCart } = useStore();
  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <SeoHead title="Wishlist — ARRBRIVA" description="Your saved fresh herbs, vegetables, and salads." />

      <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1F2937]">Your Wishlist</h1>
          <p className="text-sm text-[#6B7280] mt-1 tabular-nums">
            {savedProducts.length} saved {savedProducts.length === 1 ? 'item' : 'items'}
          </p>
        </div>
        <Link to="/shop" className="text-sm font-semibold text-[#1B4332] hover:underline">
          Continue Shopping
        </Link>
      </div>

      {savedProducts.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E5E7EB] rounded-xl p-12 text-center">
          <Heart className="w-12 h-12 text-[#9CA3AF] mx-auto mb-3" />
          <h2 className="font-display text-xl font-semibold text-[#1F2937]">Your wishlist is empty</h2>
          <p className="text-sm text-[#6B7280] mt-1 mb-6">
            Save your favourite herbs, exotic vegetables, and salad boxes for quick reordering.
          </p>
          <Link
            to="/shop"
            className="inline-block px-6 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#132E21]"
          >
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {savedProducts.map((p) => {
            const v = p.variants.find((item) => item.is_active) ?? p.variants[0];
            const inStock = (v?.stock_qty ?? 0) > 0;
            return (
              <div key={p.id} className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden flex flex-col">
                <Link to={`/product/${p.slug}`} className="aspect-[4/3] bg-white p-3 border-b border-[#F3F4F6]">
                  <img src={p.main_image} alt={p.name} className="w-full h-full object-contain" />
                </Link>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#6B7280]">{p.category_name}</p>
                    <Link to={`/product/${p.slug}`} className="font-semibold text-[#1F2937] hover:text-[#1B4332] block mt-0.5">
                      {p.name}
                    </Link>
                    <p className="text-sm font-bold text-[#1F2937] mt-1 tabular-nums">
                      {v ? `${formatINR(v.price)} · ${v.pack_size}` : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!inStock}
                      onClick={() => v && addToCart(v.id, 1, true)}
                      className="flex-1 py-2 px-3 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>{inStock ? 'Move to Cart' : 'Out of Stock'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(p.id)}
                      aria-label={`Remove ${p.name} from wishlist`}
                      className="p-2 rounded-md border border-[#E5E7EB] text-[#6B7280] hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
