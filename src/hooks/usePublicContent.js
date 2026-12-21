'use client';

import { useEffect, useState } from 'react';
import { getSupabaseBrowser } from '@/lib/supabase/client';

export default function usePublicContent(type) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const db = getSupabaseBrowser();
    if (!db) return;
    db.from('content_items').select('*').eq('type', type).eq('is_published', true).order('sort_order').then(({ data }) => setItems(data || []));
  }, [type]);
  return items;
}
