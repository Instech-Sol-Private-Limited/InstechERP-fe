import localFont from 'next/font/local';
import { AuthProvider } from '../contexts/AuthContext';
import { ConfirmProvider } from '../components/Confirm';
import Frame from '../components/Frame';
import Toasts from '../components/Toasts';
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
          <ConfirmProvider><Frame>{children}</Frame></ConfirmProvider>
          <Toasts />
        </AuthProvider>
      </body>
    </html>
  );
}
