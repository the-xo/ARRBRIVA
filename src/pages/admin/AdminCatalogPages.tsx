import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { Category, Product, ProductVariant } from '../../types';
import { formatINR } from '../../utils/commerce';
import { useStore } from '../../context/StoreContext';

export function AdminProductsView() {
  const { refreshProducts, refreshBootstrap, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [pRes, cRes] = await Promise.all([
      apiRequest<{ products: Product[] }>('/api/admin/products'),
      apiRequest<{ categories: Category[] }>('/api/admin/categories'),
    ]);
    setProducts(pRes.products);
    setCategories(cRes.categories);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const openNew = () => {
    setEditing({
      name: '',
      slug: '',
      category_id: categories[0]?.id ?? 1,
      short_description: '',
      full_description: '',
      nutrition_info: '',
      additional_info: '',
      main_image: '/assets/products/basil.jpg',
      gallery_images: [],
      is_active: 1,
      is_featured: 0,
      is_best_seller: 0,
      is_new_arrival: 1,
      variants: [
        {
          id: 0,
          product_id: 0,
          pack_size: '100g',
          price: 60,
          original_price: null,
          stock_qty: 25,
          low_stock_threshold: 8,
          sku: '',
          is_active: 1,
        },
      ],
    });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, addToGallery = false) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest<{ url: string }>('/api/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ dataUrl: reader.result, filename: file.name }),
        });
        if (addToGallery) {
          setEditing({
            ...editing,
            gallery_images: [...(editing.gallery_images || []), res.url],
          });
        } else {
          setEditing({ ...editing, main_image: res.url });
        }
        showToast('Image uploaded', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.id) {
        await apiRequest(`/api/admin/products/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(editing),
        });
        showToast('Product updated', 'success');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(editing),
        });
        showToast('Product created', 'success');
      }
      setEditing(null);
      await Promise.all([load(), refreshProducts(), refreshBootstrap()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await apiRequest<{ message?: string }>(`/api/admin/products/${id}`, {
        method: 'DELETE',
      });
      showToast(res.message || 'Product deleted', 'info');
      await Promise.all([load(), refreshProducts()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const filtered = products.filter((p) => {
    const matchQ =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.slug.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'all' || String(p.category_id) === catFilter;
    return matchQ && matchCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products..."
            className="px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm w-60"
          />
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="px-4 py-2 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Product Modal Form */}
      {editing && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <h2 className="font-display text-lg font-semibold">
              {editing.id ? `Edit Product: ${editing.name}` : 'Add New Product'}
            </h2>
            <button type="button" onClick={() => setEditing(null)} className="text-[#6B7280] hover:text-[#1F2937]">
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Product Name *</label>
                <input
                  required
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">URL Slug *</label>
                <input
                  required
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="auto-generated if blank"
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category *</label>
                <select
                  value={editing.category_id}
                  onChange={(e) => setEditing({ ...editing, category_id: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Short Description</label>
                <input
                  value={editing.short_description || ''}
                  onChange={(e) => setEditing({ ...editing, short_description: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Main Image URL or Upload</label>
                <div className="flex gap-2">
                  <input
                    value={editing.main_image || ''}
                    onChange={(e) => setEditing({ ...editing, main_image: e.target.value })}
                    className="flex-1 px-3 py-2 rounded border border-[#D1D5DB] text-xs font-mono"
                  />
                  <label className="px-3 py-2 rounded border border-[#D1D5DB] bg-[#FAF9F5] hover:bg-[#EEF4EC] text-xs font-semibold cursor-pointer inline-flex items-center gap-1">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, false)} className="hidden" />
                  </label>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Full Description</label>
              <textarea
                rows={3}
                value={editing.full_description || ''}
                onChange={(e) => setEditing({ ...editing, full_description: e.target.value })}
                className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Nutritional Info</label>
                <input
                  value={editing.nutrition_info || ''}
                  onChange={(e) => setEditing({ ...editing, nutrition_info: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Additional Info / Storage</label>
                <input
                  value={editing.additional_info || ''}
                  onChange={(e) => setEditing({ ...editing, additional_info: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_active)} onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })} />
                <span>Active</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_best_seller)} onChange={(e) => setEditing({ ...editing, is_best_seller: e.target.checked ? 1 : 0 })} />
                <span>Best Seller</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_featured)} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked ? 1 : 0 })} />
                <span>Featured</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_new_arrival)} onChange={(e) => setEditing({ ...editing, is_new_arrival: e.target.checked ? 1 : 0 })} />
                <span>New Arrival</span>
              </label>
            </div>

            {/* Variants */}
            <div className="pt-3 border-t border-[#E5E7EB]">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[#1F2937]">Pack Size Variants</h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      variants: [
                        ...(editing.variants || []),
                        {
                          id: 0,
                          product_id: editing.id || 0,
                          pack_size: '250g',
                          price: 100,
                          original_price: null,
                          stock_qty: 20,
                          low_stock_threshold: 8,
                          sku: '',
                          is_active: 1,
                        },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  + Add Pack Size
                </button>
              </div>
              <div className="space-y-2">
                {(editing.variants || []).map((v, idx) => (
                  <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center bg-[#FAF9F5] p-2.5 rounded border border-[#E5E7EB]">
                    <input
                      placeholder="Size (e.g. 100g)"
                      value={v.pack_size}
                      onChange={(e) => {
                        const copy = [...(editing.variants || [])] as ProductVariant[];
                        copy[idx] = { ...copy[idx], pack_size: e.target.value };
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="px-2 py-1.5 rounded border border-[#D1D5DB] bg-white text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Price ₹"
                      value={v.price}
                      onChange={(e) => {
                        const copy = [...(editing.variants || [])] as ProductVariant[];
                        copy[idx] = { ...copy[idx], price: Number(e.target.value) };
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="px-2 py-1.5 rounded border border-[#D1D5DB] bg-white text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Orig Price"
                      value={v.original_price ?? ''}
                      onChange={(e) => {
                        const copy = [...(editing.variants || [])] as ProductVariant[];
                        copy[idx] = {
                          ...copy[idx],
                          original_price: e.target.value ? Number(e.target.value) : null,
                        };
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="px-2 py-1.5 rounded border border-[#D1D5DB] bg-white text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Stock"
                      value={v.stock_qty}
                      onChange={(e) => {
                        const copy = [...(editing.variants || [])] as ProductVariant[];
                        copy[idx] = { ...copy[idx], stock_qty: Number(e.target.value) };
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="px-2 py-1.5 rounded border border-[#D1D5DB] bg-white text-xs"
                    />
                    <input
                      placeholder="SKU"
                      value={v.sku}
                      onChange={(e) => {
                        const copy = [...(editing.variants || [])] as ProductVariant[];
                        copy[idx] = { ...copy[idx], sku: e.target.value };
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="px-2 py-1.5 rounded border border-[#D1D5DB] bg-white text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={(editing.variants?.length ?? 0) <= 1}
                      onClick={() => {
                        const copy = (editing.variants || []).filter((_, i) => i !== idx);
                        setEditing({ ...editing, variants: copy });
                      }}
                      className="text-xs text-[#B91C1C] disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-5 py-2.5 rounded-md border border-[#D1D5DB] text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Products Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
              <tr>
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Pack Sizes & Price</th>
                <th className="py-3 px-4 font-semibold text-right">Stock</th>
                <th className="py-3 px-4 font-semibold">Flags</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {filtered.map((p) => {
                const totalStock = p.variants.reduce((s, v) => s + v.stock_qty, 0);
                return (
                  <tr key={p.id} className="hover:bg-[#FAF9F5]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.main_image}
                          alt=""
                          className="w-10 h-10 object-contain rounded border border-[#E5E7EB] bg-white"
                        />
                        <div>
                          <p className="font-semibold text-[#1F2937] text-sm">{p.name}</p>
                          <p className="text-[#6B7280] font-mono">{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#4B5563]">{p.category_name}</td>
                    <td className="py-3 px-4 tabular-nums">
                      {p.variants.map((v) => `${v.pack_size}: ${formatINR(v.price)}`).join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">{totalStock}</td>
                    <td className="py-3 px-4 text-[#4B5563]">
                      {[
                        p.is_active ? 'Active' : 'Inactive',
                        p.is_best_seller ? 'Best Seller' : '',
                        p.is_new_arrival ? 'New' : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing(p)}
                          aria-label={`Edit ${p.name}`}
                          className="p-1.5 text-[#1B4332] hover:bg-[#EEF4EC] rounded"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminCategoriesView() {
  const { refreshBootstrap, showToast } = useStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<Partial<Category> | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ categories: Category[] }>('/api/admin/categories');
    setCategories(res.categories);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      if (form.id) {
        await apiRequest(`/api/admin/categories/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setForm(null);
      await Promise.all([load(), refreshBootstrap()]);
      showToast('Category saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' });
      await Promise.all([load(), refreshBootstrap()]);
      showToast('Category deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cannot delete category', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            setForm({ name: '', slug: '', description: '', image_url: '', display_order: categories.length + 1, is_active: 1 })
          }
          className="px-4 py-2 rounded-md bg-[#1B4332] text-white text-sm font-semibold inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-sm">
          <h2 className="font-display text-lg font-semibold">
            {form.id ? 'Edit Category' : 'New Category'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input required placeholder="Category Name" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input required placeholder="Slug" value={form.slug || ''} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB] font-mono" />
            <input type="number" placeholder="Display Order" value={form.display_order ?? 1} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <input placeholder="Description" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          <input placeholder="Image URL" value={form.image_url || ''} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] font-mono text-xs" />
          <div className="flex gap-2">
            <button type="submit" className="px-5 py-2 rounded bg-[#1B4332] text-white text-xs font-semibold">Save</button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 rounded border border-[#D1D5DB] text-xs font-semibold">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
            <tr>
              <th className="py-3 px-4 font-semibold">Name</th>
              <th className="py-3 px-4 font-semibold">Slug</th>
              <th className="py-3 px-4 font-semibold">Products</th>
              <th className="py-3 px-4 font-semibold">Order</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {categories.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-semibold text-sm text-[#1F2937]">{c.name}</td>
                <td className="py-3 px-4 font-mono text-[#6B7280]">{c.slug}</td>
                <td className="py-3 px-4 tabular-nums">{c.product_count ?? 0}</td>
                <td className="py-3 px-4 tabular-nums">{c.display_order}</td>
                <td className="py-3 px-4 text-right space-x-2">
                  <button type="button" onClick={() => setForm(c)} className="text-[#1B4332] hover:underline font-semibold">Edit</button>
                  <button type="button" onClick={() => handleDelete(c.id)} className="text-[#B91C1C] hover:underline font-semibold">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminInventoryView() {
  const { refreshProducts, showToast } = useStore();
  const [rows, setRows] = useState<
    {
      id: number;
      product_name: string;
      pack_size: string;
      sku: string;
      stock_qty: number;
      low_stock_threshold: number;
      updated_at: string;
    }[]
  >([]);
  const [transactions, setTransactions] = useState<
    {
      id: number;
      product_name: string;
      pack_size: string;
      change_qty: number;
      previous_qty: number;
      new_qty: number;
      reason: string;
      created_at: string;
    }[]
  >([]);
  const [adjustingId, setAdjustingId] = useState<number | null>(null);
  const [adjustQty, setAdjustQty] = useState(10);
  const [adjustMode, setAdjustMode] = useState<'add' | 'remove' | 'set'>('add');

  const load = useCallback(async () => {
    const res = await apiRequest<{ inventory: typeof rows; transactions: typeof transactions }>(
      '/api/admin/inventory'
    );
    setRows(res.inventory);
    setTransactions(res.transactions);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const handleAdjust = async (variantId: number) => {
    try {
      await apiRequest('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          variant_id: variantId,
          mode: adjustMode,
          amount: adjustQty,
          reason: `admin_${adjustMode}`,
        }),
      });
      setAdjustingId(null);
      await Promise.all([load(), refreshProducts()]);
      showToast('Inventory updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Inventory update failed', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
              <tr>
                <th className="py-3 px-4 font-semibold">Product & Pack</th>
                <th className="py-3 px-4 font-semibold">SKU</th>
                <th className="py-3 px-4 font-semibold text-right">Stock</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {rows.map((r) => {
                const status =
                  r.stock_qty <= 0
                    ? 'Out of Stock'
                    : r.stock_qty <= r.low_stock_threshold
                    ? 'Low Stock'
                    : 'Healthy';
                return (
                  <tr key={r.id}>
                    <td className="py-3 px-4 font-medium text-[#1F2937]">
                      {r.product_name} ({r.pack_size})
                    </td>
                    <td className="py-3 px-4 font-mono text-[#6B7280]">{r.sku}</td>
                    <td className="py-3 px-4 text-right font-bold tabular-nums">{r.stock_qty}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-semibold ${
                          status === 'Out of Stock'
                            ? 'text-[#B91C1C]'
                            : status === 'Low Stock'
                            ? 'text-[#D97706]'
                            : 'text-[#2D6A4F]'
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {adjustingId === r.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <select
                            value={adjustMode}
                            onChange={(e) => setAdjustMode(e.target.value as typeof adjustMode)}
                            className="px-2 py-1 border border-[#D1D5DB] rounded"
                          >
                            <option value="add">+ Add</option>
                            <option value="remove">- Remove</option>
                            <option value="set">= Set</option>
                          </select>
                          <input
                            type="number"
                            min={0}
                            value={adjustQty}
                            onChange={(e) => setAdjustQty(Number(e.target.value))}
                            className="w-16 px-2 py-1 border border-[#D1D5DB] rounded"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdjust(r.id)}
                            className="px-2.5 py-1 bg-[#1B4332] text-white rounded font-semibold"
                          >
                            Apply
                          </button>
                          <button type="button" onClick={() => setAdjustingId(null)} className="px-2 py-1 text-[#6B7280]">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAdjustingId(r.id)}
                          className="text-[#1B4332] font-semibold hover:underline"
                        >
                          Adjust Stock
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
        <h2 className="font-display text-lg font-semibold text-[#1F2937] mb-3">
          Recent Stock Movements
        </h2>
        {transactions.length === 0 ? (
          <p className="text-xs text-[#6B7280]">No stock adjustments or order deductions recorded yet.</p>
        ) : (
          <ul className="divide-y divide-[#F3F4F6] text-xs">
            {transactions.slice(0, 15).map((tx) => (
              <li key={tx.id} className="py-2 flex items-center justify-between tabular-nums">
                <span>
                  <strong>{tx.product_name}</strong> ({tx.pack_size}) · {tx.reason}
                </span>
                <span>
                  {tx.previous_qty} → <strong>{tx.new_qty}</strong> ({tx.change_qty > 0 ? `+${tx.change_qty}` : tx.change_qty})
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
