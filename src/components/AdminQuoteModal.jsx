'use client';

import { Quote, X } from 'lucide-react';

export default function AdminQuoteModal({ open, value, onChange, onClose, onSubmit, busy }) {
  if (!open) return null;
  const update = (key, next) => onChange({ ...value, [key]: next });

  return <div className='fixed inset-0 z-[100] flex items-center justify-center p-4'>
    <button aria-label='Tutup modal' disabled={busy} onClick={onClose} className='absolute inset-0 bg-slate-950/60 backdrop-blur-sm'/>
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className='relative w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900'>
      <div className='mb-5 flex items-start justify-between gap-4'>
        <div className='flex items-center gap-3'><span className='rounded-xl bg-indigo-50 p-3 text-indigo-600'><Quote size={21}/></span><div><h2 className='font-bold'>{open === 'edit' ? 'Edit Quote of the Day' : 'Tambah Quote of the Day'}</h2><p className='text-sm text-slate-500'>Kutipan ini dapat tampil pada Beranda pengguna.</p></div></div>
        <button type='button' disabled={busy} onClick={onClose} className='rounded-lg p-2 text-slate-500 hover:bg-slate-100'><X size={18}/></button>
      </div>
      <label className='block text-sm font-medium'>Urutan<input required min='1' type='number' value={value.sortOrder} onChange={(event) => update('sortOrder', Number(event.target.value))} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <label className='mt-4 block text-sm font-medium'>Kutipan<textarea required value={value.text} onChange={(event) => update('text', event.target.value)} className='mt-1 min-h-36 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <label className='mt-4 block text-sm font-medium'>Sumber<input required value={value.source} onChange={(event) => update('source', event.target.value)} placeholder='Contoh: QS. Al-Baqarah: 183' className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <div className='mt-6 flex justify-end gap-3'><button type='button' disabled={busy} onClick={onClose} className='rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600'>Batal</button><button disabled={busy} className='rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{busy ? 'Menyimpan...' : open === 'edit' ? 'Simpan perubahan' : 'Tambah kutipan'}</button></div>
    </form>
  </div>;
}
