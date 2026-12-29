'use client';

import { useMemo, useRef } from 'react';
import { emailDocument } from '../../lib/mail';

// Shows an email in a frame of its own. No scripts run in it, and links open in a new tab.
export default function Frame({ html, pictures = false, title }) {
  const ref = useRef(null);
  const doc = useMemo(() => emailDocument(html, pictures), [html, pictures]);
  const fit = () => {
    const body = ref.current?.contentDocument?.body;
    if (!body) return;
    const set = () => ref.current && (ref.current.style.height = `${Math.max(body.scrollHeight + 8, 60)}px`);
    set();
    body.querySelectorAll('img').forEach((img) => img.addEventListener('load', set));
  };
  return <iframe ref={ref} title={title} srcDoc={doc} onLoad={fit} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" className="block w-full bg-white" style={{ height: 120 }} />;
}
