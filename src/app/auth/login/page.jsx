'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Moon, Mail, Chrome } from 'lucide-react';
import { getSupabaseBrowser, isSupabaseConfigured } from '@/lib/supabase/client';
import { safeRedirectPath } from '@/lib/safeRedirect';

const withTimeout = (promise, ms = 12000) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error('Login membutuhkan waktu terlalu lama. Cek koneksi dan konfigurasi Supabase.')), ms)),
]);

function LoginContent() {
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const next = safeRedirectPath(params.get('next'));

  const submit = async (event) => {
    event.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase) return setMessage('Supabase belum dikonfigurasi. Isi .env.local terlebih dahulu.');
    setBusy(true); setMessage('');
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const result = isRegister
        ? await withTimeout(supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }))
        : await withTimeout(supabase.auth.signInWithPassword({ email, password }));
      if (result.error) return setMessage(result.error.message);
      if (isRegister && !result.data.session) return setMessage('Cek email untuk mengonfirmasi akunmu.');
      // Full navigation menghindari race antara cookie Supabase yang baru dibuat
      // dan proxy Next.js yang melindungi halaman tujuan.
      window.location.assign(next);
    } catch (error) {
      setMessage(error.message || 'Tidak dapat terhubung ke layanan login. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return setMessage('Supabase belum dikonfigurasi.');
    setBusy(true); setMessage('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
      if (error) setMessage(error.message);
    } catch (error) {
      setMessage(error.message || 'Tidak dapat memulai login Google.');
    } finally {
      setBusy(false);
    }
  };

  return <main className='min-h-screen bg-gradient-to-b from-indigo-950 to-slate-950 px-5 flex items-center justify-center'>
    <section className='w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl'>
      <div className='mb-6 text-center'><div className='mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white'><Moon /></div><h1 className='text-xl font-bold text-slate-900'>Masuk ke Ruang Taqwa</h1><p className='mt-1 text-sm text-slate-500'>Simpan perjalanan ibadahmu dengan aman.</p></div>
      <form onSubmit={submit} className='space-y-3'>
        <input required type='email' value={email} onChange={(e) => setEmail(e.target.value)} placeholder='Email' className='w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500' />
        <input required minLength={6} type='password' value={password} onChange={(e) => setPassword(e.target.value)} placeholder='Password (min. 6 karakter)' className='w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500' />
        {message && <p className='text-sm text-rose-600'>{message}</p>}
        <button disabled={busy || !isSupabaseConfigured()} className='flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white disabled:opacity-50'><Mail size={16}/>{busy ? 'Memproses...' : isRegister ? 'Buat akun' : 'Masuk'}</button>
      </form>
      <button onClick={google} disabled={!isSupabaseConfigured()} className='mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50'><Chrome size={16}/>Lanjutkan dengan Google</button>
      <button onClick={() => { setIsRegister(!isRegister); setMessage(''); }} className='mt-5 w-full text-sm text-indigo-600'>{isRegister ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>
      <Link href='/' className='mt-4 block text-center text-xs text-slate-400'>Lanjut sebagai tamu</Link>
    </section>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={<main className='min-h-screen bg-slate-950' />}><LoginContent /></Suspense>;
}
