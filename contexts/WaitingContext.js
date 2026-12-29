'use client';

import { createContext, useContext } from 'react';

// How much waits for the signed-in person, by menu address. AppShell keeps it up to date.
const WaitingContext = createContext({});
export const WaitingProvider = WaitingContext.Provider;
export const useWaitingCounts = () => useContext(WaitingContext);
