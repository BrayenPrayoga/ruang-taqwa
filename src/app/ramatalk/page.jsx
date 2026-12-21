'use client';

import React, { useState, useRef, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import {
  ArrowLeft,
  Send,
  Sparkles,
  User,
  Bot,
  MessageCircle,
  Heart,
  BookOpen,
  Scale,
  ScrollText,
} from 'lucide-react';
import Link from 'next/link';
import useUser from '@/hooks/useUser';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import useRamadhanSettings from '@/hooks/useRamadhanSettings';

dayjs.locale('id');

const RAMATALK_MODES = [
  { id: 'ngobrol', label: 'Ngobrol', icon: MessageCircle },
  { id: 'doa', label: 'Cari Doa', icon: Heart },
  { id: 'surah', label: 'Cari Surah', icon: BookOpen },
  { id: 'fiqih', label: 'Tanya Fiqih', icon: Scale },
  { id: 'hadits', label: 'Cari Hadits', icon: ScrollText },
];

const MODE_ICONS = { MessageCircle, Heart, BookOpen, Scale, ScrollText };

const formatWibTime = (value) => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }).format(new Date(value)).replace('.', ':');
const formatCountdown = (resetAt, now) => {
  const remaining = Math.max(0, new Date(resetAt).getTime() - now);
  const hours = Math.floor(remaining / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${hours}j ${minutes}m ${seconds}d`;
};

function RamatalkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeMode, setActiveMode] = useState('ngobrol');
  const [modes, setModes] = useState(RAMATALK_MODES);
  const [journalContext, setJournalContext] = useState(null);
  const [limitInfo, setLimitInfo] = useState(null);
  const [quotaNow, setQuotaNow] = useState(Date.now());
  const messagesEndRef = useRef(null);
  const { user } = useUser();
  const { settings: ramadhanSettings, loading: ramadhanLoading } = useRamadhanSettings();

  useEffect(() => {
    const mode = searchParams.get('mode');
    const q = searchParams.get('q');

    if (mode && modes.find((item) => item.id === mode)) {
      setActiveMode(mode);
    }

    if (q) {
      setInput(q);
    }
  }, [searchParams, modes]);

  useEffect(() => {
    const db = getSupabaseBrowser();
    if (!db) return;
    db.from('ai_modes').select('id, label, icon').eq('is_active', true).order('sort_order').then(({ data }) => {
      if (!data?.length) return;
      setModes(data.map((mode) => ({ ...mode, icon: MODE_ICONS[mode.icon] || Bot })));
    });
  }, []);

  useEffect(() => {
    if (!modes.some((mode) => mode.id === activeMode)) setActiveMode(modes[0]?.id || 'ngobrol');
  }, [activeMode, modes]);

  useEffect(() => {
    if (!limitInfo?.resetAt) return undefined;
    const updateClock = () => {
      const now = Date.now();
      setQuotaNow(now);
      if (now >= new Date(limitInfo.resetAt).getTime()) setLimitInfo(null);
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [limitInfo]);

  useEffect(() => {
    const savedContext = sessionStorage.getItem('ramatalk_journal_context');
    if (savedContext) {
      try {
        const parsedContext = JSON.parse(savedContext);
        setJournalContext(parsedContext);

        setMessages([
          {
            id: 1,
            role: 'ai',
            text: `Halo! 👋\nAku lihat kamu baru saja menulis catatan berjudul "${parsedContext.title}". Ada yang mau diceritakan lebih lanjut tentang perasaanmu? Aku siap dengerin. 🤍`,
          },
        ]);
        sessionStorage.removeItem('ramatalk_journal_context');
      } catch (error) {
        console.error(error);
      }
    } else {
      setMessages([
        {
          id: 1,
          role: 'ai',
          text: 'Assalamualaikum! 👋\nAku Ramatalk. Mau ngobrol santai atau cari info ibadah spesifik? Pilih mode di atas dan tanyain aja ke aku!',
        },
      ]);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userText = input;
    const userMessage = { id: Date.now(), role: 'user', text: userText };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    const now = dayjs();
    const currentHour = now.hour();
    const greeting =
      currentHour < 11
        ? 'Pagi'
        : currentHour < 15
          ? 'Siang'
          : currentHour < 18
            ? 'Sore'
            : 'Malam';
    const ramadhanStart = dayjs(ramadhanSettings.start_date).startOf('day');
    const dayDiff = now.startOf('day').diff(ramadhanStart, 'day') + 1;
    const currentDay = !ramadhanLoading && dayDiff >= 1 && dayDiff <= Number(ramadhanSettings.total_days) ? dayDiff : 0;

    try {
      const res = await fetch('/api/ramatalk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          context: {
            timeString: now.format('HH:mm'),
            greeting,
            day: currentDay,
            mode: activeMode,
            journalContext: journalContext
              ? `User baru saja menulis Jurnal: "${journalContext.title}". Isinya: "${journalContext.content}".`
              : null,
          },
          history: messages.slice(-12),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'GUEST_LIMIT') setLimitInfo({ resetAt: data.reset_at, windowStartedAt: data.window_started_at, limit: data.limit });
        throw new Error(data.error || 'Gagal menghubungi Ramatalk');
      }
      const aiMessage = {
        id: Date.now() + 1,
        role: 'ai',
        text: data.reply || 'Maaf, aku bingung jawabnya. Coba tanya lain? 🤔',
      };
      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'ai',
          text: error instanceof Error ? error.message : 'Ramatalk sedang tidak tersedia. Coba lagi sebentar.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className='min-h-screen bg-[#F6F9FC] dark:bg-slate-950 flex flex-col text-slate-800 dark:text-slate-100'>
      <header className='bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 px-4 py-3 sticky top-0 z-40 flex items-center gap-3'>
        <button
          onClick={() => router.push('/')}
          className='p-2 -ml-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors'
        >
          <ArrowLeft size={20} className='text-slate-600 dark:text-slate-300' />
        </button>

        <div className='w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg'>
          <Sparkles size={20} />
        </div>

        <div>
          <h1 className='font-bold leading-tight'>Ramatalk AI</h1>
          <div className='flex items-center gap-1.5'>
            <span className='w-2 h-2 bg-emerald-500 rounded-full animate-pulse'></span>
            <p className='text-xs text-slate-500 dark:text-slate-400 font-medium'>
              Online
            </p>
          </div>
        </div>
      </header>

      <div className='bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 py-2.5 px-4 flex gap-2 overflow-x-auto custom-scrollbar sticky top-[64px] z-30'>
        {modes.map((mode) => (
          <button
            key={mode.id}
            onClick={() => setActiveMode(mode.id)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition-all ${
              activeMode === mode.id
                ? 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-100 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <mode.icon
              size={14}
              className={
                activeMode === mode.id
                  ? 'text-indigo-600 dark:text-indigo-300'
                  : 'text-slate-400 dark:text-slate-500'
              }
            />
            {mode.label}
          </button>
        ))}
      </div>

      <main className='flex-1 p-4 space-y-4 pb-28 overflow-y-auto'>
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-end gap-2 ${
              msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                msg.role === 'user'
                  ? 'bg-slate-200 dark:bg-slate-700'
                  : 'bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300'
              }`}
            >
              {msg.role === 'user' ? <User size={16} /> : <Bot size={18} />}
            </div>

            <div
              className={`max-w-[85%] p-4 rounded-2xl text-[14px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-slate-800 dark:bg-slate-700 text-white rounded-tr-none'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-100 dark:border-slate-800 rounded-tl-none'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className='flex items-end gap-2'>
            <div className='w-8 h-8 bg-indigo-100 dark:bg-indigo-500/20 rounded-full flex items-center justify-center'>
              <Bot size={18} className='text-indigo-600 dark:text-indigo-300' />
            </div>
            <div className='bg-white dark:bg-slate-900 p-4 rounded-2xl rounded-tl-none border border-slate-100 dark:border-slate-800 text-sm text-slate-400 dark:text-slate-500 flex gap-1'>
              <span className='animate-bounce'>.</span>
              <span
                className='animate-bounce'
                style={{ animationDelay: '0.2s' }}
              >
                .
              </span>
              <span
                className='animate-bounce'
                style={{ animationDelay: '0.4s' }}
              >
                .
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      <div className='fixed bottom-0 left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800 p-4 pb-6'>
        {limitInfo && <div className='mx-auto mb-3 max-w-md rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-200'><p className='font-bold'>Batas {limitInfo.limit} chat tamu sudah tercapai.</p><p>Periode dimulai: {formatWibTime(limitInfo.windowStartedAt)} WIB.</p><p>Kuota tersedia lagi: {formatWibTime(limitInfo.resetAt)} WIB <span className='font-bold'>({formatCountdown(limitInfo.resetAt, quotaNow)})</span>.</p><Link href='/auth/login' className='font-bold underline'>Masuk sekarang</Link></div>}
        <form
          onSubmit={handleSend}
          className='max-w-md mx-auto relative flex items-center gap-2'
        >
          <input
            type='text'
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ketik untuk mode ${
              modes.find((m) => m.id === activeMode)?.label
            }...`}
            className='w-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-transparent rounded-full py-3.5 pl-5 pr-12 focus:bg-white dark:focus:bg-slate-900 focus:border-indigo-300 dark:focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 dark:focus:ring-indigo-500/20 outline-none transition-all text-sm'
            disabled={isLoading}
          />
          <button
            type='submit'
            disabled={isLoading || !input.trim()}
            className='absolute right-2 p-2.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:bg-slate-400 transition-colors shadow-md'
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

export default function RamatalkPage() {
  return (
      <Suspense
        fallback={
          <div className='min-h-screen bg-[#F6F9FC] dark:bg-slate-950 flex items-center justify-center text-slate-500'>
            Memuat asisten...
          </div>
        }
      >
        <RamatalkContent />
      </Suspense>
  );
}
