'use client';

import { createContext, useContext } from 'react';

// The coloured band above every page. PageHeader puts its buttons there; null outside the shell.
const ShellContext = createContext(null);
export const ShellProvider = ShellContext.Provider;
export const useShell = () => useContext(ShellContext);
