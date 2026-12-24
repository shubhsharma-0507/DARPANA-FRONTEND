import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/fraunces';
import '@fontsource/great-vibes';
import '@fontsource-variable/inter';
import './globals.css';
import { AuthProvider } from '@/lib/auth';
import { ToastProvider } from '@/components/ui';
import { Footer, Header } from '@/components/Chrome';
import { FeedbackWidget } from '@/components/FeedbackWidget';
import { GA_ID } from '@/lib/analytics';

export const metadata: Metadata = {
  title: { default: 'Darpana Cosmetics – Formulations Engineered for Discernment', template: '%s · Darpana' },
  description: 'A curated digital sanctuary bridging dermatological rigor, ingredient authenticity, and high-fashion cosmetic discernment.',
  icons: { icon: '/favicon.ico' },
  verification: process.env.NEXT_PUBLIC_GSC_VERIFICATION ? { google: process.env.NEXT_PUBLIC_GSC_VERIFICATION } : undefined,
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#50061C' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-ivory text-ink selection:bg-rose/20 selection:text-plum overflow-x-hidden">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2">Skip to content</a>
        <AuthProvider><ToastProvider>
          <Header />
          <div id="main" className="min-h-[60dvh] w-full overflow-x-hidden">{children}</div>
          <Footer />
          <FeedbackWidget />
        </ToastProvider></AuthProvider>
        {GA_ID && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
