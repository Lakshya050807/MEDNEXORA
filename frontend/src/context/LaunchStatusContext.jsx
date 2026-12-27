import { createContext, useContext, useEffect, useState } from 'react';
import { launchApi } from '../services/launchApi.js';

const PaidPurchaseAvailabilityContext = createContext('unavailable');

export function LaunchStatusProvider({ children }) {
  const [availability, setAvailability] = useState('checking');

  useEffect(() => {
    let active = true;
    launchApi.getStatus().then((status) => {
      if (!active) return;
      if (status?.paidPurchasesEnabled === true) setAvailability('open');
      else if (status?.paidPurchasesEnabled === false) setAvailability('closed');
      else setAvailability('unavailable');
    }).catch(() => {
      if (active) setAvailability('unavailable');
    });
    return () => { active = false; };
  }, []);

  return <PaidPurchaseAvailabilityContext.Provider value={availability}>{children}</PaidPurchaseAvailabilityContext.Provider>;
}

export function usePaidPurchasesAvailability() {
  return useContext(PaidPurchaseAvailabilityContext);
}
