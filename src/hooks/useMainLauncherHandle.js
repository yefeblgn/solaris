import { createContext, useContext } from 'react';

export const MainLauncherHandleContext = createContext(null);

export const useMainLauncherHandle = () => useContext(MainLauncherHandleContext);
