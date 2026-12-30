import { useEffect, useState } from 'react';

/** Số giây còn lại đến `expiresAt`, tính theo đồng hồ (không trôi khi tab bị ẩn). */
export function useCountdown(expiresAt: string) {
  const left = () => Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    const id = setInterval(() => setSeconds(left()), 500);
    return () => clearInterval(id);
  }, [expiresAt]);
  return seconds;
}
