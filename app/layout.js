import localFont from 'next/font/local';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../contexts/AuthContext';
import { ConfirmProvider } from '../components/Confirm';
import './globals.css';

// The fonts are in the repository, so a build never depends on Google Fonts being reachable.
const sans = localFont({ src: './fonts/ibm-plex-sans.woff2', variable: '--font-sans', weight: '100 700', display: 'swap' });
const display = localFont({ src: './fonts/fraunces.woff2', variable: '--font-display', weight: '100 900', display: 'swap' });

export const metadata = {
  title: 'Instech ERP',
  description: 'Projects, money and people at Instech Sol.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <AuthProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              style: { background: '#15171B', color: '#F2EFE9', borderRadius: '10px', fontSize: '14px', padding: '10px 14px' },
              success: { iconTheme: { primary: '#1FA97A', secondary: '#15171B' } },
              error: { duration: 6000, iconTheme: { primary: '#E5806F', secondary: '#15171B' } },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
