import { createContext, useContext, useEffect, useState } from 'react';
import { launchApi } from '../services/launchApi.js';

const LaunchStatusContext = createContext('unavailable');

export function LaunchStatusProvider({ children }) {
  const [availability, setAvailability] = useState('checking');

  useEffect(() => {
    let active = true;
    launchApi.getStatus().then((status) => {
      if (active) setAvailability(status.paidPurchasesEnabled === true ? 'open' : 'closed');
    }).catch(() => {
      if (active) setAvailability('unavailable');
    });
    return () => { active = false; };
  }, []);

  return <LaunchStatusContext.Provider value={availability}>{children}</LaunchStatusContext.Provider>;
}

export function usePaidPurchasesAvailability() {
  return useContext(LaunchStatusContext);
}

export function paidPurchasesMessage(status) {
  if (status === 'checking') return 'Checking purchase availability…';
  if (status === 'closed') return 'Paid purchases are currently unavailable.';
  if (status === 'unavailable') return 'Purchasing is unavailable because launch availability could not be verified.';
  return '';
}
