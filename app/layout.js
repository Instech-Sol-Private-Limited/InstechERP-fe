import localFont from 'next/font/local';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../contexts/AuthContext';
import { ConfirmProvider } from '../components/Confirm';
import './globals.css';

// The fonts are in the repository, so a build never depends on Google Fonts being reachable.
const sans = localFont({ src: './fonts/plus-jakarta-sans.woff2', variable: '--font-sans', weight: '200 800', display: 'swap' });

export const metadata = {
  title: 'Instech ERP',
  description: 'Projects, money and people at Instech Sol.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={sans.variable}>
      <body>
        <AuthProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
          <Toaster
            position="top-center"
            toastOptions={{
              style: { background: '#15171B', color: '#FFFFFF', borderRadius: '12px', fontSize: '14px', padding: '12px 16px', fontWeight: 600 },
              success: { iconTheme: { primary: '#1FA97A', secondary: '#15171B' } },
              error: { duration: 6000, iconTheme: { primary: '#E5806F', secondary: '#15171B' } },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}
