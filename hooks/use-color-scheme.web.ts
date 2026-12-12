import { useContext, useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

import { ThemeContext } from '@/context/ThemeContext';

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme(): 'light' | 'dark' {
  const ctx = useContext(ThemeContext);
  const [hasHydrated, setHasHydrated] = useState(false);

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  const rnScheme = useRNColorScheme();

  if (ctx) {
    return ctx.colorScheme;
  }

  if (hasHydrated) {
    return rnScheme === 'dark' ? 'dark' : 'light';
  }

  return 'light';
}
