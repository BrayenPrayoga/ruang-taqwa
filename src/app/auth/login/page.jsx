'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MoonStar, Sparkles } from 'lucide-react';
import { getSupabaseBrowser, isSupabaseConfigured } from '@/lib/supabase/client';
import { safeRedirectPath } from '@/lib/safeRedirect';
import styles from './login.module.css';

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
  const [messageType, setMessageType] = useState('error');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const next = safeRedirectPath(params.get('next'));

  const submit = async (event) => {
    event.preventDefault();
    const supabase = getSupabaseBrowser();
    if (!supabase) return setMessage('Supabase belum dikonfigurasi. Isi .env.local terlebih dahulu.');
    setBusy(true); setMessage(''); setMessageType('error');
    try {
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const result = isRegister
        ? await withTimeout(supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }))
        : await withTimeout(supabase.auth.signInWithPassword({ email, password }));
      if (result.error) return setMessage(result.error.message);
      if (isRegister && !result.data.session) { setMessageType('success'); return setMessage('Cek email untuk mengonfirmasi akunmu.'); }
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
    setBusy(true); setMessage(''); setMessageType('error');
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
      if (error) setMessage(error.message);
    } catch (error) {
      setMessage(error.message || 'Tidak dapat memulai login Google.');
    } finally {
      setBusy(false);
    }
  };

  return <main className={styles.page}>
    <div className={styles.shell}>
      <aside className={styles.story} aria-label='Tentang Ruang Taqwa'>
        <div className={styles.storyGlow} aria-hidden='true' />
        <div className={styles.stars} aria-hidden='true'><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span><span>✧</span><span>✦</span></div>
        <Link href='/' className={styles.storyBrand}><span className={styles.brandMark}><MoonStar size={20}/></span><span>ruang<span className={styles.brandAccent}>taqwa</span><small>RUANG UNTUK BERTUMBUH</small></span></Link>
        <div className={styles.storyContent}>
          <span className={styles.eyebrow}><span /> TEMAN IBADAHMU</span>
          <h2>Selangkah lebih<br/><em>dekat</em> pada-Nya.</h2>
          <p>Setiap langkah kecilmu berarti. Mari tumbuh dan menghidupkan hari dengan kebaikan.</p>
          <div className={styles.storyDivider} /><span className={styles.storyNote}><Sparkles size={15}/> Teman perjalanan ibadahmu</span>
        </div>
        <div className={styles.archIllustration} aria-hidden='true'>
          <div className={styles.archOutline}><div className={styles.archInner}><div className={styles.moon}/><span className={styles.archStar}>✦</span><span className={styles.archStarTwo}>✧</span><div className={styles.landscape}><svg viewBox='0 0 400 120' preserveAspectRatio='none'><path d='M0 78 Q48 35 105 79 Q160 117 215 70 Q264 26 314 63 Q354 95 400 52 L400 120 L0 120Z' fill='#6979bf' opacity='.35'/><path d='M0 96 Q70 46 139 94 Q206 129 266 78 Q325 42 400 87 L400 120 L0 120Z' fill='#b6a3d4' opacity='.36'/></svg></div></div></div>
        </div>
        <div className={styles.storyFooter}>DIBUAT UNTUK SETIAP LANGKAH KEBAIKAN <span>✦</span></div>
      </aside>

      <section className={styles.formSide}>
        <div className={styles.formTop}><Link href='/' className={styles.backLink}><ArrowLeft size={16}/> Kembali ke beranda</Link><span className={styles.topStar} aria-hidden='true'>✧</span></div>
        <div className={styles.formWrap}>
          <div className={styles.mobileBrand}><span className={styles.mobileMark}><MoonStar size={20}/></span><span>ruang<span>taqwa</span></span></div>
          <div className={styles.welcomeLabel}><Sparkles size={14}/> {isRegister ? 'MULAI PERJALANANMU' : 'SENANG BERTEMU LAGI'}</div>
          <h1>{isRegister ? 'Buat akun baru' : 'Assalamu’alaikum,'}<br/><span>{isRegister ? 'sahabat.' : 'sahabat.'}</span></h1>
          <p className={styles.intro}>{isRegister ? 'Buat akun untuk menyimpan setiap langkah kebaikanmu.' : 'Selamat datang kembali. Masuk untuk melanjutkan perjalanan ibadahmu.'}</p>

          <button type='button' onClick={google} disabled={busy || !isSupabaseConfigured()} className={styles.googleButton}>
            <svg aria-hidden='true' width='19' height='19' viewBox='0 0 48 48'><path fill='#4285F4' d='M43.61 24.46c0-1.36-.12-2.67-.35-3.93H24v7.44h11a9.4 9.4 0 0 1-4.08 6.16v5h6.6c3.87-3.56 6.09-8.8 6.09-14.67Z'/><path fill='#34A853' d='M24 44.5c5.53 0 10.17-1.83 13.56-4.96l-6.6-5c-1.83 1.22-4.18 1.94-6.96 1.94-5.33 0-9.85-3.59-11.46-8.41H5.72v5.15A20.49 20.49 0 0 0 24 44.5Z'/><path fill='#FBBC05' d='M12.54 28.07a12.3 12.3 0 0 1 0-8.14v-5.15H5.72a20.5 20.5 0 0 0 0 18.44l6.82-5.15Z'/><path fill='#EA4335' d='M24 11.52c3.01 0 5.71 1.04 7.84 3.08l5.88-5.88A19.7 19.7 0 0 0 24 3.5 20.49 20.49 0 0 0 5.72 14.78l6.82 5.15c1.61-4.82 6.13-8.41 11.46-8.41Z'/></svg>
            Lanjutkan dengan Google
          </button>
          <div className={styles.separator}><span/>atau dengan email<span/></div>
          <form onSubmit={submit} className={styles.form}>
            <label htmlFor='email'>Alamat email</label>
            <div className={styles.inputWrap}><Mail size={18} aria-hidden='true'/><input id='email' required type='email' autoComplete='email' value={email} onChange={(e) => setEmail(e.target.value)} placeholder='nama@email.com' /></div>
            <label htmlFor='password'>Kata sandi</label>
            <div className={styles.inputWrap}><LockKeyhole size={18} aria-hidden='true'/><input id='password' required minLength={6} type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder='Minimal 6 karakter' /><button type='button' className={styles.showPassword} onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div>
            {message && <p role={messageType === 'error' ? 'alert' : 'status'} className={messageType === 'success' ? styles.success : styles.error}>{message}</p>}
            <button disabled={busy || !isSupabaseConfigured()} className={styles.submitButton}><span>{busy ? 'Memproses...' : isRegister ? 'Buat akun' : 'Masuk'}</span><ArrowRight size={18}/></button>
          </form>
          <p className={styles.switchMode}>{isRegister ? 'Sudah punya akun?' : 'Belum punya akun?'} <button type='button' disabled={busy} onClick={() => { setIsRegister(!isRegister); setMessage(''); }}>{isRegister ? 'Masuk di sini' : 'Daftar sekarang'}</button></p>
          <div className={styles.guestSection}><span>Ingin melihat-lihat dulu?</span><Link href='/'>Lanjut sebagai tamu <ArrowRight size={15}/></Link></div>
        </div>
        <p className={styles.footer}>DENGAN HATI, UNTUK IBADAH <span>✦</span></p>
      </section>
    </div>
  </main>;
}

export default function LoginPage() {
  return <Suspense fallback={<main className='min-h-screen bg-slate-950' />}><LoginContent /></Suspense>;
}
