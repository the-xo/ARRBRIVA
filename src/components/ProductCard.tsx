import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Check } from 'lucide-react';
import type { Product } from '../types';
import { formatINR } from '../utils/commerce';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: Product;
  showPackSelector?: boolean;
}

export default function ProductCard({ product, showPackSelector = true }: ProductCardProps) {
  const { addToCart, toggleWishlist, isInWishlist } = useStore();
  const activeVariants = product.variants.filter((v) => v.is_active);
  const [selectedVariantId, setSelectedVariantId] = useState<number>(
    activeVariants[0]?.id ?? 0
  );
  const [adding, setAdding] = useState(false);
  const [addedFlash, setAddedFlash] = useState(false);
  const [imgError, setImgError] = useState(false);

  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) ?? activeVariants[0];

  const wishlisted = isInWishlist(product.id);
  const inStock = (selectedVariant?.stock_qty ?? 0) > 0;

  const handleAdd = async () => {
    if (!selectedVariant || !inStock || adding) return;
    setAdding(true);
    const ok = await addToCart(selectedVariant.id, 1, true);
    setAdding(false);
    if (ok) {
      setAddedFlash(true);
      setTimeout(() => setAddedFlash(false), 1200);
    }
  };

  return (
    <article
      className="group bg-white border border-[#E5E7EB] rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
      data-testid={`product-card-${product.slug}`}
    >
      <div className="relative aspect-[4/3] bg-white overflow-hidden border-b border-[#F3F4F6]">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          {!imgError && product.main_image ? (
            <img
              src={product.main_image}
              alt={product.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain p-3 mix-blend-multiply brightness-[1.03] contrast-[1.03] transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#EEF4EC] text-[#1B4332] p-4 text-center">
              <span className="font-display text-lg font-semibold">{product.name}</span>
              <span className="text-xs text-[#6B7280] mt-1">{product.category_name}</span>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className={`absolute top-2.5 right-2.5 w-9 h-9 rounded-full flex items-center justify-center transition-colors border ${
            wishlisted
              ? 'bg-[#1B4332] text-white border-[#1B4332]'
              : 'bg-white/95 text-[#4B5563] border-[#E5E7EB] hover:text-[#1B4332] hover:border-[#1B4332]'
          }`}
        >
          <Heart className="w-4 h-4" fill={wishlisted ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
            <span className="truncate">{product.category_name}</span>
            <span aria-hidden="true">·</span>
            <span className={inStock ? 'text-[#2D6A4F] font-medium whitespace-nowrap' : 'text-[#B91C1C] font-medium whitespace-nowrap'}>
              {inStock ? 'In Stock' : 'Out of Stock'}
            </span>
          </div>

          <Link
            to={`/product/${product.slug}`}
            className="mt-1 block font-semibold text-base text-[#1F2937] hover:text-[#1B4332] transition-colors leading-snug"
          >
            {product.name}
          </Link>

          <div className="mt-1.5 flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-[#1F2937]">
              {selectedVariant ? formatINR(selectedVariant.price) : '—'}
            </span>
            {selectedVariant?.original_price && selectedVariant.original_price > selectedVariant.price && (
              <span className="text-xs text-[#9CA3AF] line-through">
                {formatINR(selectedVariant.original_price)}
              </span>
            )}
            {selectedVariant && (
              <span className="text-xs text-[#6B7280]">{selectedVariant.pack_size}</span>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {showPackSelector && activeVariants.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Pack sizes for ${product.name}`}>
              {activeVariants.map((variant) => {
                const isSelected = variant.id === selectedVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    className={`px-2 py-1 text-xs rounded border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'border-[#1B4332] bg-[#EEF4EC] text-[#1B4332] font-semibold'
                        : 'border-[#E5E7EB] text-[#4B5563] hover:border-[#9CA3AF]'
                    }`}
                  >
                    {variant.pack_size}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            disabled={!inStock || adding}
            onClick={handleAdd}
            className={`w-full py-2 px-4 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
              !inStock
                ? 'bg-[#F3F4F6] text-[#9CA3AF] cursor-not-allowed'
                : addedFlash
                ? 'bg-[#2D6A4F] text-white'
                : 'bg-[#1B4332] text-white hover:bg-[#132E21]'
            }`}
          >
            {addedFlash ? (
              <>
                <Check className="w-4 h-4" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                <span>{inStock ? (adding ? 'Adding...' : 'Add to Cart') : 'Out of Stock'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
