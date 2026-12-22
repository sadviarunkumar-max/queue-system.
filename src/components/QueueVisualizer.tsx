import { ArrowDown, ArrowRight, CheckCircle2, Clock, PlayCircle, Users } from 'lucide-react';
import type { LiveQueueResponse } from '../types';

interface QueueVisualizerProps {
  queue: LiveQueueResponse;
  showRingBuffer?: boolean;
  compact?: boolean;
}

export function QueueVisualizer({
  queue,
  showRingBuffer = true,
  compact = false,
}: QueueVisualizerProps) {
  const waiting = queue.waiting;
  const visibleSlots = compact ? queue.ringBuffer.slice(0, 10) : queue.ringBuffer;

  return (
    <div className="space-y-8">
      {/* Legend — clean unboxed color + icon + text */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <PlayCircle className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
          <span className="text-emerald-800">Green: Currently Serving</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
          <span className="text-amber-800">Yellow: Waiting in FIFO Queue</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
          <span className="text-blue-800">Blue: Confirmed</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-800">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-600 inline-block" aria-hidden="true" />
          <span>Red: Cancelled</span>
        </span>
      </div>

      {/* Horizontal FIFO Flow Chain */}
      <div className="overflow-x-auto pb-2">
        <div className="min-w-max flex items-center gap-3">
          {/* Active Service Counter Node (Green) */}
          <div className="flex flex-col items-center">
            <span className="text-xs font-semibold text-emerald-700 mb-1.5">Counter</span>
            <div
              className={`w-44 rounded-xl border p-4 transition-all ${
                queue.serving
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-slate-50 border-dashed border-slate-300 text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-mono text-base font-semibold tabular-nums">
                  {queue.serving ? queue.serving.queueToken : 'IDLE'}
                </span>
                <PlayCircle
                  className={`w-4 h-4 shrink-0 ${
                    queue.serving ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                />
              </div>
              <p className="text-sm font-medium truncate">
                {queue.serving ? queue.serving.customerName : 'Ready for next'}
              </p>
              <p className="text-xs text-slate-600 mt-0.5 truncate tabular-nums">
                {queue.serving
                  ? `${queue.serving.ticketQuantity} ticket${queue.serving.ticketQuantity > 1 ? 's' : ''}`
                  : 'Dequeue to serve'}
              </p>
            </div>
          </div>

          <ArrowRight className="w-5 h-5 text-slate-400 shrink-0 mt-5" aria-hidden="true" />

          {/* Waiting FIFO Nodes (Yellow/Amber) */}
          {waiting.length === 0 ? (
            <div className="flex flex-col items-center">
              <span className="text-xs font-medium text-slate-500 mb-1.5">FIFO Queue</span>
              <div className="h-[104px] px-8 rounded-xl border border-dashed border-slate-300 bg-white flex items-center gap-3 text-slate-500">
                <Users className="w-5 h-5 text-slate-400" />
                <span className="text-sm">Queue is empty — new bookings enter at index 0</span>
              </div>
            </div>
          ) : (
            waiting.map((node, idx) => {
              const isFront = idx === 0;
              const isRear = idx === waiting.length - 1;
              return (
                <div key={node.bookingId} className="flex items-center gap-3">
                  <div className="flex flex-col items-center animate-queue-enter">
                    <div className="h-5 mb-1.5 flex items-center gap-1 text-xs font-semibold">
                      {isFront && (
                        <span className="text-indigo-700 inline-flex items-center gap-0.5">
                          FRONT
                          <ArrowDown className="w-3 h-3" />
                        </span>
                      )}
                      {isFront && isRear && <span className="text-slate-300">·</span>}
                      {isRear && <span className="text-purple-700">REAR</span>}
                      {!isFront && !isRear && (
                        <span className="text-slate-400 tabular-nums">Pos #{node.queuePosition}</span>
                      )}
                    </div>
                    <div
                      className={`w-40 rounded-xl border p-4 transition-all ${
                        isFront
                          ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200/70'
                          : 'bg-amber-50/60 border-amber-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-mono text-base font-semibold text-amber-950 tabular-nums">
                          {node.queueToken}
                        </span>
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      </div>
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {node.customerName}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5 tabular-nums truncate">
                        {node.ticketQuantity} ticket{node.ticketQuantity > 1 ? 's' : ''} · ~{node.estimatedWaitMinutes}m
                      </p>
                    </div>
                  </div>
                  {!isRear && (
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-6" aria-hidden="true" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Circular Queue Ring Buffer Array Slots */}
      {showRingBuffer && (
        <div className="pt-6 border-t border-slate-200">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Circular Queue Buffer Array
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Live memory slots managed manually with modulo indexing{' '}
                <span className="font-mono text-slate-700">(index + 1) % {queue.capacity}</span>
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono text-slate-600 tabular-nums">
              <span>front = {queue.frontIndex}</span>
              <span>rear = {queue.rearIndex}</span>
              <span>size = {queue.size}/{queue.capacity}</span>
            </div>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {visibleSlots.map((slot) => {
              const occupied = slot.item !== null;
              return (
                <div
                  key={slot.index}
                  className={`rounded-lg border px-2 py-2.5 text-center transition-colors ${
                    occupied
                      ? slot.isFront
                        ? 'bg-indigo-50 border-indigo-400'
                        : 'bg-amber-50/70 border-amber-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    [{slot.index}]
                  </div>
                  <div
                    className={`font-mono text-xs font-semibold mt-0.5 truncate tabular-nums ${
                      occupied ? 'text-slate-900' : 'text-slate-400'
                    }`}
                  >
                    {slot.item ? slot.item.queueToken : 'null'}
                  </div>
                  <div className="h-3.5 text-[10px] font-semibold mt-0.5">
                    {slot.isFront && slot.isRear && <span className="text-purple-700">F / R</span>}
                    {slot.isFront && !slot.isRear && <span className="text-indigo-700">FRONT</span>}
                    {!slot.isFront && slot.isRear && <span className="text-purple-700">REAR</span>}
                  </div>
                </div>
              );
            })}
          </div>
          {compact && queue.ringBuffer.length > 10 && (
            <p className="text-xs text-slate-500 mt-2">
              Showing slots 0–9 of {queue.capacity}. Open Live Queue to inspect the full buffer.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
