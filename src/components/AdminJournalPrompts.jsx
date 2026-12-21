'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { journalPrompts } from '@/data/journalPrompts';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import ConfirmDialog from '@/components/UI/ConfirmDialog';

const categories = Object.entries(journalPrompts).map(([id, item]) => ({ id, title: item.title }));

export default function AdminJournalPrompts() {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [modal, setModal] = useState(null);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [form, setForm] = useState({ category: 'daily', text: '', sortOrder: 1, published: true });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const db = getSupabaseBrowser();
      if (!db) throw new Error('Supabase belum dikonfigurasi.');
      const { data, error: queryError } = await db.from('content_items').select('*').eq('type', 'journal_prompt').order('sort_order', { ascending: true }).order('created_at', { ascending: true });
      if (queryError) throw queryError;
      setItems(data || []);
    } catch (err) { setError(`Gagal memuat ide tulisan: ${err.message}`); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const startCreate = () => {
    const category = filter === 'all' ? 'daily' : filter;
    const last = Math.max(0, ...items.filter((item) => item.category === category).map((item) => item.sort_order || 0));
    setEditing(null);
    setForm({ category, text: '', sortOrder: last + 1, published: true });
    setError('');
    setModal('create');
  };

  const save = async (event) => {
    event.preventDefault();
    const text = form.text.trim();
    if (!text || !categories.some(({ id }) => id === form.category) || !Number.isInteger(Number(form.sortOrder)) || Number(form.sortOrder) < 1) {
      setError('Isi kategori, ide tulisan, dan nomor urut yang valid.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const db = getSupabaseBrowser();
      if (!db) throw new Error('Supabase belum dikonfigurasi.');
      const values = { category: form.category, data: { text }, sort_order: Number(form.sortOrder), is_published: form.published };
      const query = editing
        ? db.from('content_items').update(values).eq('id', editing.id).eq('type', 'journal_prompt')
        : db.from('content_items').insert({ type: 'journal_prompt', ...values });
      const { data, error: queryError } = await query.select('*').single();
      if (queryError) throw queryError;
      setItems((previous) => editing ? previous.map((item) => item.id === data.id ? data : item) : [...previous, data]);
      setNotice(editing ? 'Ide tulisan diperbarui.' : 'Ide tulisan ditambahkan.');
      setModal(null);
      setEditing(null);
    } catch (err) { setError(`Gagal menyimpan ide tulisan: ${err.message}`); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    setError('');
    try {
      const db = getSupabaseBrowser();
      if (!db) throw new Error('Supabase belum dikonfigurasi.');
      const { data, error: queryError } = await db.from('content_items').delete().eq('id', toDelete.id).eq('type', 'journal_prompt').select('id').single();
      if (queryError) throw queryError;
      setItems((previous) => previous.filter((item) => item.id !== data.id));
      setToDelete(null);
      setNotice('Ide tulisan dihapus.');
    } catch (err) { setError(`Gagal menghapus ide tulisan: ${err.message}`); setToDelete(null); }
    finally { setBusy(false); }
  };

  const displayed = items.filter((item) => item.category !== 'pre_ramadhan' && (filter === 'all' || item.category === filter)).sort((a, b) => {
    const categoryOrder = categories.findIndex((category) => category.id === a.category) - categories.findIndex((category) => category.id === b.category);
    return categoryOrder || (a.sort_order || 0) - (b.sort_order || 0);
  });

  return <>
    <div className='flex flex-wrap items-start justify-between gap-3'>
      <div><h2 className='text-lg font-bold'>Ide Tulisan Jurnal</h2><p className='mt-1 text-sm text-slate-500'>Kelola ide untuk setiap kategori catatan. Ide aktif akan tampil pada jurnal.</p></div>
      <div className='flex gap-2'><button type='button' onClick={load} disabled={loading || busy} className='inline-flex items-center gap-2 rounded-xl border border-indigo-200 px-3 py-2.5 text-sm font-bold text-indigo-600 disabled:opacity-50'><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/>Muat ulang</button><button type='button' onClick={startCreate} disabled={loading || busy} className='inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50'><Plus size={17}/>Tambah</button></div>
    </div>
    {notice && <p role='status' className='mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700'>{notice}</p>}
    {error && !modal && <p role='alert' className='mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700'>{error}</p>}
    <label className='mt-5 block max-w-xs text-sm font-medium'>Kategori<select value={filter} onChange={(event) => setFilter(event.target.value)} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'><option value='all'>Semua kategori</option>{categories.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</select></label>
    <div className='mt-4 overflow-x-auto'><table className='w-full min-w-[700px] text-left text-sm'><thead><tr className='border-b text-slate-500'><th className='p-3'>Urutan</th><th className='p-3'>Kategori</th><th className='p-3'>Ide tulisan</th><th className='p-3'>Status</th><th className='p-3'>Aksi</th></tr></thead><tbody>
      {loading ? <tr><td colSpan='5' className='p-6 text-center text-slate-500'>Memuat ide tulisan...</td></tr> : displayed.length ? displayed.map((item) => <tr key={item.id} className='border-b align-top'><td className='p-3'>{item.sort_order}</td><td className='p-3 font-semibold'>{journalPrompts[item.category]?.title || item.category}</td><td className='p-3 leading-relaxed'>{item.data?.text}</td><td className='p-3'><span className={'rounded-full px-2 py-1 text-xs font-bold ' + (item.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>{item.is_published ? 'Aktif' : 'Nonaktif'}</span></td><td className='whitespace-nowrap p-3'><button title='Edit ide tulisan' aria-label='Edit ide tulisan' onClick={() => { setEditing(item); setForm({ category: item.category, text: item.data?.text || '', sortOrder: item.sort_order || 1, published: item.is_published }); setError(''); setModal('edit'); }} className='rounded-lg p-2 text-indigo-600 hover:bg-indigo-50'><Pencil size={17}/></button><button title='Hapus ide tulisan' aria-label='Hapus ide tulisan' onClick={() => setToDelete(item)} className='rounded-lg p-2 text-rose-600 hover:bg-rose-50'><Trash2 size={17}/></button></td></tr>) : <tr><td colSpan='5' className='p-6 text-center text-slate-500'>Belum ada ide tulisan untuk kategori ini.</td></tr>}
    </tbody></table></div>
    {modal && <div className='fixed inset-0 z-[100] flex items-center justify-center p-4'>
      <button aria-label='Tutup modal' disabled={busy} onClick={() => setModal(null)} className='absolute inset-0 bg-slate-950/60 backdrop-blur-sm'/>
      <form onSubmit={save} className='relative w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900'>
        <div className='flex items-start justify-between'><div><h3 className='text-lg font-bold'>{editing ? 'Edit Ide Tulisan' : 'Tambah Ide Tulisan'}</h3><p className='mt-1 text-sm text-slate-500'>Pilih kategori catatan untuk ide ini.</p></div><button type='button' aria-label='Tutup' disabled={busy} onClick={() => setModal(null)} className='rounded-lg p-2 text-slate-500'><X size={18}/></button></div>
        {error && <p role='alert' className='mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700'>{error}</p>}
        <label className='mt-4 block text-sm font-medium'>Kategori<select required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'>{categories.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</select></label>
        <label className='mt-4 block text-sm font-medium'>Ide tulisan<textarea required value={form.text} onChange={(event) => setForm({ ...form, text: event.target.value })} className='mt-1 min-h-28 w-full rounded-xl border p-3 dark:bg-slate-800'/></label>
        <div className='mt-4 grid grid-cols-2 gap-3'><label className='block text-sm font-medium'>Urutan<input required type='number' min='1' step='1' value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'/></label><label className='block text-sm font-medium'>Status<select value={form.published ? 'active' : 'inactive'} onChange={(event) => setForm({ ...form, published: event.target.value === 'active' })} className='mt-1 w-full rounded-xl border p-3 dark:bg-slate-800'><option value='active'>Aktif</option><option value='inactive'>Nonaktif</option></select></label></div>
        <div className='mt-6 flex justify-end gap-3'><button type='button' disabled={busy} onClick={() => setModal(null)} className='rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600'>Batal</button><button disabled={busy} className='rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{busy ? 'Menyimpan...' : editing ? 'Simpan perubahan' : 'Tambah'}</button></div>
      </form>
    </div>}
    <ConfirmDialog isOpen={Boolean(toDelete)} onClose={() => setToDelete(null)} onConfirm={remove} title='Hapus ide tulisan?' message='Ide ini akan dihapus dan tidak lagi ditampilkan pada jurnal.' confirmText='Ya, hapus' isLoading={busy} loadingText='Menghapus...'/>
  </>;
}
