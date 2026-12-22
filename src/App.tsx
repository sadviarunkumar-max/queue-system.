/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { api } from './api';
import { AdminView } from './components/AdminView';
import { BookingView } from './components/BookingView';
import { HomeView } from './components/HomeView';
import { LiveQueueView } from './components/LiveQueueView';
import { MyBookingsView } from './components/MyBookingsView';
import { Navbar } from './components/Navbar';
import { QueueLabView } from './components/QueueLabView';
import type { EventInventory, LiveQueueResponse, OverviewResponse, PageId } from './types';

interface ToastMessage {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>('home');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [liveQueue, setLiveQueue] = useState<LiveQueueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [preselectedEventName, setPreselectedEventName] = useState<string | null>(null);
  const [isAdminAuthed, setIsAdminAuthed] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const isFetchingRef = useRef(false);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, kind, text });
    window.setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4500);
  }, []);

  const fetchAll = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [ovResult, lqResult] = await Promise.allSettled([
        api.getOverview(),
        api.getLiveQueue(),
      ]);
      let updated = false;
      if (ovResult.status === 'fulfilled') {
        setOverview(ovResult.value);
        updated = true;
      }
      if (lqResult.status === 'fulfilled') {
        setLiveQueue(lqResult.value);
        updated = true;
      }
      if (updated) {
        setLastUpdated(new Date());
      }
      if (ovResult.status === 'rejected' && lqResult.status === 'rejected') {
        console.warn('Temporary issue syncing queue state; retrying automatically.');
      }
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Live polling for queue updates without page reloads
  useEffect(() => {
    if (!autoRefresh) return;
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void fetchAll();
    }, 5000);
    return () => window.clearInterval(intervalId);
  }, [autoRefresh, fetchAll]);

  const handleBookEvent = (event: EventInventory) => {
    setPreselectedEventName(event.eventName);
    setActivePage('booking');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthChange = useCallback((authenticated: boolean) => {
    setIsAdminAuthed(authenticated);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activePage={activePage}
        onNavigate={setActivePage}
        isAdminAuthed={isAdminAuthed}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md animate-fade-up" role="status">
          <div
            className={`flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${
              toast.kind === 'success'
                ? 'bg-white border-emerald-200 text-emerald-900'
                : 'bg-white border-rose-200 text-rose-900'
            }`}
          >
            {toast.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
            )}
            <span className="leading-snug">{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activePage === 'home' && (
          <HomeView
            overview={overview}
            liveQueue={liveQueue}
            loading={loading}
            onNavigate={setActivePage}
            onBookEvent={handleBookEvent}
          />
        )}

        {activePage === 'booking' && (
          <BookingView
            events={overview?.events || []}
            liveQueue={liveQueue}
            preselectedEventName={preselectedEventName}
            onBookingCreated={fetchAll}
            onNavigate={setActivePage}
          />
        )}

        {activePage === 'live-queue' && (
          <LiveQueueView
            liveQueue={liveQueue}
            autoRefresh={autoRefresh}
            onToggleAutoRefresh={() => setAutoRefresh((prev) => !prev)}
            onManualRefresh={fetchAll}
            lastUpdated={lastUpdated}
          />
        )}

        {activePage === 'my-bookings' && <MyBookingsView />}

        {activePage === 'queue-lab' && <QueueLabView />}

        {activePage === 'admin' && (
          <AdminView
            onAuthChange={handleAuthChange}
            onDataMutated={fetchAll}
            notify={notify}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-slate-800">SMART QUEUE</span>
            <span aria-hidden="true">·</span>
            <span>Queue-Based Ticket Booking &amp; FIFO Management System</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePage('booking')}
              className="hover:text-indigo-600 cursor-pointer"
            >
              Book Tickets
            </button>
            <button
              type="button"
              onClick={() => setActivePage('live-queue')}
              className="hover:text-indigo-600 cursor-pointer"
            >
              Live Queue
            </button>
            <button
              type="button"
              onClick={() => setActivePage('queue-lab')}
              className="hover:text-indigo-600 cursor-pointer"
            >
              Queue Lab
            </button>
            <button
              type="button"
              onClick={() => setActivePage('admin')}
              className="hover:text-indigo-600 cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
