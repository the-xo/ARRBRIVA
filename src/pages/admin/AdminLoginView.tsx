import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, setInMemoryAuthToken } from '../../lib/api';
import type { User } from '../../types';
import SeoHead from '../../components/SeoHead';

interface AdminLoginViewProps {
  needsSetup: boolean;
  envPasscodeConfigured: boolean;
  onAuthenticated: (user: User) => void;
}

export default function AdminLoginView({
  needsSetup,
  envPasscodeConfigured,
  onAuthenticated,
}: AdminLoginViewProps) {
  const [fullName, setFullName] = useState('Store Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ user: User; token: string }>('/api/admin/auth/claim', {
        method: 'POST',
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          confirm_password: confirmPassword,
        }),
      });
      setInMemoryAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ user: User; token: string }>('/api/admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setInMemoryAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid administrator credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#132E21] flex items-center justify-center p-4">
      <SeoHead title="Admin Portal — ARRBRIVA" />
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-3">
          <img
            src="/assets/arrbriva-logo-transparent.png"
            alt="ARRBRIVA"
            className="h-11 w-auto mx-auto object-contain"
          />
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332]">
            {needsSetup ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{needsSetup ? 'Initial Administrator Setup' : 'Administrator Sign In'}</span>
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#1F2937]">
            {needsSetup ? 'Claim Admin Access' : 'ARRBRIVA Store Console'}
          </h1>
          <p className="text-xs text-[#6B7280]">
            {needsSetup
              ? 'Create your administrator credentials to unlock product, inventory, and order management.'
              : envPasscodeConfigured
              ? 'Enter your administrator email and server-configured passcode.'
              : 'Sign in with your verified administrator email and password.'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        {needsSetup ? (
          <form onSubmit={handleClaim} className="space-y-4">
            <div>
              <label htmlFor="admin-claim-name" className="block text-xs font-semibold text-[#374151] mb-1">
                Administrator Name
              </label>
              <input
                id="admin-claim-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-claim-email" className="block text-xs font-semibold text-[#374151] mb-1">
                Administrator Email *
              </label>
              <input
                id="admin-claim-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yourstore.com"
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-claim-pass" className="block text-xs font-semibold text-[#374151] mb-1">
                Password (min 8 characters) *
              </label>
              <input
                id="admin-claim-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-claim-confirm" className="block text-xs font-semibold text-[#374151] mb-1">
                Confirm Password *
              </label>
              <input
                id="admin-claim-confirm"
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
            >
              {submitting ? 'Setting up...' : 'Claim Administrator Account'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-login-email" className="block text-xs font-semibold text-[#374151] mb-1">
                Administrator Email
              </label>
              <input
                id="admin-login-email"
                type="email"
                required={!envPasscodeConfigured}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-login-pass" className="block text-xs font-semibold text-[#374151] mb-1">
                {envPasscodeConfigured ? 'Admin Passcode' : 'Password'}
              </label>
              <input
                id="admin-login-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
            >
              {submitting ? 'Verifying...' : 'Sign In to Admin'}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-[#F3F4F6] text-center">
          <Link to="/" className="text-xs text-[#1B4332] hover:underline font-medium">
            ← Return to ARRBRIVA Storefront
          </Link>
        </div>
      </div>
    </div>
  );
}
