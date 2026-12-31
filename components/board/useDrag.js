'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const HOLD = 220; // how long a finger rests on a card before it is lifted, so swiping still scrolls
const NEAR = 240; // pixels
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Carries cards between lists with a mouse, a pen or a finger.
// A list is an element with data-zone, a card in it has data-card. A list with data-unsorted always takes a card at the top.
// `onDrop(id, { zone, above, below })` gets the neighbours at the new place. `allows(id, zone)` says where a card may go.
// Returns [drag, start, root]: `drag` is { id, zone, below, height } while a card is in the air.
export function useDrag({ onDrop, allows }) {
  const root = useRef(null);
  const [drag, setDrag] = useState(null);
  const now = useRef({});
  now.current = { onDrop, allows };
  const active = useRef(null);

  useEffect(() => {
    // Has to be there before the finger comes down, or the page scrolls along with the card.
    const still = (e) => active.current?.lifted && e.cancelable && e.preventDefault();
    window.addEventListener('touchmove', still, { passive: false });
    return () => {
      window.removeEventListener('touchmove', still);
      active.current?.stop();
    };
  }, []);

  const start = (e, id) => {
    if (e.button || active.current || e.target.closest('[data-still]')) return;
    const card = e.currentTarget;
    const touch = e.pointerType === 'touch';
    const from = { x: e.clientX, y: e.clientY };
    const at = { ...from };
    const box = card.getBoundingClientRect();
    let ghost = null;
    let kept = [];
    let place = null;
    let frame = 0;
    let timer = 0;

    // Just above or below a list still counts, so a short list is as easy to hit as a long one.
    const near = () => {
      const lists = [...(root.current?.querySelectorAll('[data-zone]') || [])].map((list) => {
        const r = list.getBoundingClientRect();
        return { list, beside: at.x < r.left || at.x > r.right, away: Math.max(r.top - at.y, at.y - r.bottom) };
      });
      return lists.filter((l) => !l.beside && l.away < NEAR).sort((a, b) => a.away - b.away)[0]?.list;
    };
    // Where the card would land. Positions come from the layout, so cards that are still sliding do not confuse it.
    const find = () => {
      const zone = document.elementFromPoint(at.x, at.y)?.closest('[data-zone]') || near();
      if (!zone || !root.current?.contains(zone) || !now.current.allows(id, zone.dataset.zone)) return null;
      const cards = [...zone.querySelectorAll('[data-card]')].filter((c) => c.dataset.card !== id);
      const top = root.current.getBoundingClientRect().top;
      const next = 'unsorted' in zone.dataset ? 0 : cards.findIndex((c) => at.y < top + c.offsetTop + c.offsetHeight / 2);
      const index = next < 0 ? cards.length : next;
      return { zone: zone.dataset.zone, above: cards[index - 1]?.dataset.card || null, below: cards[index]?.dataset.card || null, unsorted: 'unsorted' in zone.dataset };
    };
    const show = () => {
      ghost.style.transform = `translate(${at.x - from.x}px, ${at.y - from.y}px) rotate(1.5deg) scale(1.02)`;
      const found = find();
      if (place && found?.zone === place.zone && found.below === place.below && found.above === place.above) return;
      if (!found && !place) return;
      place = found;
      setDrag({ id, zone: place?.zone || null, below: place?.below || null, height: box.height });
    };
    // The page, and the board on a phone, scroll while a card is held at an edge.
    const scroll = () => {
      const down = at.y > window.innerHeight - 70 ? 1 : at.y < 130 ? -1 : 0;
      if (down) window.scrollBy(0, down * 11);
      const sides = root.current?.querySelector('[data-sideways]');
      const right = at.x > window.innerWidth - 48 ? 1 : at.x < 48 ? -1 : 0;
      if (right && sides) sides.scrollBy(right * 9, 0);
      if (down || right) show();
      frame = requestAnimationFrame(scroll);
    };
    const lift = () => {
      if (!card.isConnected) return stop();
      active.current.lifted = true;
      // The lists keep their height while the card is in the air, or the board would shrink away from under it.
      kept = [...(root.current?.querySelectorAll('[data-zone]') || [])].map((list) => [list, list.offsetHeight]);
      kept.forEach(([list, height]) => { list.style.minHeight = `${height}px`; });
      ghost = card.cloneNode(true);
      ghost.removeAttribute('data-card');
      ghost.setAttribute('aria-hidden', 'true');
      Object.assign(ghost.style, { position: 'fixed', left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`, margin: 0, zIndex: 60, pointerEvents: 'none', listStyle: 'none', boxShadow: '0 0 0 1px rgba(11,26,20,.08), 0 16px 40px rgba(11,26,20,.2)' });
      document.body.append(ghost);
      document.body.style.cursor = 'grabbing';
      window.getSelection()?.removeAllRanges();
      if (touch) navigator.vibrate?.(12);
      setDrag({ id, zone: null, below: null, height: box.height });
      show();
      frame = requestAnimationFrame(scroll);
      return undefined;
    };
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      at.x = ev.clientX;
      at.y = ev.clientY;
      if (ghost) show();
      else if (Math.hypot(at.x - from.x, at.y - from.y) > (touch ? 9 : 5)) {
        if (touch) stop(); // a swipe
        else lift();
      }
    };
    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('contextmenu', noMenu, true);
      document.body.style.cursor = '';
      active.current = null;
      if (!ghost) return;
      ghost.remove();
      kept.forEach(([list]) => { list.style.minHeight = ''; });
      setDrag(null);
      // Letting go of a card is not a click on it.
      const noClick = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', noClick, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', noClick, true), 0);
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const moved = !!ghost;
      const { unsorted, ...landed } = place || {};
      stop();
      if (moved && place) now.current.onDrop(id, unsorted ? { zone: landed.zone } : landed);
    };
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || !ghost) return;
      ev.stopPropagation();
      stop();
    };
    const noMenu = (ev) => touch && ev.preventDefault();

    active.current = { lifted: false, stop };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('contextmenu', noMenu, true);
    if (touch) timer = setTimeout(lift, HOLD);
  };

  // Every card slides to its new place, whoever moved it.
  const places = useRef(new Map());
  useLayoutEffect(() => {
    const seen = new Map();
    root.current?.querySelectorAll('[data-card]').forEach((card) => {
      if (!card.offsetParent) return;
      const spot = { x: card.offsetLeft, y: card.offsetTop };
      const old = places.current.get(card.dataset.card);
      seen.set(card.dataset.card, spot);
      if (old && (old.x !== spot.x || old.y !== spot.y) && !calm()) card.animate([{ transform: `translate(${old.x - spot.x}px, ${old.y - spot.y}px)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2,.7,.2,1)' });
    });
    places.current = seen;
  });

  return [drag, start, root];
}

// The free spot that shows where a card will land.
export const Gap = ({ height }) => <li aria-hidden="true" style={{ height }} className="rounded-xl border-2 border-dashed border-brand-bright/60 bg-brand-tint" />;

// The cards of a list, with the gap at its place.
export function withGap(cards, drag, zone, render) {
  const rows = cards.map((t) => [t._id, render(t)]);
  if (drag?.zone !== zone) return rows.map(([, row]) => row);
  const at = drag.below ? rows.findIndex(([id]) => id === drag.below) : rows.length;
  const gap = <Gap key="gap" height={drag.height} />;
  return [...rows.slice(0, at < 0 ? rows.length : at), gap, ...rows.slice(at < 0 ? rows.length : at)].map((r) => (Array.isArray(r) ? r[1] : r));
}
