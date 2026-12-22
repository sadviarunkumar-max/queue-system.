import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  LogOut,
  Play,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { api, setAdminToken } from '../api';
import type {
  AdminDashboardResponse,
  AdminStatusResponse,
  BookingRecord,
  EventInventory,
} from '../types';
import { StatusText } from './StatusText';

interface AdminViewProps {
  onAuthChange: (authenticated: boolean, username: string | null) => void;
  onDataMutated: () => Promise<void>;
  notify: (kind: 'success' | 'error', message: string) => void;
}

type AdminTab = 'bookings' | 'customers' | 'inventory';

export function AdminView({ onAuthChange, onDataMutated, notify }: AdminViewProps) {
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  // Setup / Login form state
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard state
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [busyAction, setBusyAction] = useState(false);

  // Cancel confirmation dialog
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);

  // Inventory editing inputs keyed by event id
  const [addInputs, setAddInputs] = useState<Record<number, string>>({});
  const [setInputs, setSetInputs] = useState<Record<number, string>>({});

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const s = await api.getAdminStatus();
      setStatus(s);
      onAuthChange(s.authenticated, s.username);
    } catch {
      setStatus({
        needsSetup: false,
        envOverride: false,
        authenticated: false,
        username: null,
      });
    } finally {
      setStatusLoading(false);
    }
  }, [onAuthChange]);

  const loadDashboard = useCallback(
    async (search = searchQuery, filter = statusFilter) => {
      try {
        const data = await api.getAdminDashboard(search, filter);
        setDashboard(data);
      } catch (err) {
        const statusErr = (err as { status?: number }).status;
        if (statusErr === 401) {
          setAdminToken(null);
          setDashboard(null);
          await checkStatus();
          return;
        }
        notify('error', err instanceof Error ? err.message : 'Unable to load dashboard.');
      }
    },
    [searchQuery, statusFilter, checkStatus, notify]
  );

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    if (status?.authenticated) {
      void loadDashboard(searchQuery, statusFilter);
    }
  }, [status?.authenticated, searchQuery, statusFilter, loadDashboard]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password.length < 6) {
      setAuthError('Choose a password with at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await api.setupAdmin(username.trim(), password);
      setAdminToken(res.token);
      setPassword('');
      setConfirmPassword('');
      setStatus({
        needsSetup: false,
        envOverride: false,
        authenticated: true,
        username: res.username,
      });
      onAuthChange(true, res.username);
      notify('success', 'Admin account created and signed in.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await api.loginAdmin(username.trim(), password);
      setAdminToken(res.token);
      setPassword('');
      setStatus((prev) =>
        prev
          ? { ...prev, authenticated: true, username: res.username }
          : { needsSetup: false, envOverride: false, authenticated: true, username: res.username }
      );
      onAuthChange(true, res.username);
      notify('success', `Signed in as ${res.username}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logoutAdmin();
    } catch {
      // ignore logout transport errors
    }
    setAdminToken(null);
    setDashboard(null);
    setStatus((prev) => (prev ? { ...prev, authenticated: false, username: null } : null));
    onAuthChange(false, null);
    notify('success', 'Signed out of admin dashboard.');
  };

  const handleProcessNext = async () => {
    setBusyAction(true);
    try {
      const res = await api.processNextCustomer();
      notify('success', res.message);
      await Promise.all([loadDashboard(), onDataMutated()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not process next customer.');
      await Promise.all([loadDashboard(), onDataMutated()]);
    } finally {
      setBusyAction(false);
    }
  };

  const handleCompleteCurrent = async () => {
    setBusyAction(true);
    try {
      const res = await api.completeCurrentCustomer();
      notify('success', res.message);
      await Promise.all([loadDashboard(), onDataMutated()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not complete current booking.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyAction(true);
    try {
      const res = await api.cancelBooking(cancelTarget.bookingId);
      notify('success', res.message);
      setCancelTarget(null);
      await Promise.all([loadDashboard(), onDataMutated()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to cancel booking.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAddTickets = async (ev: EventInventory, deltaInput?: number) => {
    const delta = deltaInput ?? Number(addInputs[ev.id] || 0);
    if (!Number.isInteger(delta) || delta <= 0) {
      notify('error', 'Enter a positive whole number of tickets to add.');
      return;
    }
    setBusyAction(true);
    try {
      const res = await api.updateInventory(ev.id, { addTickets: delta });
      setAddInputs((p) => ({ ...p, [ev.id]: '' }));
      notify('success', res.message);
      await Promise.all([loadDashboard(), onDataMutated()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to add tickets.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSetAvailable = async (ev: EventInventory) => {
    const target = Number(setInputs[ev.id]);
    if (!Number.isInteger(target) || target < 0) {
      notify('error', 'Enter a non-negative whole number for available tickets.');
      return;
    }
    setBusyAction(true);
    try {
      const res = await api.updateInventory(ev.id, { availableTickets: target });
      setSetInputs((p) => ({ ...p, [ev.id]: '' }));
      notify('success', res.message);
      await Promise.all([loadDashboard(), onDataMutated()]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to update availability.');
    } finally {
      setBusyAction(false);
    }
  };

  if (statusLoading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-slate-500">
        Checking administrator session…
      </div>
    );
  }

  // First-Run Setup or Login Form
  if (!status?.authenticated) {
    const isSetup = Boolean(status?.needsSetup);
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-16 animate-fade-up">
        <div className="bg-white rounded-2xl border border-slate-200 p-7 sm:p-8">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {isSetup ? 'Set Up Admin Account' : 'Admin Login'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {isSetup
              ? 'Create the first administrator credentials for SMART QUEUE. Passwords are hashed securely on the server.'
              : 'Sign in to process the FIFO queue, manage bookings, and update ticket availability.'}
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={isSetup ? handleSetup : handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-user" className="block text-sm font-medium text-slate-800 mb-1.5">
                Username
              </label>
              <input
                id="admin-user"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-sm font-medium text-slate-800 mb-1.5">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'At least 6 characters' : 'Enter password'}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {isSetup && (
              <div>
                <label htmlFor="admin-pass-confirm" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="admin-pass-confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {authSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isSetup ? (
                'Create Admin Account'
              ) : (
                'Sign In'
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const stats = dashboard?.stats;
  const serving = dashboard?.queue.serving;
  const nextUp = dashboard?.queue.nextCustomer;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fade-up">
      {/* Header & Primary Dequeue Action */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <span className="font-semibold text-slate-900">{status.username}</span> · Manage FIFO dequeue processing, bookings, and ticket capacity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {serving && (
            <button
              type="button"
              disabled={busyAction}
              onClick={handleCompleteCurrent}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-800 text-sm font-semibold hover:bg-blue-100 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" />
              Complete {serving.queueToken}
            </button>
          )}
          <button
            type="button"
            disabled={busyAction}
            onClick={handleProcessNext}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {busyAction ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Process Next Customer
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* 5 Statistics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Customers</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats?.totalCustomers ?? '—'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-500">Total Bookings</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {stats?.totalBookings ?? '—'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-amber-700">Waiting Customers</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {stats?.waitingCustomers ?? '—'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-blue-700">Completed Bookings</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-blue-700 tabular-nums">
            {stats?.completedBookings ?? '—'}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-emerald-700">Available Tickets</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {stats?.availableTickets ?? '—'}
            <span className="text-xs font-normal text-slate-500 ml-1">
              / {stats?.totalTickets ?? 100}
            </span>
          </p>
        </div>
      </div>

      {/* Serving & Front Peek Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-5">
          <p className="text-xs font-semibold text-emerald-800">Active Counter (PROCESSING)</p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {serving
              ? `${serving.queueToken} · ${serving.customerName} (${serving.ticketQuantity} ticket${serving.ticketQuantity > 1 ? 's' : ''})`
              : 'No customer currently at counter'}
          </p>
          {serving && (
            <p className="text-xs text-slate-600 mt-0.5">{serving.eventName}</p>
          )}
        </div>

        <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-5">
          <p className="text-xs font-semibold text-amber-800">Front of Queue (PEEK Next)</p>
          <p className="mt-1 text-base font-semibold text-slate-900">
            {nextUp
              ? `${nextUp.queueToken} · ${nextUp.customerName} (${nextUp.ticketQuantity} ticket${nextUp.ticketQuantity > 1 ? 's' : ''})`
              : 'Waiting queue is empty'}
          </p>
          {nextUp && (
            <p className="text-xs text-slate-600 mt-0.5">{nextUp.eventName}</p>
          )}
        </div>
      </div>

      {/* Segmented Section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        {(
          [
            { id: 'bookings', label: 'Bookings & Queue' },
            { id: 'customers', label: 'Customers' },
            { id: 'inventory', label: 'Ticket Inventory' },
          ] as Array<{ id: AdminTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Bookings & Queue Table */}
      {activeTab === 'bookings' && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, booking ID, token, or phone"
                className="w-full pl-9 pr-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {['ALL', 'WAITING', 'PROCESSING', 'CONFIRMED', 'CANCELLED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 text-left">
                <tr>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Booking ID</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4 text-right">Qty</th>
                  <th className="py-3 px-4 text-right">Pos</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dashboard?.bookings || []).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                      No bookings match the current filter.
                    </td>
                  </tr>
                ) : (
                  (dashboard?.bookings || []).map((b) => (
                    <tr key={b.bookingId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                        {b.queueToken}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {b.bookingId}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {b.customerName}
                        </div>
                        <div className="text-xs text-slate-500 font-mono">{b.customerPhone}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 truncate max-w-[180px]">
                        {b.eventName}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-700 tabular-nums">
                        {b.ticketQuantity}
                      </td>
                      <td className="py-3 px-4 font-mono text-right text-slate-600 tabular-nums">
                        {b.status === 'WAITING' ? `#${b.queuePosition}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={b.status} compact />
                      </td>
                      <td className="py-3 px-4 text-right">
                        {b.status !== 'CANCELLED' ? (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(b)}
                            className="text-xs font-semibold text-rose-700 hover:text-rose-900 hover:underline cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Customers Directory */}
      {activeTab === 'customers' && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 text-left">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Mobile</th>
                  <th className="py-3 px-4 text-right">Bookings</th>
                  <th className="py-3 px-4 text-right">Active Tickets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dashboard?.customers || []).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {c.id}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {c.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{c.email}</td>
                    <td className="py-3 px-4 font-mono text-slate-700">{c.phone}</td>
                    <td className="py-3 px-4 font-mono text-right text-slate-700 tabular-nums">
                      {c.totalBookings ?? 0}
                    </td>
                    <td className="py-3 px-4 font-mono text-right font-semibold text-slate-900 tabular-nums">
                      {c.totalTickets ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Ticket Inventory */}
      {activeTab === 'inventory' && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {(dashboard?.events || []).map((ev) => (
            <div
              key={ev.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col gap-5"
            >
              <div>
                <p className="text-xs text-slate-500">{ev.category} · {ev.eventDate}</p>
                <h2 className="font-display text-lg font-semibold text-slate-900 mt-1">
                  {ev.eventName}
                </h2>
              </div>

              <dl className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100 text-center">
                <div>
                  <dt className="text-[11px] text-slate-500">Total</dt>
                  <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                    {ev.totalTickets}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Booked</dt>
                  <dd className="font-mono text-lg font-bold text-indigo-700 tabular-nums">
                    {ev.bookedTickets}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-slate-500">Available</dt>
                  <dd className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                    {ev.availableTickets}
                  </dd>
                </div>
              </dl>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={addInputs[ev.id] || ''}
                    onChange={(e) => setAddInputs((p) => ({ ...p, [ev.id]: e.target.value }))}
                    placeholder="Add tickets"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleAddTickets(ev)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    value={setInputs[ev.id] || ''}
                    onChange={(e) => setSetInputs((p) => ({ ...p, [ev.id]: e.target.value }))}
                    placeholder="Set available"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleSetAvailable(ev)}
                    className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Update
                  </button>
                </div>

                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => handleAddTickets(ev, 10)}
                  className="w-full py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 rounded-md transition-colors cursor-pointer"
                >
                  Quick add +10 tickets
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Confirmation Modal (No window.confirm) */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h2 id="cancel-dialog-title" className="font-display text-lg font-bold text-slate-900">
                Cancel Booking {cancelTarget.queueToken}?
              </h2>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close confirmation dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              This will cancel booking <span className="font-mono font-semibold text-slate-900">{cancelTarget.bookingId}</span> for <strong>{cancelTarget.customerName}</strong> ({cancelTarget.ticketQuantity} ticket{cancelTarget.ticketQuantity > 1 ? 's' : ''}).
              {cancelTarget.status === 'WAITING'
                ? ' They will be removed from the waiting queue and remaining positions will shift forward.'
                : ' Their reserved tickets will be returned to available inventory.'}
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {busyAction ? 'Cancelling…' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
