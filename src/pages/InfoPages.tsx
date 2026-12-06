import React, { useState } from 'react';
import { ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import SeoHead from '../components/SeoHead';

export function AboutPage() {
  const { settings } = useStore();
  const about = settings?.about_content;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <SeoHead title="About Us — ARRBRIVA" description={about?.intro} />
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 sm:p-10 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-[#F3F4F6]">
          <img
            src="/assets/arrbriva-logo-transparent.png"
            alt="ARRBRIVA"
            className="h-12 w-auto object-contain"
          />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F2937]">
          {about?.headline || 'About ARRBRIVA'}
        </h1>
        <p className="text-base text-[#374151] leading-relaxed font-medium">
          {about?.intro ||
            'ARRBRIVA brings fresh culinary herbs, exotic vegetables, and ready-to-eat salad products together in one digital storefront.'}
        </p>
        <div className="space-y-4 text-sm sm:text-base text-[#4B5563] leading-relaxed">
          {(about?.paragraphs || []).map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { settings, showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [subject, setSubject] = useState('Product or Order Inquiry');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, mobile, subject, message }),
      });
      showToast(res.message, 'success');
      setName('');
      setEmail('');
      setMobile('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title="Contact Us — ARRBRIVA" />
      <h1 className="font-display text-3xl font-semibold text-[#1F2937] mb-8">Contact Us</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#1F2937]">Store Details</h2>
          <div className="space-y-4 text-sm text-[#4B5563]">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1F2937]">Email</p>
                <p>{settings?.contact_email || 'Configure in Admin > Store Settings'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1F2937]">Phone</p>
                <p>{settings?.contact_phone || 'Configure in Admin > Store Settings'}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#1B4332] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1F2937]">Business Address</p>
                <p>{settings?.business_address || 'Configure in Admin > Store Settings'}</p>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1F2937]">Send a Message</h2>
          <div>
            <label htmlFor="c-name" className="block text-xs font-semibold mb-1">Full Name *</label>
            <input id="c-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2 rounded border border-[#D1D5DB] text-sm" />
          </div>
          <div>
            <label htmlFor="c-email" className="block text-xs font-semibold mb-1">Email *</label>
            <input id="c-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2 rounded border border-[#D1D5DB] text-sm" />
          </div>
          <div>
            <label htmlFor="c-mobile" className="block text-xs font-semibold mb-1">Mobile (Optional)</label>
            <input id="c-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} className="w-full px-3.5 py-2 rounded border border-[#D1D5DB] text-sm" />
          </div>
          <div>
            <label htmlFor="c-subject" className="block text-xs font-semibold mb-1">Subject</label>
            <input id="c-subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3.5 py-2 rounded border border-[#D1D5DB] text-sm" />
          </div>
          <div>
            <label htmlFor="c-msg" className="block text-xs font-semibold mb-1">Message *</label>
            <textarea id="c-msg" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3.5 py-2 rounded border border-[#D1D5DB] text-sm" />
          </div>
          <button type="submit" disabled={sending} className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold">
            {sending ? 'Sending...' : 'Submit Inquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function FaqsPage() {
  const { settings } = useStore();
  const faqs = settings?.faqs || [];
  const [openId, setOpenId] = useState<string>(faqs[0]?.id || '');

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title="Frequently Asked Questions — ARRBRIVA" />
      <h1 className="font-display text-3xl font-semibold text-[#1F2937] mb-6">
        Frequently Asked Questions
      </h1>
      <div className="bg-white border border-[#E5E7EB] rounded-xl divide-y divide-[#E5E7EB]">
        {faqs.map((faq) => {
          const isOpen = openId === faq.id;
          return (
            <div key={faq.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? '' : faq.id)}
                className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 font-semibold text-sm sm:text-base text-[#1F2937] hover:bg-[#FAF9F5]"
              >
                <span>{faq.question}</span>
                <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-sm text-[#4B5563] leading-relaxed">
                  {faq.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PolicyPage({ type }: { type: 'shipping' | 'returns' | 'privacy' | 'terms' }) {
  const { settings } = useStore();
  const titles: Record<typeof type, string> = {
    shipping: 'Shipping Policy',
    returns: 'Return and Refund Policy',
    privacy: 'Privacy Policy',
    terms: 'Terms and Conditions',
  };
  const body = settings?.policies?.[type] || '';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title={`${titles[type]} — ARRBRIVA`} />
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F2937]">{titles[type]}</h1>
        <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed whitespace-pre-line">
          {body}
        </p>
      </div>
    </div>
  );
}
