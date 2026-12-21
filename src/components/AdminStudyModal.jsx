'use client';

import { BookOpen, X } from 'lucide-react';

export default function AdminStudyModal({ open, value, onChange, onClose, onSubmit, busy }) {
  if (!open) return null;
  const update = (key, next) => onChange({ ...value, [key]: next });
  return <div className='fixed inset-0 z-[100] flex items-center justify-center p-4'>
    <button aria-label='Tutup modal' disabled={busy} onClick={onClose} className='absolute inset-0 bg-slate-950/60 backdrop-blur-sm'/>
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className='relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900'>
      <div className='mb-5 flex items-start justify-between gap-4'><div className='flex items-center gap-3'><span className='rounded-xl bg-amber-50 p-3 text-amber-600'><BookOpen size={21}/></span><div><h2 className='font-bold'>{open === 'edit' ? 'Edit Daily Knowledge' : 'Tambah Daily Knowledge'}</h2><p className='text-sm text-slate-500'>Format mengikuti materi harian Ramadhan.</p></div></div><button type='button' disabled={busy} onClick={onClose} className='rounded-lg p-2 text-slate-500 hover:bg-slate-100'><X size={18}/></button></div>
      <div className='grid gap-3 sm:grid-cols-3'><label className='text-sm font-medium'>Hari<input required min='1' max='30' type='number' value={value.day} onChange={(e) => update('day', Number(e.target.value))} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label><label className='text-sm font-medium sm:col-span-2'>Judul<input required value={value.title} onChange={(e) => update('title', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label><label className='text-sm font-medium sm:col-span-2'>Kategori<input required value={value.category} onChange={(e) => update('category', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label><label className='text-sm font-medium'>Waktu baca<input required value={value.readTime} onChange={(e) => update('readTime', e.target.value)} placeholder='1 min' className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label></div>
      <label className='mt-4 block text-sm font-medium'>Isi materi <span className='font-normal text-slate-500'>(pisahkan paragraf dengan satu baris kosong)</span><textarea required value={value.content} onChange={(e) => update('content', e.target.value)} className='mt-1 min-h-56 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <label className='mt-4 block text-sm font-medium'>Kutipan / Dalil<textarea required value={value.quoteText} onChange={(e) => update('quoteText', e.target.value)} className='mt-1 min-h-24 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <label className='mt-4 block text-sm font-medium'>Sumber kutipan<input required value={value.quoteSource} onChange={(e) => update('quoteSource', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <div className='mt-6 flex justify-end gap-3'><button type='button' disabled={busy} onClick={onClose} className='rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600'>Batal</button><button disabled={busy} className='rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{busy ? 'Menyimpan...' : open === 'edit' ? 'Simpan perubahan' : 'Tambah materi'}</button></div>
    </form>
  </div>;
}
