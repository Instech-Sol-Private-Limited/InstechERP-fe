'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { accountAPI } from '../lib/api';

// The pictures people chose, by name, for every list that shows who somebody is.
const PicturesContext = createContext({});
export const usePictures = () => useContext(PicturesContext);

export function PicturesProvider({ on, children }) {
  const [pictures, setPictures] = useState({});
  useEffect(() => {
    if (!on) return undefined;
    const load = () => accountAPI.pictures().then((res) => setPictures(res.data.data)).catch(() => {});
    load();
    window.addEventListener('pictures-changed', load);
    return () => window.removeEventListener('pictures-changed', load);
  }, [on]);
  return <PicturesContext.Provider value={pictures}>{children}</PicturesContext.Provider>;
}
