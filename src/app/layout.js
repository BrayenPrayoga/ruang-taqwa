import './globals.css';
import SideNav from '@/components/SideNav';
import ThemeInitializer from '@/components/ThemeInitializer';
import CloudSync from '@/components/CloudSync';
import { NotificationDeviceSync } from '@/components/NotificationDevice';

export const metadata = {
  title: 'Ruang Taqwa',
  description:
    "Ruang Taqwa, pendamping ibadah Ramadhan dengan Al-Qur'an, tracker, jurnal, dan jadwal sholat.",
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon-v2.ico',
    apple: '/myramadhan-app-logo-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
        title: 'Ruang Taqwa',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F9FC' },
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang='id' className='light' suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className='min-h-screen bg-[#F6F9FC] font-sans dark:bg-slate-950 text-slate-800 dark:text-slate-100 selection:bg-blue-200 dark:selection:bg-blue-800 transition-colors duration-300 antialiased'
      >
        <ThemeInitializer />
        <CloudSync />
        <NotificationDeviceSync />
        <SideNav />
        {children}
      </body>
    </html>
  );
}
