import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import SeoHead from '../components/SeoHead';

export function LoginPage() {
  const { loginCustomer } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await loginCustomer(email, password);
      if (user.role === 'admin' && !searchParams.get('redirect')) {
        navigate('/admin');
      } else {
        navigate(redirect);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <SeoHead title="Sign In — ARRBRIVA" />
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 space-y-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold text-[#1F2937]">Sign In</h1>
          <p className="text-sm text-[#6B7280] mt-1">Welcome back to ARRBRIVA</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-semibold text-[#374151] mb-1">
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="login-password" className="block text-xs font-semibold text-[#374151]">
                Password
              </label>
              <Link to="/forgot-password" className="text-xs text-[#1B4332] hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold transition-colors"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-[#6B7280]">
          New to ARRBRIVA?{' '}
          <Link
            to={`/register${redirect !== '/account' ? `?redirect=${encodeURIComponent(redirect)}` : ''}`}
            className="font-semibold text-[#1B4332] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { registerCustomer } = useStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/account';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerCustomer({
        full_name: fullName,
        email,
        mobile,
        password,
        confirm_password: confirmPassword,
        accept_terms: acceptTerms,
      });
      navigate(redirect);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <SeoHead title="Create Account — ARRBRIVA" />
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 space-y-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold text-[#1F2937]">Create Account</h1>
          <p className="text-sm text-[#6B7280] mt-1">Save addresses, track orders, and manage your wishlist</p>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#374151] mb-1">
              Full Name *
            </label>
            <input
              id="reg-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-email" className="block text-xs font-semibold text-[#374151] mb-1">
              Email Address *
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-mobile" className="block text-xs font-semibold text-[#374151] mb-1">
              Mobile Number *
            </label>
            <input
              id="reg-mobile"
              type="tel"
              required
              placeholder="10-digit Indian mobile"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-password" className="block text-xs font-semibold text-[#374151] mb-1">
              Password (min 6 characters) *
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
            />
          </div>
          <div>
            <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#374151] mb-1">
              Confirm Password *
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
            />
          </div>
          <label className="flex items-start gap-2 text-xs text-[#4B5563] cursor-pointer">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-0.5 rounded"
            />
            <span>
              I accept the{' '}
              <Link to="/terms" className="underline text-[#1B4332]">
                Terms & Conditions
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="underline text-[#1B4332]">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-[#6B7280]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#1B4332] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { showToast } = useStore();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [infoMsg, setInfoMsg] = useState('');
  const [error, setError] = useState('');

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ message: string; devResetToken?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        }
      );
      setInfoMsg(res.message);
      if (res.devResetToken) {
        setToken(res.devResetToken);
      }
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, new_password: newPassword }),
      });
      showToast(res.message, 'success');
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <SeoHead title="Reset Password — ARRBRIVA" />
      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 space-y-5">
        <h1 className="font-display text-2xl font-semibold text-[#1F2937] text-center">
          Reset Password
        </h1>
        {error && <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] p-3 rounded">{error}</p>}
        {infoMsg && <p className="text-xs text-[#1B4332] bg-[#EEF4EC] p-3 rounded">{infoMsg}</p>}

        {step === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label htmlFor="fp-email" className="block text-xs font-semibold mb-1">
                Registered Email Address
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
            >
              Send Reset Instructions
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label htmlFor="fp-token" className="block text-xs font-semibold mb-1">
                Reset Token
              </label>
              <input
                id="fp-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="fp-newpass" className="block text-xs font-semibold mb-1">
                New Password
              </label>
              <input
                id="fp-newpass"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
