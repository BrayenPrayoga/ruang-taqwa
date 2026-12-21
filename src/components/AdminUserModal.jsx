'use client';

import { X, UserPlus, UserRoundPen } from 'lucide-react';

export default function AdminUserModal({ mode, value, onChange, onClose, onSubmit, busy }) {
  if (!mode) return null;
  const isEdit = mode === 'edit';
  const update = (key, next) => onChange({ ...value, [key]: next });

  return <div className='fixed inset-0 z-[100] flex items-center justify-center p-4'>
    <button aria-label='Tutup modal' onClick={busy ? undefined : onClose} className='absolute inset-0 bg-slate-950/60 backdrop-blur-sm' />
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className='relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900'>
      <div className='mb-5 flex items-start justify-between gap-4'>
        <div className='flex items-center gap-3'><span className='rounded-xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950/50'><>{isEdit ? <UserRoundPen size={21}/> : <UserPlus size={21}/>}</></span><div><h2 className='font-bold'>{isEdit ? 'Edit pengguna' : 'Tambah pengguna'}</h2><p className='text-sm text-slate-500'>{isEdit ? 'Password kosong berarti tidak diubah.' : 'Akun akan langsung aktif.'}</p></div></div>
        <button type='button' disabled={busy} onClick={onClose} className='rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'><X size={18}/></button>
      </div>
      <div className='grid gap-3'>
        <label className='text-sm font-medium'>Nama<input required value={value.name} onChange={(e) => update('name', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
        <label className='text-sm font-medium'>Email<input required type='email' value={value.email} onChange={(e) => update('email', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
        <label className='text-sm font-medium'>{isEdit ? 'Password baru (opsional)' : 'Password'}<input required={!isEdit} minLength={6} type='password' value={value.password} onChange={(e) => update('password', e.target.value)} placeholder='Minimal 6 karakter' className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'/></label>
        <label className='text-sm font-medium'>Role<select value={value.role} onChange={(e) => update('role', e.target.value)} className='mt-1 w-full rounded-xl border p-3 font-normal dark:bg-slate-800'><option value='user'>User</option><option value='superadmin'>Superadmin</option></select></label>
      </div>
      <div className='mt-6 flex justify-end gap-3'><button type='button' disabled={busy} onClick={onClose} className='rounded-xl px-4 py-2.5 text-sm font-bold text-slate-600'>Batal</button><button disabled={busy} className='rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60'>{busy ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Buat pengguna'}</button></div>
    </form>
  </div>;
}
