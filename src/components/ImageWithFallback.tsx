import { useState } from 'react';
import { Ticket } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
}

export function ImageWithFallback({ src, alt, className = '' }: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-purple-50 text-indigo-600 p-6 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Ticket className="w-10 h-10 mb-2 opacity-70" />
        <span className="text-xs font-medium text-slate-600 text-center max-w-[200px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
