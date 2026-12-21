'use client';

import { Shield, X } from 'lucide-react';

export default function AdminPrivacyModal({ open, value, onChange, onClose, onSubmit, busy }) {
  if (!open) return null;
  return <div className='fixed inset-0 z-[100] flex items-center justify-center p-4'>
    <button aria-label='Tutup modal' disabled={busy} onClick={onClose} className='absolute inset-0 bg-slate-950/60 backdrop-blur-sm' />
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className='relative w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900'>
      <div className='mb-5 flex items-start justify-between gap-4'><div className='flex items-center gap-3'><span className='rounded-xl bg-emerald-50 p-3 text-emerald-600 dark:bg-emerald-950/50'><Shield size={21}/></span><div><h2 className='font-bold'>{open === 'edit' ? 'Edit kebijakan' : 'Tambah kebijakan'}</h2><p className='text-sm text-slate-500'>Urutan tampil mengikuti nomor pada tabel.</p></div></div><button type='button' disabled={busy} onClick={onClose} className='rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'><X size={18}/></button></div>
      <label className='block text-sm font-medium'>Judul<input required value={value.title} onChange={(e) => onChange({ ...value, title: e.target.value })} placeholder='Contoh: Keamanan data akun' className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <label className='mt-4 block text-sm font-medium'>Deskripsi<textarea required value={value.description} onChange={(e) => onChange({ ...value, description: e.target.value })} placeholder='Tulis penjelasan kebijakan' className='mt-1 min-h-36 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
      <div className='mt-6 flex justify-end gap-3'><button type='button' disabled={busy} onClick={onClose} className='rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600'>Batal</button><button disabled={busy} className='rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{busy ? 'Menyimpan...' : open === 'edit' ? 'Simpan perubahan' : 'Tambah kebijakan'}</button></div>
    </form>
  </div>;
}
