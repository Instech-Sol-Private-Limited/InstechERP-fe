'use client';

import { createContext, useContext } from 'react';

// True inside the shell, whose top bar names the page.
const ShellContext = createContext(false);
export const ShellProvider = ShellContext.Provider;
export const useShell = () => useContext(ShellContext);
