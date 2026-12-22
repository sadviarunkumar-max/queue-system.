import { useState } from 'react';
import { AlertCircle, Loader2, Search, Ticket } from 'lucide-react';
import { api } from '../api';
import type { BookingRecord } from '../types';
import { StatusText } from './StatusText';

export function MyBookingsView() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<BookingRecord[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setError('Enter a Booking ID (e.g. BK-2027-1004) or mobile number to search.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.lookupBookings(trimmed);
      setResults(res.bookings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search bookings.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-fade-up">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          My Bookings
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Look up your live queue position, token, and ticket status using your Booking ID, Queue Token, or Mobile Number.
        </p>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Booking ID (e.g. BK-2027-1004), Token (SQ004), or Mobile Number"
            aria-label="Search by Booking ID, Queue Token, or Mobile Number"
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search Booking'}
        </button>
      </form>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      <div className="mt-8">
        {results === null ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <Ticket className="w-8 h-8 text-slate-400 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">
              Enter your Booking ID or Mobile Number above to view your ticket.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Example sample lookup:{' '}
              <button
                type="button"
                onClick={() => setQuery('SQ004')}
                className="font-mono text-indigo-600 hover:underline cursor-pointer"
              >
                SQ004
              </button>
              {' '}·{' '}
              <button
                type="button"
                onClick={() => setQuery('BK-2027-1003')}
                className="font-mono text-indigo-600 hover:underline cursor-pointer"
              >
                BK-2027-1003
              </button>
            </p>
          </div>
        ) : results.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">No matching bookings found</p>
            <p className="text-xs text-slate-500 mt-1">
              Double-check your Booking ID, Queue Token, or 10-digit mobile number and try again.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs font-medium text-slate-500">
              Showing {results.length} matching booking{results.length > 1 ? 's' : ''}
            </p>
            {results.map((b) => (
              <article
                key={b.bookingId}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-2xl font-bold text-indigo-700 tabular-nums">
                        {b.queueToken}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">|</span>
                      <StatusText status={b.status} />
                    </div>
                    <h2 className="font-display text-lg font-semibold text-slate-900 mt-1">
                      {b.eventName}
                    </h2>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-500">Booking ID</p>
                    <p className="font-mono text-sm font-semibold text-slate-900">{b.bookingId}</p>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Customer Name</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">{b.customerName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Queue Position</dt>
                    <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {b.status === 'WAITING'
                        ? `#${b.queuePosition} (~${b.estimatedWaitMinutes}m)`
                        : b.status === 'PROCESSING'
                          ? 'At Counter'
                          : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Ticket Quantity</dt>
                    <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                      {b.ticketQuantity} ticket{b.ticketQuantity > 1 ? 's' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Preferred Date</dt>
                    <dd className="font-mono text-slate-900 mt-0.5 tabular-nums">{b.eventDate}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
