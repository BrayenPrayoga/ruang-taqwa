// Tujuan login harus tetap berada pada origin aplikasi yang sedang dibuka.
export function safeRedirectPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || /[\u0000-\u001f\u007f\\]/.test(value)) return '/';
  try {
    const base = 'https://redirect.invalid';
    const target = new URL(value, base);
    if (target.origin !== base || target.pathname.startsWith('//')) return '/';
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return '/';
  }
}
