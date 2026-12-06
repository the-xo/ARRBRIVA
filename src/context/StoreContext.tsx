import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getOrCreateGuestToken, setInMemoryAuthToken } from '../lib/api';
import type {
  CartItem,
  Category,
  HomepageContent,
  Product,
  StoreSettings,
  User,
} from '../types';

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface BootstrapData {
  categories: Category[];
  homepage: HomepageContent;
  settings: StoreSettings;
  paymentGateway: {
    razorpayConfigured: boolean;
    razorpayMode: 'test' | 'live' | 'unconfigured';
    razorpayKeyId: string | null;
  };
}

interface StoreContextValue {
  loading: boolean;
  categories: Category[];
  homepage: HomepageContent | null;
  settings: StoreSettings | null;
  paymentGateway: BootstrapData['paymentGateway'];
  products: Product[];
  user: User | null;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  wishlistIds: number[];
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  refreshBootstrap: () => Promise<void>;
  refreshProducts: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  addToCart: (variantId: number, quantity?: number, openDrawer?: boolean) => Promise<boolean>;
  updateCartItem: (oldVariantId: number, quantity: number, newVariantId?: number) => Promise<boolean>;
  removeFromCart: (variantId: number) => Promise<void>;
  clearCart: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  isInWishlist: (productId: number) => boolean;
  loginCustomer: (email: string, password: string) => Promise<User>;
  registerCustomer: (payload: {
    full_name: string;
    email: string;
    mobile: string;
    password: string;
    confirm_password: string;
    accept_terms: boolean;
  }) => Promise<User>;
  logoutUser: () => Promise<void>;
  setUserDirect: (user: User | null, token?: string | null) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const LOCAL_WISHLIST_KEY = 'arrbriva_guest_wishlist';

function readGuestWishlist(): number[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: number[]): void {
  try {
    window.localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [homepage, setHomepage] = useState<HomepageContent | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [paymentGateway, setPaymentGateway] = useState<BootstrapData['paymentGateway']>({
    razorpayConfigured: false,
    razorpayMode: 'unconfigured',
    razorpayKeyId: null,
  });
  const [products, setProducts] = useState<Product[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => readGuestWishlist());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastItem['type'] = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const refreshBootstrap = useCallback(async () => {
    const data = await apiRequest<BootstrapData>('/api/bootstrap');
    setCategories(data.categories);
    setHomepage(data.homepage);
    setSettings(data.settings);
    setPaymentGateway(data.paymentGateway);
  }, []);

  const refreshProducts = useCallback(async () => {
    const data = await apiRequest<{ products: Product[] }>('/api/products');
    setProducts(data.products);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiRequest<{ items: CartItem[] }>('/api/cart');
      setCart(data.items);
    } catch {
      // keep existing cart
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const data = await apiRequest<{ user: User | null }>('/api/auth/me');
      setUser(data.user);
      if (data.user) {
        const wl = await apiRequest<{ productIds: number[] }>('/api/wishlist');
        setWishlistIds(wl.productIds);
      }
      return data.user;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await Promise.all([refreshBootstrap(), refreshProducts(), refreshUser(), refreshCart()]);
      } catch (err) {
        console.error('Failed to initialize store', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshBootstrap, refreshProducts, refreshUser, refreshCart]);

  const addToCart = useCallback(
    async (variantId: number, quantity = 1, openDrawer = true): Promise<boolean> => {
      try {
        const data = await apiRequest<{ items: CartItem[] }>('/api/cart/items', {
          method: 'POST',
          body: JSON.stringify({ variant_id: variantId, quantity }),
        });
        setCart(data.items);
        if (openDrawer) setCartDrawerOpen(true);
        showToast('Added to cart', 'success');
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to add item to cart', 'error');
        return false;
      }
    },
    [showToast]
  );

  const updateCartItem = useCallback(
    async (oldVariantId: number, quantity: number, newVariantId?: number): Promise<boolean> => {
      try {
        const data = await apiRequest<{ items: CartItem[] }>(`/api/cart/items/${oldVariantId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity, new_variant_id: newVariantId }),
        });
        setCart(data.items);
        return true;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to update cart item', 'error');
        return false;
      }
    },
    [showToast]
  );

  const removeFromCart = useCallback(
    async (variantId: number) => {
      try {
        const data = await apiRequest<{ items: CartItem[] }>(`/api/cart/items/${variantId}`, {
          method: 'DELETE',
        });
        setCart(data.items);
        showToast('Item removed from cart', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to remove item', 'error');
      }
    },
    [showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      await apiRequest('/api/cart', { method: 'DELETE' });
      setCart([]);
    } catch {
      setCart([]);
    }
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      const currentlyIn = wishlistIds.includes(productId);
      if (!user) {
        const next = currentlyIn
          ? wishlistIds.filter((id) => id !== productId)
          : [productId, ...wishlistIds];
        setWishlistIds(next);
        writeGuestWishlist(next);
        showToast(currentlyIn ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
        return;
      }

      try {
        const data = await apiRequest<{ productIds: number[] }>(`/api/wishlist/${productId}`, {
          method: currentlyIn ? 'DELETE' : 'POST',
        });
        setWishlistIds(data.productIds);
        showToast(currentlyIn ? 'Removed from wishlist' : 'Saved to wishlist', 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Wishlist update failed', 'error');
      }
    },
    [wishlistIds, user, showToast]
  );

  const isInWishlist = useCallback(
    (productId: number) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const mergeGuestStateAfterAuth = useCallback(async () => {
    try {
      const guestToken = getOrCreateGuestToken();
      const mergedCart = await apiRequest<{ items: CartItem[] }>('/api/cart/merge', {
        method: 'POST',
        body: JSON.stringify({ guest_token: guestToken }),
      });
      setCart(mergedCart.items);

      const guestWishlist = readGuestWishlist();
      if (guestWishlist.length > 0) {
        const wl = await apiRequest<{ productIds: number[] }>('/api/wishlist/merge', {
          method: 'POST',
          body: JSON.stringify({ productIds: guestWishlist }),
        });
        setWishlistIds(wl.productIds);
        writeGuestWishlist([]);
      } else {
        const wl = await apiRequest<{ productIds: number[] }>('/api/wishlist');
        setWishlistIds(wl.productIds);
      }
    } catch {
      // ignore merge edge cases
    }
  }, []);

  const loginCustomer = useCallback(
    async (email: string, password: string): Promise<User> => {
      const data = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setInMemoryAuthToken(data.token);
      setUser(data.user);
      await mergeGuestStateAfterAuth();
      showToast(`Welcome back, ${data.user.full_name}`, 'success');
      return data.user;
    },
    [mergeGuestStateAfterAuth, showToast]
  );

  const registerCustomer = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      mobile: string;
      password: string;
      confirm_password: string;
      accept_terms: boolean;
    }): Promise<User> => {
      const data = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setInMemoryAuthToken(data.token);
      setUser(data.user);
      await mergeGuestStateAfterAuth();
      showToast('Account created successfully', 'success');
      return data.user;
    },
    [mergeGuestStateAfterAuth, showToast]
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setInMemoryAuthToken(null);
    setUser(null);
    setWishlistIds(readGuestWishlist());
    await refreshCart();
    showToast('Signed out', 'info');
  }, [refreshCart, showToast]);

  const setUserDirect = useCallback((nextUser: User | null, token?: string | null) => {
    if (token !== undefined) setInMemoryAuthToken(token);
    setUser(nextUser);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        loading,
        categories,
        homepage,
        settings,
        paymentGateway,
        products,
        user,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        wishlistIds,
        toasts,
        showToast,
        dismissToast,
        refreshBootstrap,
        refreshProducts,
        refreshCart,
        refreshUser,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isInWishlist,
        loginCustomer,
        registerCustomer,
        logoutUser,
        setUserDirect,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
