'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getSession, signIn, signOut } from 'next-auth/react';
import { AdminAuthService } from '@/app/lib/adminAuth';
import { logger } from '@/app/lib/logger';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [botToken, setBotToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [botLoading, setBotLoading] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);

    const checkSession = async () => {
      const session = await getSession();
      if (session?.user) {
        const isAdmin = await AdminAuthService.isAdmin();
        if (isAdmin) {
          router.push('/admin');
        } else {
          await signOut({ redirect: false });
        }
      }
    };

    checkSession();
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError(result?.error || 'Invalid email or password');
        return;
      }

      const session = await getSession();
      if (session?.user?.id) {
        const isAdmin = await AdminAuthService.isAdmin();
        if (isAdmin) {
          await AdminAuthService.updateLastSignIn(session.user.id);
          router.push('/admin');
        } else {
          await signOut({ redirect: false });
          setError('Access denied. Only administrators can access this area.');
        }
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      logger.error('Login error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleBotLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBotLoading(true);

    try {
      const result = await signIn('bot-token', {
        token: botToken,
        redirect: false,
      });

      if (!result || result.error) {
        setError('Invalid bot token');
        return;
      }

      const session = await getSession();
      if (session?.user?.id) {
        const isAdmin = await AdminAuthService.isAdmin();
        if (isAdmin) {
          router.push('/admin');
        } else {
          await signOut({ redirect: false });
          setError('This bot token cannot access the admin area.');
        }
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      logger.error('Bot login error:', err);
    } finally {
      setBotLoading(false);
    }
  };

  if (!isClient) {
    return (
      <div className="min-h-screen bg-[#F2F2F7] lg:bg-gray-50" aria-hidden />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F2F2F7] lg:bg-gray-50">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(2rem,env(safe-area-inset-top))] sm:px-6 lg:justify-center lg:py-12">
        <div className="mb-8 text-center lg:mb-10">
          <Link href="/" className="mb-6 inline-flex items-center justify-center">
            <Image
              src="/KMTCS-NEW-LOGO.svg"
              alt="KMTCS"
              width={140}
              height={48}
              className="h-9 w-auto lg:h-10"
              priority
            />
          </Link>
          <h1 className="text-[28px] font-bold tracking-tight text-slate-900 lg:text-3xl">
            Admin
          </h1>
          <p className="mt-1.5 text-[15px] text-slate-500 lg:text-base lg:text-slate-600">
            Sign in to continue
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm max-lg:border-0 max-lg:shadow-none lg:border lg:border-slate-200/80 lg:p-8 lg:shadow-sm">
          <form className="space-y-5" onSubmit={handleLogin}>
            {error ? (
              <div className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-[13px] font-medium text-slate-500 lg:text-sm lg:text-slate-700"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border-0 bg-[#F2F2F7] px-4 py-3.5 text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 lg:border lg:border-slate-300 lg:bg-white lg:py-3 lg:text-sm lg:shadow-sm lg:focus:border-indigo-500"
                placeholder="you@company.com"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-medium text-slate-500 lg:text-sm lg:text-slate-700"
              >
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border-0 bg-[#F2F2F7] px-4 py-3.5 text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 lg:border lg:border-slate-300 lg:bg-white lg:py-3 lg:text-sm lg:shadow-sm lg:focus:border-indigo-500"
                placeholder="Your password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-3.5 text-[16px] font-semibold text-white shadow-sm shadow-indigo-600/20 transition-transform active:scale-[0.98] disabled:opacity-60 lg:text-sm lg:hover:bg-indigo-700"
            >
              {loading ? 'Signing in…' : 'Sign in'}
            </button>

            <div className="text-center">
              <a
                href="/reset-password"
                className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-indigo-600 lg:text-sm lg:hover:text-indigo-700"
              >
                Forgot password?
              </a>
            </div>
          </form>
        </div>

        <div className="mt-4 rounded-2xl bg-white p-5 shadow-sm max-lg:border-0 max-lg:shadow-none lg:border lg:border-slate-200/80 lg:p-8 lg:shadow-sm">
          <form className="space-y-5" onSubmit={handleBotLogin}>
            <div>
              <label
                htmlFor="bot-token"
                className="mb-1.5 block text-[13px] font-medium text-slate-500 lg:text-sm lg:text-slate-700"
              >
                Bot token
              </label>
              <input
                id="bot-token"
                name="bot-token"
                type="password"
                autoComplete="off"
                required
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                className="w-full rounded-xl border-0 bg-[#F2F2F7] px-4 py-3.5 text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 lg:border lg:border-slate-300 lg:bg-white lg:py-3 lg:text-sm lg:shadow-sm lg:focus:border-indigo-500"
                placeholder="kmtcs_bot_…"
              />
            </div>
            <button
              type="submit"
              disabled={botLoading}
              className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-[16px] font-semibold text-slate-800 shadow-sm transition-transform active:scale-[0.98] disabled:opacity-60 lg:text-sm lg:hover:bg-slate-50"
            >
              {botLoading ? 'Signing in…' : 'Sign in with bot token'}
            </button>
          </form>
        </div>

        <p className="mt-auto pt-8 text-center text-[12px] text-slate-400 lg:mt-8 lg:pt-0">
          Authorized administrators only
        </p>
      </div>
    </div>
  );
}
