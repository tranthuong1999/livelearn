'use client';
import { useEffect, useRef, type VideoHTMLAttributes } from 'react';

export function Video({ stream, ...rest }: { stream: MediaStream | null } & VideoHTMLAttributes<HTMLVideoElement>) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline {...rest} />;
}
