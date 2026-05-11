import { Poppins, JetBrains_Mono } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from '../contexts/AuthContext';
import './globals.css';

const poppins = Poppins({ 
  subsets: ['latin'], 
  variable: '--font-body',
  weight: ['400', '500', '600', '700', '800'],
  style: ['normal'],
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({ 
  subsets: ['latin'], 
  variable: '--font-mono', 
  display: 'swap',
  weight: ['400', '500', '600', '700']
});

export const metadata = {
  title: 'Instech ERP',
  description: 'Instech ERP for projects, finance, HR, payroll, resources and reporting.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${poppins.variable} ${jetbrainsMono.variable}`}>
      <body className={poppins.className}>
        <AuthProvider>
          {children}
          <Toaster
            position="top-right"
            toastOptions={{
              style: { 
                background: 'var(--erp-ink)', 
                color: 'var(--erp-bg)', 
                border: '1px solid var(--erp-line)', 
                fontFamily: 'var(--font-body)', 
                borderRadius: '14px' 
              },
              success: { 
                iconTheme: { primary: 'var(--erp-accent)', secondary: 'var(--erp-ink)' } 
              },
              error: { 
                iconTheme: { primary: 'var(--erp-danger)', secondary: 'var(--erp-ink)' } 
              },
            }}
          />
        </AuthProvider>
      </body>
    </html>
  );
}