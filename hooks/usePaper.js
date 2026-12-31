'use client';

import { useEffect, useState } from 'react';
import { documentsAPI, letterheadsAPI } from '../lib/api';
import { BLANK_PAPER } from '../lib/documents/pages';
import { useRecords } from './useRecords';

// Letterheads are large and hardly change, so one that was loaded is kept until the page is left. A change gives it a new key.
const loaded = new Map();
export async function loadPaper(paper) {
  const key = `${paper._id}-${paper.updatedAt || ''}`;
  if (!loaded.has(key)) {
    loaded.set(key, letterheadsAPI.get(paper._id).then((res) => res.data.data).catch((err) => {
      loaded.delete(key);
      throw err;
    }));
  }
  return loaded.get(key);
}

// `choice` is 'default', 'none' or an id. Gives the sheet to write on, `null` while it loads, and the list to choose from.
// 'own' is the Word file that was uploaded and is edited here: its header and footer stay, so `owner` is the document.
export function usePaper(choice, owner) {
  const { data, failed } = useRecords(letterheadsAPI.list);
  const [paper, setPaper] = useState(null);
  const list = data?.letterheads;
  const known = list && (choice === 'default' ? list.find((l) => l.isDefault) : list.find((l) => l._id === choice));
  const id = known?._id || (/^[a-f\d]{24}$/.test(choice || '') ? choice : null);
  const version = known?.updatedAt;
  const ready = !!list || failed;
  useEffect(() => {
    let current = true;
    if (!choice || !ready) return undefined;
    if (choice === 'own' && owner) documentsAPI.paper(owner).then((res) => current && setPaper(res.data.data)).catch(() => current && setPaper(BLANK_PAPER));
    else if (!id) setPaper(BLANK_PAPER);
    // One that was removed is still there for the documents that were written on it.
    else loadPaper({ _id: id, updatedAt: version }).then((p) => current && setPaper(p)).catch(() => current && setPaper(BLANK_PAPER));
    return () => { current = false; };
  }, [choice, owner, ready, id, version]);
  return { paper, list: list || [], canUpload: !!data?.canUpload };
}
