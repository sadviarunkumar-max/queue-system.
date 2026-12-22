import { CheckCircle2, Clock, PlayCircle, XCircle } from 'lucide-react';
import type { BookingStatus } from '../types';

interface StatusTextProps {
  status: BookingStatus;
  compact?: boolean;
}

const STATUS_META: Record<
  BookingStatus,
  {
    label: string;
    textClass: string;
    Icon: typeof Clock;
  }
> = {
  PROCESSING: {
    label: 'Serving Now',
    textClass: 'text-emerald-700',
    Icon: PlayCircle,
  },
  WAITING: {
    label: 'Waiting',
    textClass: 'text-amber-700',
    Icon: Clock,
  },
  CONFIRMED: {
    label: 'Confirmed',
    textClass: 'text-blue-700',
    Icon: CheckCircle2,
  },
  CANCELLED: {
    label: 'Cancelled',
    textClass: 'text-rose-700',
    Icon: XCircle,
  },
};

export function StatusText({ status, compact = false }: StatusTextProps) {
  const meta = STATUS_META[status];
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${
        compact ? 'text-xs' : 'text-sm'
      } ${meta.textClass}`}
    >
      <Icon className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
