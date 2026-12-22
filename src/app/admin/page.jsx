'use client';

import { useEffect, useState } from 'react';
import { Bot, BookOpen, CalendarDays, HelpCircle, Info, LogOut, Pencil, Plus, Quote, RefreshCw, Scale, Settings, Shield, Trash2, Users } from 'lucide-react';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import ConfirmDialog from '@/components/UI/ConfirmDialog';
import AdminUserModal from '@/components/AdminUserModal';
import AdminFaqModal from '@/components/AdminFaqModal';
import AdminPrivacyModal from '@/components/AdminPrivacyModal';
import AdminStudyModal from '@/components/AdminStudyModal';
import AdminQuoteModal from '@/components/AdminQuoteModal';
import AdminAiModeModal from '@/components/AdminAiModeModal';
import DrawerConfirmLogout from '@/components/User/Drawer/DrawerConfirmLogout';
import AdminJournalPrompts from '@/components/AdminJournalPrompts';

const PANELS = [
  ['ramadhan', 'Pengaturan Ramadan', 'Atur tanggal dan durasi Ramadan', CalendarDays],
  ['limits', 'Batas Ramatalk', 'Atur kuota chat untuk tamu', Settings],
  ['modes', 'Mode & Prompt AI', 'Atur instruksi tiap mode Ramatalk', Bot],
  ['quote', 'Quotes of the Day', 'CRUD kutipan di Beranda', Quote],
  ['daily_knowledge', 'Daily Knowledge', 'CRUD materi pengetahuan harian', BookOpen],
  ['journal_prompts', 'Ide Tulisan Jurnal', 'Kelola ide tulisan setiap kategori jurnal', Pencil],
  ['about', 'Tentang Ramadhan', 'Konten halaman Tentang aplikasi', Info],
  ['privacy', 'Kebijakan Privasi', 'Konten kebijakan privasi', Shield],
  ['faq', 'Bantuan & FAQ', 'Pertanyaan dan jawaban bantuan', HelpCircle],
  ['users', 'Pengguna', 'Kelola role akun pengguna', Users],
];

const templates = {
  quote: '{\n  "text": "Isi kutipan",\n  "source": "QS. / HR."\n}',
  daily_knowledge: '{\n  "day": 1,\n  "title": "Judul materi",\n  "summary": "Ringkasan singkat"\n}',
  about: '{\n  "title": "Ruang Taqwa",\n  "body": "Deskripsi aplikasi."\n}',
  privacy: '{\n  "title": "Judul kebijakan",\n  "description": "Isi kebijakan."\n}',
  faq: '{\n  "question": "Pertanyaan?",\n  "answer": "Jawaban."\n}',
};

export default function AdminPage() {
  const [panel, setPanel] = useState(null);
  const [modes, setModes] = useState([]), [users, setUsers] = useState([]), [content, setContent] = useState([]);
  const [isUsersLoading, setIsUsersLoading] = useState(false);
  const [pendingUserIds, setPendingUserIds] = useState(() => new Set());
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [userModal, setUserModal] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [userToDelete, setUserToDelete] = useState(null);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [faqModal, setFaqModal] = useState(null);
  const [faqForm, setFaqForm] = useState({ question: '', answer: '' });
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqToDelete, setFaqToDelete] = useState(null);
  const [isSavingFaq, setIsSavingFaq] = useState(false);
  const [privacyModal, setPrivacyModal] = useState(null);
  const [privacyForm, setPrivacyForm] = useState({ title: '', description: '' });
  const [editingPrivacy, setEditingPrivacy] = useState(null);
  const [privacyToDelete, setPrivacyToDelete] = useState(null);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);
  const [aboutForm, setAboutForm] = useState({ version: '', description: '' });
  const [isSavingAbout, setIsSavingAbout] = useState(false);
  const [studyModal, setStudyModal] = useState(null);
  const [studyForm, setStudyForm] = useState({ day: 1, title: '', category: '', readTime: '1 min', content: '', quoteText: '', quoteSource: '' });
  const [editingStudy, setEditingStudy] = useState(null);
  const [studyToDelete, setStudyToDelete] = useState(null);
  const [isSavingStudy, setIsSavingStudy] = useState(false);
  const [quoteModal, setQuoteModal] = useState(null);
  const [quoteForm, setQuoteForm] = useState({ sortOrder: 1, text: '', source: '' });
  const [editingQuote, setEditingQuote] = useState(null);
  const [quoteToDelete, setQuoteToDelete] = useState(null);
  const [isSavingQuote, setIsSavingQuote] = useState(false);
  const [modeModal, setModeModal] = useState(null);
  const [modeForm, setModeForm] = useState({ id: '', label: '', system_prompt: '', temperature: 0.5, max_tokens: 1024, sort_order: 1, is_active: true });
  const [editingMode, setEditingMode] = useState(null);
  const [modeToDelete, setModeToDelete] = useState(null);
  const [isSavingMode, setIsSavingMode] = useState(false);
  const [settings, setSettings] = useState({ guest_limit: 5, guest_window_hours: 24, history_limit: 12 });
  const [ramadhan, setRamadhan] = useState({ start_date: '', total_days: 30, hijri_year: '', daily_notification_time: '07:00' });
  const [savingRamadhan, setSavingRamadhan] = useState(false);
  const [draft, setDraft] = useState(templates.quote), [editingId, setEditingId] = useState(null), [notice, setNotice] = useState('');
  const db = () => getSupabaseBrowser();
  const load = async () => {
    const client = db(); if (!client) return;
    const [{ data: aiModes, error: modesError }, { data: ai, error: settingsError }, { data: items, error: contentError }, { data: ramadhanConfig, error: ramadhanError }] = await Promise.all([
      client.from('ai_modes').select('*').order('sort_order'),
      client.from('app_settings').select('value').eq('key', 'ai').maybeSingle(),
      client.from('content_items').select('*').order('updated_at', { ascending: false }),
      client.from('app_settings').select('value').eq('key', 'ramadhan').maybeSingle(),
    ]);
    const error = modesError || settingsError || contentError || ramadhanError;
    if (error) setNotice(`Gagal memuat data admin: ${error.message}`);
    setModes(aiModes || []); setContent(items || []);
    if (ai?.value) setSettings((previous) => ({ ...previous, ...ai.value }));
    if (ramadhanConfig?.value) setRamadhan((previous) => ({ ...previous, ...ramadhanConfig.value }));
  };
  useEffect(() => { load(); }, []);
  const notify = (error, success) => setNotice(error ? error.message : success);
  const saveLimits = async () => { const { error } = await db().from('app_settings').upsert({ key: 'ai', value: settings }); notify(error, 'Batas Ramatalk tersimpan.'); };
  const saveRamadhan = async (event) => {
    event.preventDefault();
    setSavingRamadhan(true);
    try {
      const { error } = await db().from('app_settings').upsert({ key: 'ramadhan', value: { ...ramadhan, total_days: Number(ramadhan.total_days) } });
      if (error) throw error;
      setNotice('Pengaturan Ramadan tersimpan.');
    } catch (error) { setNotice(`Gagal menyimpan: ${error.message}`); }
    finally { setSavingRamadhan(false); }
  };
  const saveMode = async () => {
    setIsSavingMode(true);
    const payload = { ...modeForm, icon: editingMode?.icon || 'Bot' };
    const query = editingMode ? db().from('ai_modes').update(payload).eq('id', editingMode.id) : db().from('ai_modes').insert(payload);
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice(editingMode ? 'Mode AI diperbarui.' : 'Mode AI ditambahkan.'); setModeModal(null); setEditingMode(null); load(); }
    setIsSavingMode(false);
  };
  const deleteMode = async () => {
    if (!modeToDelete) return;
    const { error } = await db().from('ai_modes').delete().eq('id', modeToDelete.id);
    if (error) setNotice(error.message);
    else { setNotice('Mode AI dihapus.'); setModeToDelete(null); load(); }
  };
  const userRequest = async (method, payload) => {
    const response = await fetch('/api/admin/users', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Operasi pengguna gagal.');
    return data;
  };
  const loadUsers = async () => {
    setIsUsersLoading(true);
    try {
      const response = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat pengguna.');
      setUsers(data.users || []);
    } catch (error) { setNotice(error.message); }
    finally { setIsUsersLoading(false); }
  };
  const setPending = (id, pending) => setPendingUserIds((previous) => {
    const next = new Set(previous);
    if (pending) next.add(id); else next.delete(id);
    return next;
  });
  const setRole = async (id, role) => {
    const previous = users.find((user) => user.id === id);
    setUsers((rows) => rows.map((user) => user.id === id ? { ...user, role } : user));
    setPending(id, true);
    try { const data = await userRequest('PATCH', { id, role }); setUsers((rows) => rows.map((user) => user.id === id ? data.user : user)); setNotice('Role pengguna diperbarui.'); }
    catch (error) { setUsers((rows) => rows.map((user) => user.id === id ? previous : user)); setNotice(error.message); }
    finally { setPending(id, false); }
  };
  const createUser = async () => {
    const temporaryId = 'pending-' + Date.now();
    const temporaryUser = { id: temporaryId, name: userForm.name || 'Pengguna baru', email: userForm.email, role: userForm.role, isPending: true };
    setUsers((rows) => [temporaryUser, ...rows]);
    setIsCreatingUser(true);
    try {
      const data = await userRequest('POST', userForm);
      setUsers((rows) => rows.map((user) => user.id === temporaryId ? data.user : user));
      setNotice('Pengguna ditambahkan.');
      setUserForm({ name: '', email: '', password: '', role: 'user' });
      setUserModal(null);
    } catch (error) {
      setUsers((rows) => rows.filter((user) => user.id !== temporaryId));
      setNotice(error.message);
    } finally { setIsCreatingUser(false); }
  };
  const editUser = async () => {
    const user = editingUser;
    if (!user) return;
    const { name, email, password, role } = userForm;
    const previous = user;
    setUsers((rows) => rows.map((row) => row.id === user.id ? { ...row, name, email, role } : row));
    setPending(user.id, true);
    try {
      const data = await userRequest('PATCH', { id: user.id, name, email, role, ...(password ? { password } : {}) });
      setUsers((rows) => rows.map((row) => row.id === user.id ? data.user : row));
      setNotice('Data pengguna diperbarui.');
      setUserModal(null); setEditingUser(null);
    } catch (error) { setUsers((rows) => rows.map((row) => row.id === user.id ? previous : row)); setNotice(error.message); }
    finally { setPending(user.id, false); }
  };
  const deleteUser = async (user) => {
    if (!user) return;
    const previousRows = users;
    setUsers((rows) => rows.filter((row) => row.id !== user.id));
    setPending(user.id, true);
    try { await userRequest('DELETE', { id: user.id }); setNotice('Pengguna dihapus.'); setUserToDelete(null); }
    catch (error) { setUsers(previousRows); setNotice(error.message); }
    finally { setPending(user.id, false); }
  };
  const addContent = async () => {
    let data; try { data = JSON.parse(draft); } catch { setNotice('JSON belum valid. Periksa tanda kutip dan koma.'); return; }
    const query = editingId
      ? db().from('content_items').update({ data }).eq('id', editingId)
      : db().from('content_items').insert({ type: panel, data, is_published: true });
    const { error } = await query;
    notify(error, editingId ? 'Konten diperbarui.' : 'Konten ditambahkan.'); if (!error) { setDraft(templates[panel]); setEditingId(null); load(); }
  };
  const removeContent = async (id) => { const { error } = await db().from('content_items').delete().eq('id', id); notify(error, 'Konten dihapus.'); if (!error) load(); };
  const saveFaq = async () => {
    setIsSavingFaq(true);
    const payload = { data: faqForm };
    const query = editingFaq
      ? db().from('content_items').update(payload).eq('id', editingFaq.id)
      : db().from('content_items').insert({ type: 'faq', ...payload, sort_order: content.filter((item) => item.type === 'faq').length + 1, is_published: true });
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice(editingFaq ? 'FAQ diperbarui.' : 'FAQ ditambahkan.'); setFaqModal(null); setEditingFaq(null); load(); }
    setIsSavingFaq(false);
  };
  const deleteFaq = async () => {
    if (!faqToDelete) return;
    const { error } = await db().from('content_items').delete().eq('id', faqToDelete.id);
    if (error) setNotice(error.message);
    else { setNotice('FAQ dihapus.'); setFaqToDelete(null); load(); }
  };
  const savePrivacy = async () => {
    setIsSavingPrivacy(true);
    const payload = { data: privacyForm };
    const query = editingPrivacy
      ? db().from('content_items').update(payload).eq('id', editingPrivacy.id)
      : db().from('content_items').insert({ type: 'privacy', ...payload, sort_order: content.filter((item) => item.type === 'privacy').length + 1, is_published: true });
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice(editingPrivacy ? 'Kebijakan diperbarui.' : 'Kebijakan ditambahkan.'); setPrivacyModal(null); setEditingPrivacy(null); load(); }
    setIsSavingPrivacy(false);
  };
  const deletePrivacy = async () => {
    if (!privacyToDelete) return;
    const { error } = await db().from('content_items').delete().eq('id', privacyToDelete.id);
    if (error) setNotice(error.message);
    else { setNotice('Kebijakan dihapus.'); setPrivacyToDelete(null); load(); }
  };
  const saveAbout = async () => {
    setIsSavingAbout(true);
    const current = content.find((item) => item.type === 'about');
    const query = current
      ? db().from('content_items').update({ data: aboutForm }).eq('id', current.id)
      : db().from('content_items').insert({ type: 'about', data: aboutForm, sort_order: 1, is_published: true });
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice('Tentang aplikasi diperbarui.'); load(); }
    setIsSavingAbout(false);
  };
  const toStudyData = (form) => ({ day: Number(form.day), title: form.title, category: form.category, readTime: form.readTime, content: form.content.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean), quran: { text: form.quoteText, source: form.quoteSource } });
  const fromStudyData = (data) => ({ day: data.day || 1, title: data.title || '', category: data.category || '', readTime: data.readTime || '1 min', content: Array.isArray(data.content) ? data.content.join('\n\n') : data.content || '', quoteText: data.quran?.text || '', quoteSource: data.quran?.source || '' });
  const saveStudy = async () => {
    setIsSavingStudy(true);
    const data = toStudyData(studyForm);
    const query = editingStudy ? db().from('content_items').update({ data, sort_order: data.day }).eq('id', editingStudy.id) : db().from('content_items').insert({ type: 'daily_knowledge', data, sort_order: data.day, is_published: true });
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice(editingStudy ? 'Materi diperbarui.' : 'Materi ditambahkan.'); setStudyModal(null); setEditingStudy(null); load(); }
    setIsSavingStudy(false);
  };
  const deleteStudy = async () => {
    if (!studyToDelete) return;
    const { error } = await db().from('content_items').delete().eq('id', studyToDelete.id);
    if (error) setNotice(error.message);
    else { setNotice('Materi dihapus.'); setStudyToDelete(null); load(); }
  };
  const saveQuote = async () => {
    setIsSavingQuote(true);
    const data = { text: quoteForm.text, source: quoteForm.source };
    const query = editingQuote
      ? db().from('content_items').update({ data, sort_order: Number(quoteForm.sortOrder) }).eq('id', editingQuote.id)
      : db().from('content_items').insert({ type: 'quote', data, sort_order: Number(quoteForm.sortOrder), is_published: true });
    const { error } = await query;
    if (error) setNotice(error.message);
    else { setNotice(editingQuote ? 'Kutipan diperbarui.' : 'Kutipan ditambahkan.'); setQuoteModal(null); setEditingQuote(null); load(); }
    setIsSavingQuote(false);
  };
  const deleteQuote = async () => {
    if (!quoteToDelete) return;
    const { error } = await db().from('content_items').delete().eq('id', quoteToDelete.id);
    if (error) setNotice(error.message);
    else { setNotice('Kutipan dihapus.'); setQuoteToDelete(null); load(); }
  };
  const logout = async () => {
    const client = db();
    if (!client) return;
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) { setNotice(error.message); return; }
    // Full navigation memastikan cookie/session lama tidak dipakai kembali oleh proxy.
    window.location.assign('/');
  };
  const open = (id) => {
    setPanel(id); setEditingId(null); if (templates[id]) setDraft(templates[id]); setNotice('');
    if (id === 'users') loadUsers();
    if (id === 'about') {
      const current = content.find((item) => item.type === 'about')?.data || {};
      setAboutForm({ version: current.version || '1.1.0 (PWA Ready)', description: current.description || current.body || '' });
    }
  };
  const selectedContent = content.filter((item) => item.type === panel);
  const faqItems = content.filter((item) => item.type === 'faq').sort((a, b) => a.sort_order - b.sort_order);
  const privacyItems = content.filter((item) => item.type === 'privacy').sort((a, b) => a.sort_order - b.sort_order);
  const studyItems = content.filter((item) => item.type === 'daily_knowledge').sort((a, b) => a.data.day - b.data.day);
  const quoteItems = content.filter((item) => item.type === 'quote').sort((a, b) => a.sort_order - b.sort_order);

  return <main className='min-h-screen bg-slate-50 px-5 py-8 text-slate-800 dark:bg-slate-950 dark:text-slate-100'>
    <div className='mx-auto max-w-5xl'>
      <header className='flex items-start justify-between gap-4'><div><h1 className='text-2xl font-black'>Admin Ruang Taqwa</h1><p className='mt-1 text-sm text-slate-500'>Pilih kartu untuk membuka pengelolaan.</p></div><button onClick={() => setIsLogoutConfirmOpen(true)} className='flex items-center gap-2 rounded-xl border border-rose-200 bg-white px-3 py-2 text-sm font-bold text-rose-600'><LogOut size={16}/>Keluar</button></header>
      {notice && <p className='mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800'>{notice}</p>}
      {!panel ? <div className='mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>{PANELS.map(([id, title, desc, Icon]) => <button key={id} onClick={() => open(id)} className='rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-1 hover:shadow-md dark:bg-slate-900'><span className='mb-4 inline-flex rounded-xl bg-indigo-50 p-3 text-indigo-600'><Icon size={22}/></span><h2 className='font-bold'>{title}</h2><p className='mt-1 text-sm text-slate-500'>{desc}</p></button>)}</div> : <section className='mt-7 rounded-2xl bg-white p-5 shadow-sm dark:bg-slate-900'><button onClick={() => setPanel(null)} className='mb-5 text-sm font-bold text-indigo-600'>← Kembali ke kartu</button>
        {panel === 'journal_prompts' && <AdminJournalPrompts />}
        {panel === 'ramadhan' && <><h2 className='text-lg font-bold'>Pengaturan Ramadan</h2><p className='mt-1 text-sm text-slate-500'>Atur periode sesuai penetapan yang digunakan aplikasi. Jadwal salat harian tetap tersedia sepanjang tahun.</p><form onSubmit={saveRamadhan} className='mt-5 max-w-xl space-y-4'><label className='block text-sm font-medium'>Tanggal mulai<input required type='date' value={ramadhan.start_date} onChange={(e) => setRamadhan({ ...ramadhan, start_date: e.target.value })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'/></label><label className='block text-sm font-medium'>Durasi<select value={ramadhan.total_days} onChange={(e) => setRamadhan({ ...ramadhan, total_days: Number(e.target.value) })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'><option value={29}>29 hari</option><option value={30}>30 hari</option></select></label><label className='block text-sm font-medium'>Tahun Hijriah<input required pattern='[0-9]{4}' value={ramadhan.hijri_year} onChange={(e) => setRamadhan({ ...ramadhan, hijri_year: e.target.value })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'/></label><label className='block text-sm font-medium'>Jam notifikasi doa dan motivasi<input required type='time' value={ramadhan.daily_notification_time} onChange={(e) => setRamadhan({ ...ramadhan, daily_notification_time: e.target.value })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'/><span className='mt-1 block text-xs font-normal text-slate-500'>Mengikuti zona waktu kota masing-masing pengguna.</span></label><button disabled={savingRamadhan} className='rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{savingRamadhan ? 'Menyimpan...' : 'Simpan perubahan'}</button></form></>}
        {panel === 'limits' && <><h2 className='text-lg font-bold'>Batas Ramatalk untuk tamu</h2><div className='mt-4 grid gap-3 sm:grid-cols-3'>{[['guest_limit','Jumlah chat'],['guest_window_hours','Periode (jam)'],['history_limit','Riwayat AI']].map(([key, label]) => <label key={key} className='text-sm'>{label}<input type='number' value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })} className='mt-1 w-full rounded-lg border p-2 dark:bg-slate-800'/></label>)}</div><button onClick={saveLimits} className='mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white'>Simpan</button></>}
        {panel === 'modes' && <><div className='flex items-center justify-between gap-3'><div><h2 className='text-lg font-bold'>Mode & Prompt AI</h2><p className='mt-1 text-sm text-slate-500'>Mode aktif dapat dipakai oleh Ramatalk.</p></div><button onClick={() => { setEditingMode(null); setModeForm({ id: '', label: '', system_prompt: '', temperature: 0.5, max_tokens: 1024, sort_order: (modes.at(-1)?.sort_order || 0) + 1, is_active: true }); setModeModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white'><Plus size={17}/>Tambah</button></div><div className='mt-5 overflow-auto'><table className='w-full min-w-[850px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='w-16 p-3'>No.</th><th className='w-36 p-3'>ID</th><th className='w-44 p-3'>Nama</th><th className='p-3'>Prompt</th><th className='w-20 p-3'>Status</th><th className='w-24 p-3'>Aksi</th></tr></thead><tbody>{modes.length ? modes.map((mode, index) => <tr key={mode.id} className='border-b align-top'><td className='p-3 font-semibold text-slate-500'>{mode.sort_order || index + 1}</td><td className='p-3 font-mono text-xs'>{mode.id}</td><td className='p-3 font-semibold'>{mode.label}</td><td className='max-w-md p-3 leading-relaxed text-slate-600 dark:text-slate-300'>{mode.system_prompt}</td><td className='p-3'><span className={'rounded-full px-2 py-1 text-xs font-bold ' + (mode.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{mode.is_active ? 'Aktif' : 'Nonaktif'}</span></td><td className='p-3'><span className='inline-flex gap-1'><button title='Edit mode' aria-label='Edit mode' onClick={() => { setEditingMode(mode); setModeForm({ id: mode.id, label: mode.label, system_prompt: mode.system_prompt, temperature: mode.temperature, max_tokens: mode.max_tokens, sort_order: mode.sort_order, is_active: mode.is_active }); setModeModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus mode' aria-label='Hapus mode' onClick={() => setModeToDelete(mode)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></span></td></tr>) : <tr><td colSpan='6' className='p-6 text-center text-slate-500'>Belum ada mode AI. Jalankan migration mode bawaan atau tambahkan mode baru.</td></tr>}</tbody></table></div></>}
        {panel === 'faq' && <><div className='flex items-center justify-between gap-3'><div><h2 className='text-lg font-bold'>Bantuan & FAQ</h2><p className='mt-1 text-sm text-slate-500'>Data ini ditampilkan langsung pada menu Bantuan pengguna.</p></div><button onClick={() => { setEditingFaq(null); setFaqForm({ question: '', answer: '' }); setFaqModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white'><Plus size={17}/>Tambah</button></div><div className='mt-5 overflow-auto'><table className='w-full min-w-[700px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='w-14 p-3'>No.</th><th className='w-[32%] p-3'>Pertanyaan</th><th className='p-3'>Jawaban</th><th className='w-24 p-3'>Aksi</th></tr></thead><tbody>{faqItems.length ? faqItems.map((item, index) => <tr key={item.id} className='border-b align-top'><td className='p-3 font-semibold text-slate-500'>{index + 1}</td><td className='p-3 font-semibold'>{item.data?.question}</td><td className='p-3 leading-relaxed text-slate-600 dark:text-slate-300'>{item.data?.answer}</td><td className='p-3'><span className='inline-flex gap-1'><button title='Edit FAQ' aria-label='Edit FAQ' onClick={() => { setEditingFaq(item); setFaqForm({ question: item.data?.question || '', answer: item.data?.answer || '' }); setFaqModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus FAQ' aria-label='Hapus FAQ' onClick={() => setFaqToDelete(item)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></span></td></tr>) : <tr><td colSpan='4' className='p-6 text-center text-slate-500'>Belum ada FAQ. Klik Tambah untuk membuat data pertama.</td></tr>}</tbody></table></div></>}
        {panel === 'privacy' && <><div className='flex items-center justify-between gap-3'><div><h2 className='text-lg font-bold'>Kebijakan Privasi</h2><p className='mt-1 text-sm text-slate-500'>Data ini ditampilkan langsung pada menu Kebijakan Privasi pengguna.</p></div><button onClick={() => { setEditingPrivacy(null); setPrivacyForm({ title: '', description: '' }); setPrivacyModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white'><Plus size={17}/>Tambah</button></div><div className='mt-5 overflow-auto'><table className='w-full min-w-[700px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='w-14 p-3'>No.</th><th className='w-[32%] p-3'>Judul</th><th className='p-3'>Deskripsi</th><th className='w-24 p-3'>Aksi</th></tr></thead><tbody>{privacyItems.length ? privacyItems.map((item, index) => <tr key={item.id} className='border-b align-top'><td className='p-3 font-semibold text-slate-500'>{index + 1}</td><td className='p-3 font-semibold'>{item.data?.title}</td><td className='p-3 leading-relaxed text-slate-600 dark:text-slate-300'>{item.data?.description}</td><td className='p-3'><span className='inline-flex gap-1'><button title='Edit kebijakan' aria-label='Edit kebijakan' onClick={() => { setEditingPrivacy(item); setPrivacyForm({ title: item.data?.title || '', description: item.data?.description || '' }); setPrivacyModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus kebijakan' aria-label='Hapus kebijakan' onClick={() => setPrivacyToDelete(item)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></span></td></tr>) : <tr><td colSpan='4' className='p-6 text-center text-slate-500'>Belum ada kebijakan. Klik Tambah untuk membuat data pertama.</td></tr>}</tbody></table></div></>}
        {panel === 'about' && <><h2 className='text-lg font-bold'>Tentang Aplikasi</h2><p className='mt-1 text-sm text-slate-500'>Satu konfigurasi yang langsung digunakan pada modal Tentang pengguna.</p><div className='mt-5 max-w-3xl space-y-4'><label className='block text-sm font-medium'>Version<input value={aboutForm.version} onChange={(e) => setAboutForm({ ...aboutForm, version: e.target.value })} placeholder='Contoh: 1.1.0 (PWA Ready)' className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label><label className='block text-sm font-medium'>Deskripsi<textarea value={aboutForm.description} onChange={(e) => setAboutForm({ ...aboutForm, description: e.target.value })} placeholder='Tulis deskripsi aplikasi' className='mt-1 min-h-56 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label><button onClick={saveAbout} disabled={isSavingAbout} className='rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{isSavingAbout ? 'Menyimpan...' : 'Simpan perubahan'}</button></div></>}
        {panel === 'daily_knowledge' && <><div className='flex items-center justify-between gap-3'><div><h2 className='text-lg font-bold'>Daily Knowledge</h2><p className='mt-1 text-sm text-slate-500'>Materi harian yang tampil pada halaman Study.</p></div><button onClick={() => { setEditingStudy(null); setStudyForm({ day: 1, title: '', category: '', readTime: '1 min', content: '', quoteText: '', quoteSource: '' }); setStudyModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white'><Plus size={17}/>Tambah</button></div><div className='mt-5 overflow-auto'><table className='w-full min-w-[800px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='w-16 p-3'>Hari</th><th className='p-3'>Judul</th><th className='w-48 p-3'>Kategori</th><th className='w-28 p-3'>Baca</th><th className='w-24 p-3'>Aksi</th></tr></thead><tbody>{studyItems.length ? studyItems.map((item) => <tr key={item.id} className='border-b'><td className='p-3 font-semibold'>{item.data.day}</td><td className='p-3 font-semibold'>{item.data.title}</td><td className='p-3 text-slate-600'>{item.data.category}</td><td className='p-3 text-slate-600'>{item.data.readTime}</td><td className='p-3'><span className='inline-flex gap-1'><button title='Edit materi' aria-label='Edit materi' onClick={() => { setEditingStudy(item); setStudyForm(fromStudyData(item.data)); setStudyModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus materi' aria-label='Hapus materi' onClick={() => setStudyToDelete(item)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></span></td></tr>) : <tr><td colSpan='5' className='p-6 text-center text-slate-500'>Belum ada materi. Jalankan seeder materi bawaan atau tambahkan materi baru.</td></tr>}</tbody></table></div></>}
        {panel === 'quote' && <><div className='flex items-center justify-between gap-3'><div><h2 className='text-lg font-bold'>Quotes of the Day</h2><p className='mt-1 text-sm text-slate-500'>Kutipan yang tampil pada Beranda pengguna.</p></div><button onClick={() => { setEditingQuote(null); setQuoteForm({ sortOrder: quoteItems.length + 1, text: '', source: '' }); setQuoteModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white'><Plus size={17}/>Tambah</button></div><div className='mt-5 overflow-auto'><table className='w-full min-w-[800px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='w-16 p-3'>No.</th><th className='p-3'>Kutipan</th><th className='w-52 p-3'>Sumber</th><th className='w-24 p-3'>Aksi</th></tr></thead><tbody>{quoteItems.length ? quoteItems.map((item, index) => <tr key={item.id} className='border-b align-top'><td className='p-3 font-semibold text-slate-500'>{item.sort_order || index + 1}</td><td className='p-3 leading-relaxed'>{item.data?.text}</td><td className='p-3 text-slate-600 dark:text-slate-300'>{item.data?.source}</td><td className='p-3'><span className='inline-flex gap-1'><button title='Edit kutipan' aria-label='Edit kutipan' onClick={() => { setEditingQuote(item); setQuoteForm({ sortOrder: item.sort_order || index + 1, text: item.data?.text || '', source: item.data?.source || '' }); setQuoteModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus kutipan' aria-label='Hapus kutipan' onClick={() => setQuoteToDelete(item)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></span></td></tr>) : <tr><td colSpan='4' className='p-6 text-center text-slate-500'>Belum ada kutipan. Jalankan migration kutipan bawaan atau tambahkan kutipan baru.</td></tr>}</tbody></table></div></>}
        {templates[panel] && panel !== 'quote' && panel !== 'faq' && panel !== 'privacy' && panel !== 'about' && panel !== 'daily_knowledge' && <><h2 className='text-lg font-bold'>{PANELS.find(([id]) => id === panel)?.[1]}</h2><p className='mt-1 text-sm text-slate-500'>Tambahkan data dalam format JSON. Contoh sudah tersedia.</p><textarea value={draft} onChange={(e) => setDraft(e.target.value)} className='mt-4 min-h-40 w-full rounded-xl border p-3 font-mono text-xs dark:bg-slate-800'/><button onClick={addContent} className='mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white'>{editingId ? 'Simpan perubahan' : 'Tambah konten'}</button>{editingId && <button onClick={() => { setEditingId(null); setDraft(templates[panel]); }} className='ml-3 text-sm font-bold text-slate-500'>Batal</button>}<div className='mt-6 space-y-2'>{selectedContent.map((item) => <div key={item.id} className='flex gap-3 rounded-xl border p-3 text-xs'><pre className='flex-1 overflow-auto whitespace-pre-wrap'>{JSON.stringify(item.data, null, 2)}</pre><div className='flex flex-col gap-2'><button onClick={() => { setEditingId(item.id); setDraft(JSON.stringify(item.data, null, 2)); }} className='text-indigo-600'>Edit</button><button onClick={() => removeContent(item.id)} className='text-rose-600'>Hapus</button></div></div>)}</div></>}
        {panel === 'users' && <>
          <div className='flex items-center justify-between gap-3'>
            <h2 className='text-lg font-bold'>Pengguna</h2>
            <div className='flex items-center gap-2'>
              <button onClick={loadUsers} disabled={isUsersLoading} className='inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-sm font-bold text-indigo-600 transition hover:bg-indigo-50 disabled:opacity-50 dark:bg-slate-900'>
                <RefreshCw size={16} className={isUsersLoading ? 'animate-spin' : ''}/>{isUsersLoading ? 'Memuat...' : 'Muat ulang'}
              </button>
              <button onClick={() => { setUserForm({ name: '', email: '', password: '', role: 'user' }); setEditingUser(null); setUserModal('create'); }} className='inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700'><Plus size={17}/>Tambah</button>
            </div>
          </div>
          <div className='mt-4 overflow-auto'><table className='w-full text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='p-2'>Nama</th><th className='p-2'>Email</th><th className='p-2'>Role</th><th className='p-2'>Aksi</th></tr></thead><tbody>
            {isUsersLoading ? <tr><td colSpan='4' className='p-5 text-center text-slate-500'>Memuat pengguna...</td></tr> : users.length ? users.map((item) => { const pending = item.isPending || pendingUserIds.has(item.id); return <tr key={item.id} className={'border-b ' + (pending ? 'opacity-60' : '')}><td className='p-2'>{item.name || '-'}</td><td className='p-2'>{item.email}</td><td className='p-2'><select value={item.role} disabled={pending} onChange={(e) => setRole(item.id, e.target.value)} className='rounded border p-1 dark:bg-slate-800 disabled:cursor-wait'><option value='user'>User</option><option value='superadmin'>Superadmin</option></select></td><td className='p-2 whitespace-nowrap'>{pending ? <span className='text-slate-500'>Menyimpan...</span> : <span className='inline-flex gap-1'><button title='Edit pengguna' aria-label='Edit pengguna' onClick={() => { setEditingUser(item); setUserForm({ name: item.name || '', email: item.email || '', password: '', role: item.role }); setUserModal('edit'); }} className='rounded-lg p-2 text-indigo-600 transition hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus pengguna' aria-label='Hapus pengguna' onClick={() => setUserToDelete(item)} className='rounded-lg p-2 text-rose-600 transition hover:bg-rose-50'><Trash2 size={17}/></button></span>}</td></tr> }) : <tr><td colSpan='4' className='p-5 text-center text-slate-500'>Belum ada pengguna yang dapat ditampilkan.</td></tr>}
          </tbody></table></div>
        </>}
      </section>}
    </div>
    <AdminUserModal
      mode={userModal}
      value={userForm}
      onChange={setUserForm}
      onClose={() => { setUserModal(null); setEditingUser(null); }}
      onSubmit={userModal === 'edit' ? editUser : createUser}
      busy={isCreatingUser || Boolean(editingUser && pendingUserIds.has(editingUser.id))}
    />
    <ConfirmDialog
      isOpen={Boolean(userToDelete)}
      onClose={() => setUserToDelete(null)}
      onConfirm={() => deleteUser(userToDelete)}
      title='Hapus pengguna?'
      message={userToDelete ? 'Akun ' + userToDelete.email + ' beserta data terkait akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
      isLoading={Boolean(userToDelete && pendingUserIds.has(userToDelete.id))}
      loadingText='Menghapus...'
    />
    <AdminFaqModal
      open={faqModal}
      value={faqForm}
      onChange={setFaqForm}
      onClose={() => { setFaqModal(null); setEditingFaq(null); }}
      onSubmit={saveFaq}
      busy={isSavingFaq}
    />
    <ConfirmDialog
      isOpen={Boolean(faqToDelete)}
      onClose={() => setFaqToDelete(null)}
      onConfirm={deleteFaq}
      title='Hapus FAQ?'
      message={faqToDelete ? 'FAQ "' + faqToDelete.data?.question + '" akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
    />
    <AdminPrivacyModal
      open={privacyModal}
      value={privacyForm}
      onChange={setPrivacyForm}
      onClose={() => { setPrivacyModal(null); setEditingPrivacy(null); }}
      onSubmit={savePrivacy}
      busy={isSavingPrivacy}
    />
    <AdminStudyModal
      open={studyModal}
      value={studyForm}
      onChange={setStudyForm}
      onClose={() => { setStudyModal(null); setEditingStudy(null); }}
      onSubmit={saveStudy}
      busy={isSavingStudy}
    />
    <AdminQuoteModal
      open={quoteModal}
      value={quoteForm}
      onChange={setQuoteForm}
      onClose={() => { setQuoteModal(null); setEditingQuote(null); }}
      onSubmit={saveQuote}
      busy={isSavingQuote}
    />
    <AdminAiModeModal
      open={modeModal}
      value={modeForm}
      onChange={setModeForm}
      onClose={() => { setModeModal(null); setEditingMode(null); }}
      onSubmit={saveMode}
      busy={isSavingMode}
    />
    <ConfirmDialog
      isOpen={Boolean(studyToDelete)}
      onClose={() => setStudyToDelete(null)}
      onConfirm={deleteStudy}
      title='Hapus materi?'
      message={studyToDelete ? 'Materi hari ke-' + studyToDelete.data?.day + ' akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
    />
    <ConfirmDialog
      isOpen={Boolean(quoteToDelete)}
      onClose={() => setQuoteToDelete(null)}
      onConfirm={deleteQuote}
      title='Hapus kutipan?'
      message={quoteToDelete ? 'Kutipan ini akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
    />
    <ConfirmDialog
      isOpen={Boolean(modeToDelete)}
      onClose={() => setModeToDelete(null)}
      onConfirm={deleteMode}
      title='Hapus mode AI?'
      message={modeToDelete ? 'Mode "' + modeToDelete.label + '" akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
    />
    <ConfirmDialog
      isOpen={Boolean(privacyToDelete)}
      onClose={() => setPrivacyToDelete(null)}
      onConfirm={deletePrivacy}
      title='Hapus kebijakan?'
      message={privacyToDelete ? 'Kebijakan "' + privacyToDelete.data?.title + '" akan dihapus permanen.' : ''}
      confirmText='Ya, hapus'
    />
    <DrawerConfirmLogout
      open={isLogoutConfirmOpen}
      onClose={() => setIsLogoutConfirmOpen(false)}
      onConfirm={logout}
    />
  </main>;
}
