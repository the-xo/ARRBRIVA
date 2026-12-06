import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import type { DeliveryZone, HomepageContent, StoreSettings } from '../../types';
import { formatINR } from '../../utils/commerce';
import { useStore } from '../../context/StoreContext';

export function AdminHomepageView() {
  const { refreshBootstrap, showToast } = useStore();
  const [hp, setHp] = useState<HomepageContent | null>(null);
  const [saving, setSaving] = useState(false);

  const [testiName, setTestiName] = useState('');
  const [testiLoc, setTestiLoc] = useState('');
  const [testiQuote, setTestiQuote] = useState('');

  useEffect(() => {
    apiRequest<{ homepage: HomepageContent }>('/api/admin/homepage')
      .then((r) => setHp(r.homepage))
      .catch(() => undefined);
  }, []);

  if (!hp) return <div className="h-48 bg-[#E5E7EB] rounded-xl animate-pulse" />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/homepage', {
        method: 'PUT',
        body: JSON.stringify({ homepage: hp }),
      });
      await refreshBootstrap();
      showToast('Homepage content updated live', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6 text-sm">
      {/* Announcement Bar */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Announcement Bar</h2>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={hp.announcement_bar.enabled}
            onChange={(e) =>
              setHp({ ...hp, announcement_bar: { ...hp.announcement_bar, enabled: e.target.checked } })
            }
          />
          <span>Show announcement bar on storefront</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            value={hp.announcement_bar.text}
            onChange={(e) =>
              setHp({ ...hp, announcement_bar: { ...hp.announcement_bar, text: e.target.value } })
            }
            placeholder="Announcement message"
            className="sm:col-span-2 px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <input
            value={hp.announcement_bar.link_text}
            onChange={(e) =>
              setHp({ ...hp, announcement_bar: { ...hp.announcement_bar, link_text: e.target.value } })
            }
            placeholder="Link text"
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
        </div>
      </div>

      {/* Hero Section */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Hero Banner</h2>
        <input
          value={hp.hero.headline}
          onChange={(e) => setHp({ ...hp, hero: { ...hp.hero, headline: e.target.value } })}
          placeholder="Hero Headline"
          className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
        />
        <textarea
          rows={2}
          value={hp.hero.description}
          onChange={(e) => setHp({ ...hp, hero: { ...hp.hero, description: e.target.value } })}
          placeholder="Hero Description"
          className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={hp.hero.primary_cta_text}
            onChange={(e) => setHp({ ...hp, hero: { ...hp.hero, primary_cta_text: e.target.value } })}
            placeholder="Primary Button"
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <input
            value={hp.hero.secondary_cta_text}
            onChange={(e) => setHp({ ...hp, hero: { ...hp.hero, secondary_cta_text: e.target.value } })}
            placeholder="Secondary Button"
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
        </div>
      </div>

      {/* Promotional Salad Banner */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Promotional Banner</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            value={hp.promo_banner.headline}
            onChange={(e) =>
              setHp({ ...hp, promo_banner: { ...hp.promo_banner, headline: e.target.value } })
            }
            placeholder="Banner Headline"
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <input
            value={hp.promo_banner.cta_text}
            onChange={(e) =>
              setHp({ ...hp, promo_banner: { ...hp.promo_banner, cta_text: e.target.value } })
            }
            placeholder="Button Label"
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
        </div>
        <input
          value={hp.promo_banner.description}
          onChange={(e) =>
            setHp({ ...hp, promo_banner: { ...hp.promo_banner, description: e.target.value } })
          }
          placeholder="Banner Description"
          className="w-full px-3 py-2 rounded border border-[#D1D5DB]"
        />
      </div>

      {/* Genuine Testimonials Manager */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Customer Testimonials</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            placeholder="Customer Name"
            value={testiName}
            onChange={(e) => setTestiName(e.target.value)}
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <input
            placeholder="City (optional)"
            value={testiLoc}
            onChange={(e) => setTestiLoc(e.target.value)}
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <input
            placeholder="Verified quote..."
            value={testiQuote}
            onChange={(e) => setTestiQuote(e.target.value)}
            className="px-3 py-2 rounded border border-[#D1D5DB]"
          />
          <button
            type="button"
            onClick={() => {
              if (!testiName.trim() || !testiQuote.trim()) return;
              setHp({
                ...hp,
                testimonials: [
                  ...hp.testimonials,
                  {
                    id: String(Date.now()),
                    name: testiName.trim(),
                    location: testiLoc.trim(),
                    quote: testiQuote.trim(),
                    rating: 5,
                  },
                ],
              });
              setTestiName('');
              setTestiLoc('');
              setTestiQuote('');
            }}
            className="px-4 py-2 rounded bg-[#EEF4EC] text-[#1B4332] font-semibold text-xs"
          >
            + Add Testimonial
          </button>
        </div>
        {hp.testimonials.length > 0 && (
          <ul className="divide-y divide-[#F3F4F6] text-xs">
            {hp.testimonials.map((t) => (
              <li key={t.id} className="py-2 flex items-center justify-between gap-4">
                <span>
                  <strong>{t.name}</strong>: "{t.quote}"
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setHp({ ...hp, testimonials: hp.testimonials.filter((x) => x.id !== t.id) })
                  }
                  className="text-[#B91C1C] font-semibold"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white font-semibold"
      >
        {saving ? 'Saving...' : 'Publish Homepage Changes'}
      </button>
    </form>
  );
}

export function AdminDeliveryView() {
  const { showToast } = useStore();
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [form, setForm] = useState<Partial<DeliveryZone> | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ zones: DeliveryZone[] }>('/api/admin/delivery-zones');
    setZones(res.zones);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      if (form.id) {
        await apiRequest(`/api/admin/delivery-zones/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/admin/delivery-zones', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setForm(null);
      load();
      showToast('Delivery zone saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/delivery-zones/${id}`, { method: 'DELETE' });
    load();
    showToast('Zone deleted', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            setForm({
              pin_code: '',
              city: '',
              state: '',
              delivery_charge: 40,
              free_delivery_threshold: 500,
              min_order_value: 100,
              estimated_delivery_text: 'Same-day or next-morning delivery',
              cod_available: 1,
              is_serviceable: 1,
            })
          }
          className="px-4 py-2 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
        >
          + Add Serviceable PIN Code
        </button>
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input required placeholder="6-digit PIN Code" value={form.pin_code || ''} onChange={(e) => setForm({ ...form, pin_code: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB] font-mono" />
            <input required placeholder="City" value={form.city || ''} onChange={(e) => setForm({ ...form, city: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input required placeholder="State" value={form.state || ''} onChange={(e) => setForm({ ...form, state: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="number" placeholder="Delivery Charge ₹" value={form.delivery_charge ?? 40} onChange={(e) => setForm({ ...form, delivery_charge: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input type="number" placeholder="Free Delivery Above ₹" value={form.free_delivery_threshold ?? 500} onChange={(e) => setForm({ ...form, free_delivery_threshold: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input type="number" placeholder="Min Order Value ₹" value={form.min_order_value ?? 100} onChange={(e) => setForm({ ...form, min_order_value: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <input placeholder="Estimated Delivery Messaging" value={form.estimated_delivery_text || ''} onChange={(e) => setForm({ ...form, estimated_delivery_text: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          <div className="flex gap-5 text-xs">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(form.is_serviceable)} onChange={(e) => setForm({ ...form, is_serviceable: e.target.checked ? 1 : 0 })} />
              <span>Serviceable</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(form.cod_available)} onChange={(e) => setForm({ ...form, cod_available: e.target.checked ? 1 : 0 })} />
              <span>COD Available</span>
            </label>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-5 py-2 rounded bg-[#1B4332] text-white text-xs font-semibold">Save Zone</button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 rounded border border-[#D1D5DB] text-xs font-semibold">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
            <tr>
              <th className="py-3 px-4 font-semibold">PIN Code</th>
              <th className="py-3 px-4 font-semibold">Location</th>
              <th className="py-3 px-4 font-semibold text-right">Fee</th>
              <th className="py-3 px-4 font-semibold text-right">Free Above</th>
              <th className="py-3 px-4 font-semibold">COD</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {zones.map((z) => (
              <tr key={z.id}>
                <td className="py-3 px-4 font-mono font-bold text-[#1B4332]">{z.pin_code}</td>
                <td className="py-3 px-4">{z.city}, {z.state}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatINR(z.delivery_charge)}</td>
                <td className="py-3 px-4 text-right tabular-nums">{formatINR(z.free_delivery_threshold)}</td>
                <td className="py-3 px-4">{z.cod_available ? 'Yes' : 'No'}</td>
                <td className="py-3 px-4">{z.is_serviceable ? 'Active' : 'Paused'}</td>
                <td className="py-3 px-4 text-right space-x-2">
                  <button type="button" onClick={() => setForm(z)} className="text-[#1B4332] font-semibold hover:underline">Edit</button>
                  <button type="button" onClick={() => handleDelete(z.id)} className="text-[#B91C1C] font-semibold hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsView() {
  const { refreshBootstrap, showToast } = useStore();
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest<{ settings: StoreSettings }>('/api/admin/settings')
      .then((r) => setSettings(r.settings))
      .catch(() => undefined);
  }, []);

  if (!settings) return <div className="h-48 bg-[#E5E7EB] rounded-xl animate-pulse" />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ settings }),
      });
      await refreshBootstrap();
      showToast('Store settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6 text-sm">
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">General & Contact Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Store Name</label>
            <input value={settings.store_name} onChange={(e) => setSettings({ ...settings, store_name: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Email</label>
            <input value={settings.contact_email} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Contact Phone</label>
            <input value={settings.contact_phone} onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">GSTIN (Optional)</label>
            <input value={settings.gstin} onChange={(e) => setSettings({ ...settings, gstin: e.target.value })} placeholder="Leave blank if not applicable" className="w-full px-3 py-2 rounded border border-[#D1D5DB] font-mono" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Business Address</label>
          <input value={settings.business_address} onChange={(e) => setSettings({ ...settings, business_address: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Tax Rate (%)</label>
            <input type="number" step="0.1" value={settings.tax_rate_percent} onChange={(e) => setSettings({ ...settings, tax_rate_percent: Number(e.target.value) })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium pt-5">
            <input type="checkbox" checked={settings.cod_enabled} onChange={(e) => setSettings({ ...settings, cod_enabled: e.target.checked })} />
            <span>Enable Cash on Delivery globally</span>
          </label>
        </div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold">Editable Store Policies</h2>
        <div>
          <label className="block text-xs font-semibold mb-1">Shipping Policy</label>
          <textarea rows={3} value={settings.policies.shipping} onChange={(e) => setSettings({ ...settings, policies: { ...settings.policies, shipping: e.target.value } })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Return & Refund Policy</label>
          <textarea rows={3} value={settings.policies.returns} onChange={(e) => setSettings({ ...settings, policies: { ...settings.policies, returns: e.target.value } })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Privacy Policy</label>
          <textarea rows={3} value={settings.policies.privacy} onChange={(e) => setSettings({ ...settings, policies: { ...settings.policies, privacy: e.target.value } })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Terms & Conditions</label>
          <textarea rows={3} value={settings.policies.terms} onChange={(e) => setSettings({ ...settings, policies: { ...settings.policies, terms: e.target.value } })} className="w-full px-3 py-2 rounded border border-[#D1D5DB]" />
        </div>
      </div>

      <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white font-semibold">
        {saving ? 'Saving...' : 'Save Store Settings'}
      </button>
    </form>
  );
}
