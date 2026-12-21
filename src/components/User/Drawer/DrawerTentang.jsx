'use client';

import { Info, Moon } from 'lucide-react';
import DrawerPanel from '@/components/_shared/DrawerPanel';

/**
 * DrawerTentang — informasi versi dan deskripsi aplikasi MyRamadhan.
 */
const DrawerTentang = ({ open, onClose, items = [] }) => {
  const content = items[0];
  return (
  <DrawerPanel
    open={open}
    onClose={onClose}
    title='Tentang Aplikasi'
    icon={Info}
    titleColor='text-purple-500 dark:text-purple-400'
  >
    <div className='text-center mb-6'>
      <div className='w-20 h-20 bg-gradient-to-tr from-[#1e3a8a] to-indigo-500 text-white rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-xl'>
        <Moon size={36} strokeWidth={1.5} />
      </div>
      <h3 className='font-bold text-2xl text-slate-800 dark:text-slate-100 tracking-tight'>
        Ruang Taqwa
      </h3>
      <p className='text-xs text-slate-400 dark:text-slate-500 font-bold tracking-widest uppercase mt-1'>
        Version {content?.version || '1.1.0 (PWA Ready)'}
      </p>
    </div>

    {content?.description || content?.body ? <p className='text-[13px] leading-relaxed whitespace-pre-wrap'>{content.description || content.body}</p> : <><p className='mb-3 text-[13px] leading-relaxed'>
      <strong>Ruang Taqwa</strong> adalah inisiatif independen yang dibangun
      untuk menjadi "Asisten Ibadah Personal" Anda. Aplikasi ini dirancang
      seringan mungkin, bebas dari iklan yang mengganggu, dan kini sepenuhnya
      berjalan secara <em>100% Local-First</em>—memastikan data ibadah Anda aman
      tersimpan di perangkat sendiri tanpa campur tangan server.
    </p>
    <p className='text-[13px] leading-relaxed'>
      Semoga aplikasi yang menjaga privasi ini dapat terus menjadi teman setia
      yang dapat diandalkan dalam meraih pahala maksimal, baik selama bulan suci
      Ramadhan maupun di hari-hari lainnya.
    </p>
    <p className='text-[13px] leading-relaxed font-medium italic text-slate-500 dark:text-slate-400'>
      Berawal dari developer yang iseng ngoding buat nemenin puasa sendiri, eh
      malah keterusan bikin sistem sampai selengkap ini. Semoga 'keisengan' ini
      bisa membawa berkah dan menjadi amal jariyah buat kita semua. Selamat
      beribadah!
    </p></>}
  </DrawerPanel>
  );
};

export default DrawerTentang;
