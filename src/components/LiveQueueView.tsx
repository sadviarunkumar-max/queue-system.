import { useState } from 'react';
import { Pause, Play, RefreshCw } from 'lucide-react';
import type { LiveQueueResponse } from '../types';
import { QueueVisualizer } from './QueueVisualizer';
import { StatusText } from './StatusText';

interface LiveQueueViewProps {
  liveQueue: LiveQueueResponse | null;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onManualRefresh: () => Promise<void>;
  lastUpdated: Date | null;
}

const OP_COLOR: Record<string, string> = {
  ENQUEUE: 'text-amber-700',
  DEQUEUE: 'text-emerald-700',
  CONFIRM: 'text-blue-700',
  CANCEL: 'text-rose-700',
  INVENTORY: 'text-indigo-700',
};

export function LiveQueueView({
  liveQueue,
  autoRefresh,
  onToggleAutoRefresh,
  onManualRefresh,
  lastUpdated,
}: LiveQueueViewProps) {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onManualRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8 animate-fade-up">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Live Queue Visualization
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-slate-600">
            Real-time FIFO queue synced directly from the backend Circular Queue and SQLite database.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-slate-500 font-mono tabular-nums hidden sm:inline">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {autoRefresh ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                Pause Auto-Refresh
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Resume Auto-Refresh
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!liveQueue ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
          Loading live queue snapshot…
        </div>
      ) : (
        <>
          {/* 4 Summary Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs font-medium text-emerald-700">Currently Being Served</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {liveQueue.serving ? liveQueue.serving.queueToken : 'None'}
              </p>
              <p className="mt-1 text-xs text-slate-600 truncate">
                {liveQueue.serving
                  ? `${liveQueue.serving.customerName} · ${liveQueue.serving.ticketQuantity} ticket(s)`
                  : 'Counter ready to dequeue'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs font-medium text-indigo-700">Next Customer (PEEK)</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {liveQueue.nextCustomer ? liveQueue.nextCustomer.queueToken : 'Empty'}
              </p>
              <p className="mt-1 text-xs text-slate-600 truncate">
                {liveQueue.nextCustomer
                  ? `${liveQueue.nextCustomer.customerName} · Front of queue`
                  : 'No customers waiting'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs font-medium text-amber-700">Total Waiting</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {liveQueue.size} / {liveQueue.capacity}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {liveQueue.isFull
                  ? 'Queue at full capacity'
                  : liveQueue.isEmpty
                    ? 'isEmpty() = true'
                    : 'FIFO order active'}
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <p className="text-xs font-medium text-slate-500">Est. Clear Time</p>
              <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                ~{liveQueue.estimatedWaitMinutes} min
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {liveQueue.avgServiceMinutes} min average per turn
              </p>
            </div>
          </div>

          {/* Primary Graphical FIFO Queue & Circular Buffer */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-5">
              Graphical FIFO Queue Chain
            </h2>
            <QueueVisualizer queue={liveQueue} showRingBuffer compact={false} />
          </section>

          {/* Lower Split: Waiting List Table + Confirmed/Cancelled/Ops */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Waiting Order Table */}
            <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Waiting Queue Order (FIFO)
                </h2>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {liveQueue.waiting.length} waiting
                </span>
              </div>
              {liveQueue.waiting.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  No customers are currently waiting in the queue.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500 text-left">
                      <tr>
                        <th className="py-3 px-4">Pos</th>
                        <th className="py-3 px-4">Token</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Event</th>
                        <th className="py-3 px-4 text-right">Qty</th>
                        <th className="py-3 px-4 text-right">Est. Wait</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {liveQueue.waiting.map((item) => (
                        <tr key={item.bookingId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                            #{item.queuePosition}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-amber-800 tabular-nums">
                            {item.queueToken}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                            {item.customerName}
                          </td>
                          <td className="py-3 px-4 text-slate-600 truncate max-w-[180px]">
                            {item.eventName}
                          </td>
                          <td className="py-3 px-4 font-mono text-right text-slate-700 tabular-nums">
                            {item.ticketQuantity}
                          </td>
                          <td className="py-3 px-4 font-mono text-right text-slate-600 tabular-nums">
                            ~{item.estimatedWaitMinutes}m
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Right Column: Confirmed (Blue) & Cancelled (Red) + Operations */}
            <div className="lg:col-span-5 space-y-6">
              <section className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Recently Confirmed & Cancelled
                </h2>
                <div className="divide-y divide-slate-100 text-sm">
                  {liveQueue.recentlyConfirmed.slice(0, 4).map((b) => (
                    <div key={b.bookingId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-blue-700 mr-2 tabular-nums">
                          {b.queueToken}
                        </span>
                        <span className="text-slate-800 truncate">{b.customerName}</span>
                      </div>
                      <StatusText status="CONFIRMED" compact />
                    </div>
                  ))}
                  {liveQueue.recentlyCancelled.slice(0, 3).map((b) => (
                    <div key={b.bookingId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-rose-700 mr-2 tabular-nums">
                          {b.queueToken}
                        </span>
                        <span className="text-slate-600 line-through truncate">{b.customerName}</span>
                      </div>
                      <StatusText status="CANCELLED" compact />
                    </div>
                  ))}
                  {liveQueue.recentlyConfirmed.length === 0 &&
                    liveQueue.recentlyCancelled.length === 0 && (
                      <p className="py-4 text-xs text-slate-500">
                        No completed or cancelled bookings yet.
                      </p>
                    )}
                </div>
              </section>

              <section className="bg-white rounded-2xl border border-slate-200 p-6">
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  Recent Queue Operations
                </h2>
                <div className="divide-y divide-slate-100 text-xs max-h-64 overflow-y-auto">
                  {liveQueue.recentOps.map((op) => (
                    <div key={op.id} className="py-2.5 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-mono font-semibold ${OP_COLOR[op.operation] || 'text-slate-700'}`}>
                          {op.operation} · {op.token}
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {new Date(op.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-slate-600 leading-snug">{op.detail}</p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
