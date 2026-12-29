'use client';

import { useEffect, useState } from 'react';
import { hrAPI } from '../../lib/api';
import AttentionList from '../AttentionList';

// What HR has to act on. Stays away when there is nothing.
export default function Attention() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    hrAPI.attention().then((res) => setItems(res.data.data)).catch(() => {});
  }, []);
  return <AttentionList items={items} />;
}
