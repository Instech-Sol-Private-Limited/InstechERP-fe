'use client';

import { useEffect } from 'react';
import toast, { Toaster, useToasterStore } from 'react-hot-toast';

// Short messages at the bottom, above the bottom menu on a phone. A new one replaces the one before it.
export default function Toasts() {
  const { toasts } = useToasterStore();
  useEffect(() => {
    toasts.filter((t) => t.visible).slice(1).forEach((t) => toast.dismiss(t.id));
  }, [toasts]);
  return (
    <Toaster
      position="bottom-center"
      containerClassName="toasts"
      toastOptions={{
        style: { background: '#15171B', color: '#FFFFFF', borderRadius: '10px', fontSize: '14px', padding: '10px 14px', fontWeight: 600 },
        success: { iconTheme: { primary: '#1FA97A', secondary: '#15171B' } },
        error: { duration: 7000, iconTheme: { primary: '#E5806F', secondary: '#15171B' } },
      }}
    />
  );
}
