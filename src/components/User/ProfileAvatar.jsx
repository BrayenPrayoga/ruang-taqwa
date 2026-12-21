'use client';

import { useState } from 'react';
import { User } from 'lucide-react';

export default function ProfileAvatar({ src, fallbackSrc, size = 32, iconClassName = '' }) {
  const identity = JSON.stringify([src, fallbackSrc]);
  const [failure, setFailure] = useState({ identity: '', urls: [] });
  const failedUrls = failure.identity === identity ? failure.urls : [];
  const current = [src, fallbackSrc].find((url) => typeof url === 'string' && url && !failedUrls.includes(url));

  if (!current) return <User size={size} className={iconClassName} aria-label='Foto profil tidak tersedia' />;

  // URL avatar Google dan foto unggahan pengguna tidak membutuhkan image optimizer.
  return <img src={current} alt='Foto profil' referrerPolicy='no-referrer' className='absolute inset-0 h-full w-full object-cover' onError={() => setFailure({ identity, urls: [...failedUrls, current] })} />;
}
