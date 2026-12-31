'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell } from 'lucide-react';
import { notificationsAPI } from '../lib/api';
import { canOpen } from '../lib/nav';
import { formatMoment } from '../lib/people';

const EVERY = 60 * 1000;

export default function NotificationBell({ user }) {
  const router = useRouter();
  const pathname = usePathname();
  const box = useRef(null);
  const button = useRef(null);
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const load = useCallback(() => notificationsAPI.list().then((res) => setData(res.data.data)).catch(() => {}), []);

  // Looks again on every page, and every minute while the window is in view.
  useEffect(() => {
    load();
    const timer = setInterval(() => document.visibilityState === 'visible' && load(), EVERY);
    return () => clearInterval(timer);
  }, [load, pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const read = async (id) => {
    await notificationsAPI.read(id ? { id } : {}).catch(() => {});
    load();
  };
  const choose = (n) => {
    if (!n.readAt) read(n._id);
    if (!n.link || !canOpen(user, n.link.split('?')[0])) return;
    setOpen(false);
    router.push(n.link);
  };

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-label={data.unread ? `Notifications, ${data.unread} new` : 'Notifications'}
        title="Notifications"
        onClick={() => {
          setOpen(!open);
          if (!open) load();
        }}
        className="relative flex h-11 w-11 items-center justify-center rounded-lg bg-white/15 transition-colors hover:bg-white/25"
      >
        <Bell size={18} strokeWidth={1.75} />
        {data.unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-[20px] rounded-md bg-white px-1 text-center text-[12px] font-semibold leading-5 text-ink">{data.unread > 99 ? '99+' : data.unread}</span>}
      </button>
      {open && (
        <section aria-label="Notifications" className="menu fixed inset-x-4 top-[72px] overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-[52px] sm:w-96">
          <div className="flex h-12 items-center justify-between border-b border-line px-4">
            <h2 className="text-base">Notifications</h2>
            {data.unread > 0 && <button type="button" onClick={() => read()} className="link text-[13px]">Mark all as read</button>}
          </div>
          {data.items.length ? (
            <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
              {data.items.map((n) => (
                <li key={n._id}>
                  <button type="button" onClick={() => choose(n)} className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas">
                    <span aria-hidden="true" className={`mt-1.5 h-2 w-2 shrink-0 rounded-[3px] ${n.readAt ? 'bg-transparent' : 'bg-brand-bright'}`} />
                    <span className="min-w-0">
                      <span className={`block break-words ${n.readAt ? '' : 'font-medium'}`}>{n.title}{!n.readAt && <span className="sr-only"> (new)</span>}</span>
                      {n.message && <span className="mt-0.5 block whitespace-pre-wrap break-words text-[13px] text-ink-2">{n.message}</span>}
                      <span className="mt-0.5 block text-[13px] text-ink-3">{formatMoment(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-ink-3">No notifications yet</p>
          )}
        </section>
      )}
    </div>
  );
}
