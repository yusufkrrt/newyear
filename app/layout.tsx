import type { Metadata } from 'next';
import { Inter, Newsreader } from 'next/font/google';
import ErrorBoundary from '@/components/ErrorBoundary';
import { FirebaseProvider } from '@/components/FirebaseProvider';
import './globals.css';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Anı Çamı — Kişisel 3D Yılbaşı Ağacı ve Hatıra Albümü',
  description:
    'Fotoğraflarınızı karlar altındaki kişisel 3D yılbaşı ağacınıza çerçeveli süsleme olarak asın veya sıcak bir kış albümü oluşturun. Yalnızca davet ettiğiniz grup üyeleri görebilir.',
  openGraph: {
    title: 'Anı Çamı — Kişisel 3D Yılbaşı Ağacı ve Hatıra Albümü',
    description:
      'Kendi fotoğraflarınızla kişisel 3D yılbaşı ağacı veya kış albümü hazırlayın. Yalnızca size ve onaylı grup davetlilerinize özel.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Anı Çamı — Kişisel 3D Yılbaşı Ağacı ve Hatıra Albümü',
    description:
      'Kendi fotoğraflarınızla kişisel 3D yılbaşı ağacı veya kış albümü hazırlayın.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" className={`${inter.variable} ${newsreader.variable}`}>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#131110] font-sans text-[#f3eee4] antialiased selection:bg-[#b59a6a]/25 selection:text-[#f8f4ec]"
      >
        <ErrorBoundary>
          <FirebaseProvider>{children}</FirebaseProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
