import { useEffect, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Clock, Loader2, Ticket } from 'lucide-react';
import { api } from '../api';
import type { BookingRecord, EventInventory, LiveQueueResponse, PageId } from '../types';
import { StatusText } from './StatusText';

interface BookingViewProps {
  events: EventInventory[];
  liveQueue: LiveQueueResponse | null;
  preselectedEventName: string | null;
  onBookingCreated: () => Promise<void>;
  onNavigate: (page: PageId) => void;
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sq-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function BookingView({
  events,
  liveQueue,
  preselectedEventName,
  onBookingCreated,
  onNavigate,
}: BookingViewProps) {
  const defaultEvent =
    events.find((e) => e.eventName === preselectedEventName) || events[0] || null;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [eventName, setEventName] = useState(defaultEvent?.eventName || '');
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [eventDate, setEventDate] = useState(defaultEvent?.eventDate || '2027-01-18');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => makeIdempotencyKey());

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [confirmation, setConfirmation] = useState<{
    booking: BookingRecord;
    waitlisted: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (preselectedEventName) {
      const matched = events.find((e) => e.eventName === preselectedEventName);
      if (matched) {
        setEventName(matched.eventName);
        setEventDate(matched.eventDate);
      }
    } else if (!eventName && events.length > 0) {
      setEventName(events[0].eventName);
      setEventDate(events[0].eventDate);
    }
  }, [preselectedEventName, events, eventName]);

  const selectedEvent = events.find((e) => e.eventName === eventName) || null;
  const isWaitlist = selectedEvent ? ticketQuantity > selectedEvent.availableTickets : false;
  const estimatedWait = ((liveQueue?.size ?? 0) + 1) * (liveQueue?.avgServiceMinutes ?? 3);

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (name.trim().length < 2) {
      errors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    const cleanPhone = phone.replace(/[\s\-()+]/g, '');
    if (!/^\d{10,15}$/.test(cleanPhone)) {
      errors.phone = 'Enter a valid mobile number (10–15 digits).';
    }
    if (!eventName) {
      errors.eventName = 'Select an event or service.';
    }
    if (!Number.isInteger(ticketQuantity) || ticketQuantity < 1 || ticketQuantity > 10) {
      errors.ticketQuantity = 'Choose between 1 and 10 tickets.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      errors.eventDate = 'Choose a valid preferred date.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleEventChange = (nextEventName: string) => {
    setEventName(nextEventName);
    const matched = events.find((e) => e.eventName === nextEventName);
    if (matched) {
      setEventDate(matched.eventDate);
    }
    if (fieldErrors.eventName) {
      setFieldErrors((prev) => ({ ...prev, eventName: '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (submitting) return;
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await api.createBooking({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        eventName,
        eventDate,
        ticketQuantity,
        idempotencyKey,
      });
      setConfirmation({
        booking: res.booking,
        waitlisted: res.waitlisted,
        message: res.message,
      });
      await onBookingCreated();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit booking.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookAnother = () => {
    setConfirmation(null);
    setName('');
    setEmail('');
    setPhone('');
    setTicketQuantity(1);
    setFieldErrors({});
    setSubmitError(null);
    setIdempotencyKey(makeIdempotencyKey());
  };

  if (confirmation) {
    const b = confirmation.booking;
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-fade-up">
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 sm:px-8 py-7 text-white">
            <div className="flex items-center gap-2 text-indigo-100 text-sm font-medium mb-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{confirmation.waitlisted ? 'Added to Waiting Queue' : 'Enqueued Successfully'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">
              {confirmation.waitlisted ? 'You Are on the Waitlist' : 'Booking Received!'}
            </h1>
            <p className="mt-2 text-sm text-indigo-100">{confirmation.message}</p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Token Highlight */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-6 border-b border-dashed border-slate-300">
              <div>
                <p className="text-xs text-slate-500 font-medium">Queue Token</p>
                <p className="font-mono text-3xl font-bold text-indigo-700 mt-1 tabular-nums">
                  {b.queueToken}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Queue Position</p>
                <p className="font-display text-3xl font-bold text-slate-900 mt-1 tabular-nums">
                  #{b.queuePosition}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Estimated Wait</p>
                <p className="font-display text-3xl font-bold text-amber-700 mt-1 tabular-nums">
                  ~{b.estimatedWaitMinutes} min
                </p>
              </div>
            </div>

            {/* Ticket Details */}
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Booking ID</dt>
                <dd className="font-mono font-semibold text-slate-900 mt-0.5">{b.bookingId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Status</dt>
                <dd className="mt-0.5">
                  <StatusText status={b.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Customer Name</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{b.customerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Mobile Number</dt>
                <dd className="font-mono text-slate-900 mt-0.5">{b.customerPhone}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Event / Service</dt>
                <dd className="font-medium text-slate-900 mt-0.5">{b.eventName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tickets & Date</dt>
                <dd className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {b.ticketQuantity} ticket{b.ticketQuantity > 1 ? 's' : ''} · {b.eventDate}
                </dd>
              </div>
            </dl>

            <p className="text-xs text-slate-500 pt-2">
              Save your Booking ID (<span className="font-mono text-slate-700">{b.bookingId}</span>) or mobile number to track your turn anytime in My Bookings.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('live-queue')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                Track Live Queue
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('my-bookings')}
                className="px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
              >
                View My Bookings
              </button>
              <button
                type="button"
                onClick={handleBookAnother}
                className="px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-indigo-700 cursor-pointer"
              >
                Book another ticket
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-fade-up">
      <div className="max-w-2xl mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
          Book Tickets
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          Submit your request to enter the rear of our FIFO queue. Every customer is served strictly in arrival order.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Booking Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5"
        >
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="bk-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                Customer Name
              </label>
              <input
                id="bk-name"
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
                }}
                placeholder="e.g. Aarav Mehta"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  fieldErrors.name ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300 bg-white'
                }`}
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs text-rose-700">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label htmlFor="bk-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                Mobile Number
              </label>
              <input
                id="bk-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                }}
                placeholder="10-digit mobile number"
                className={`w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  fieldErrors.phone ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300 bg-white'
                }`}
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-xs text-rose-700">{fieldErrors.phone}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="bk-email" className="block text-sm font-medium text-slate-800 mb-1.5">
              Email Address
            </label>
            <input
              id="bk-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
              }}
              placeholder="name@example.com"
              className={`w-full px-3.5 py-2.5 rounded-lg border text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300 bg-white'
              }`}
            />
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-rose-700">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="bk-event" className="block text-sm font-medium text-slate-800 mb-1.5">
              Event or Service Name
            </label>
            <select
              id="bk-event"
              value={eventName}
              onChange={(e) => handleEventChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.eventName}>
                  {ev.eventName} ({ev.availableTickets} available — ${ev.price}/ticket)
                </option>
              ))}
            </select>
            {fieldErrors.eventName && (
              <p className="mt-1 text-xs text-rose-700">{fieldErrors.eventName}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="bk-qty" className="block text-sm font-medium text-slate-800 mb-1.5">
                Number of Tickets
              </label>
              <input
                id="bk-qty"
                type="number"
                min={1}
                max={10}
                value={ticketQuantity}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  setTicketQuantity(Number.isNaN(val) ? 1 : val);
                  if (fieldErrors.ticketQuantity) {
                    setFieldErrors((p) => ({ ...p, ticketQuantity: '' }));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {fieldErrors.ticketQuantity && (
                <p className="mt-1 text-xs text-rose-700">{fieldErrors.ticketQuantity}</p>
              )}
            </div>

            <div>
              <label htmlFor="bk-date" className="block text-sm font-medium text-slate-800 mb-1.5">
                Preferred Date
              </label>
              <input
                id="bk-date"
                type="date"
                value={eventDate}
                onChange={(e) => {
                  setEventDate(e.target.value);
                  if (fieldErrors.eventDate) {
                    setFieldErrors((p) => ({ ...p, eventDate: '' }));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-mono text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {fieldErrors.eventDate && (
                <p className="mt-1 text-xs text-rose-700">{fieldErrors.eventDate}</p>
              )}
            </div>
          </div>

          {isWaitlist && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
              Requested quantity ({ticketQuantity}) exceeds current available tickets (
              {selectedEvent?.availableTickets ?? 0}). You can still submit — you will automatically enter the waiting queue until an administrator releases additional tickets.
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting to Queue…
                </>
              ) : (
                <>
                  <Ticket className="w-4 h-4" />
                  Submit Booking
                </>
              )}
            </button>
          </div>
        </form>

        {/* Live Summary Panel */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Queue Assignment Summary
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Calculated live from the backend Circular Queue.
            </p>
          </div>

          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600">Current Queue Size</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                {liveQueue?.size ?? 0} / {liveQueue?.capacity ?? 20}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600">Your Expected Position</dt>
              <dd className="font-mono font-semibold text-indigo-700 tabular-nums">
                #{(liveQueue?.size ?? 0) + 1} (Rear)
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                Estimated Wait Time
              </dt>
              <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                ~{estimatedWait} min
              </dd>
            </div>
            {selectedEvent && (
              <>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600">Tickets Remaining</dt>
                  <dd className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {selectedEvent.availableTickets} / {selectedEvent.totalTickets}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-600">Estimated Total</dt>
                  <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                    ${selectedEvent.price * Math.max(1, ticketQuantity)}
                  </dd>
                </div>
              </>
            )}
          </dl>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 mb-2">How FIFO protects your spot</h3>
            <ol className="text-xs text-slate-600 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li>Your request is validated and assigned a unique <span className="font-mono text-slate-800">SQ###</span> token.</li>
              <li>It is inserted at the <strong>Rear</strong> using <span className="font-mono text-slate-800">enqueue()</span>.</li>
              <li>Administrators serve only the <strong>Front</strong> customer using <span className="font-mono text-slate-800">dequeue()</span>.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
