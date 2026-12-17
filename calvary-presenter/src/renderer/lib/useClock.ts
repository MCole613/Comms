import { useEffect, useState } from 'react';

const format = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' });

export function useClock(): string {
  const [now, setNow] = useState(() => format.format(new Date()));
  useEffect(() => {
    const id = setInterval(() => setNow(format.format(new Date())), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}
