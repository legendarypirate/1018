'use client';

import React, { useState, useEffect, useCallback, FormEvent } from 'react';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { ThemeToggle } from '@/components/theme-toggle';

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    document.title = 'Нэвтрэх · 1018';
  }, []);

  const doLogin = useCallback(async () => {
    if (!username.trim() || !password) {
      toast.error('Нэвтрэх нэр болон нууц үгээ оруулна уу!');
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!apiUrl) {
        toast.error('API холбоос тохируулаагүй байна.');
        return;
      }

      const res = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
        signal: controller.signal,
        credentials: 'omit',
      });

      const data = await res.json();

      if (res.ok && data.success) {
        toast.success('Амжилттай нэвтрэлээ!');
        const { token, user } = data;
        localStorage.setItem('token', token);
        localStorage.setItem('user', JSON.stringify(user));
        localStorage.setItem('permissions', JSON.stringify(user.permissions));
        localStorage.setItem('role', user.role?.toString() ?? '');
        localStorage.setItem('username', user.username);
        router.push('/admin');
      } else {
        toast.error(data.message || 'Нэвтрэх нэр эсвэл нууц үг буруу байна!');
      }
    } catch (error: unknown) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          toast.error('Холболт удаан боллоо. Дахин оролдоно уу.');
        } else {
          console.error(error);
          toast.error('Сервертэй холбогдож чадсангүй!');
        }
      } else {
        toast.error('Сервертэй холбогдож чадсангүй!');
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  }, [username, password, router]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!loading) void doLogin();
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col bg-background lg:flex-row">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <section className="relative hidden lg:flex lg:w-[58%] min-h-screen overflow-hidden">
        <Image
          src="/login-hero.jpg"
          alt="1018 дэлгүүрийн агуулах, хүргэлт"
          fill
          priority
          className="object-cover"
          sizes="58vw"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(135deg, rgba(32,74,53,0.82) 0%, rgba(32,74,53,0.35) 55%, rgba(0,0,0,0.25) 100%)',
          }}
        />
        <div className="relative z-10 flex flex-col justify-end p-12 xl:p-16 text-white max-w-xl">
          <p className="text-sm font-semibold tracking-[0.2em] uppercase text-white/80 mb-3">
            1018 Shop
          </p>
          <h2 className="text-4xl xl:text-5xl font-bold leading-tight mb-4">
            Агуулах &amp; хүргэлтийн удирдлага
          </h2>
          <p className="text-lg text-white/90 leading-relaxed">
            Бараа, үлдэгдэл, хүргэлтийг нэг дороос хянах админ систем.
          </p>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center bg-background px-5 py-10 sm:px-8">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden relative -mx-5 sm:-mx-8 mb-8 h-44 sm:h-52 overflow-hidden rounded-b-2xl">
            <Image
              src="/login-hero.jpg"
              alt=""
              fill
              className="object-cover"
              sizes="100vw"
              priority
            />
            <div className="absolute inset-0 bg-[#204A35]/70" />
            <div className="absolute inset-0 flex flex-col justify-center px-6 text-white">
              <span className="text-xs font-semibold tracking-widest uppercase opacity-90">1018 Shop</span>
              <span className="text-xl font-bold mt-1">Нэвтрэх</span>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-lg sm:p-10">
            <div className="mb-8 hidden lg:block">
              <div
                className="mb-4 inline-flex h-12 min-w-12 items-center justify-center rounded-xl px-2.5 text-sm font-bold text-white sm:text-base"
                style={{ background: 'linear-gradient(135deg, #389e0d, #204A35)' }}
              >
                1018
              </div>
              <h1 className="text-2xl font-bold text-foreground">Нэвтрэх</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Системд нэвтрэхийн тулд бүртгэлээ оруулна уу.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-foreground">
                  Нэвтрэх нэр
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Жишээ: admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
                  required
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-foreground">
                  Нууц үг
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-60"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full text-white font-semibold py-3.5 rounded-xl shadow-md transition-all duration-200 disabled:opacity-55 hover:brightness-105 active:scale-[0.99]"
                style={{
                  background: 'linear-gradient(135deg, #43a047 0%, #2e7d32 50%, #204A35 100%)',
                }}
              >
                {loading ? 'Нэвтрэж байна...' : 'Нэвтрэх'}
              </button>
            </form>

            <p className="mt-8 text-center text-sm leading-relaxed text-muted-foreground">
              Бүртгэлгүй бол системийн админтай холбогдоно уу.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}