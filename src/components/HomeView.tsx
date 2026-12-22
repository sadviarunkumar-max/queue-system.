import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import type { EventInventory, LiveQueueResponse, OverviewResponse, PageId } from '../types';
import { ImageWithFallback } from './ImageWithFallback';
import { QueueVisualizer } from './QueueVisualizer';

interface HomeViewProps {
  overview: OverviewResponse | null;
  liveQueue: LiveQueueResponse | null;
  loading: boolean;
  onNavigate: (page: PageId) => void;
  onBookEvent: (event: EventInventory) => void;
}

export function HomeView({
  overview,
  liveQueue,
  loading,
  onNavigate,
  onBookEvent,
}: HomeViewProps) {
  return (
    <div className="animate-fade-up">
      {/* Split Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/40 to-purple-50/50 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Content */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-indigo-600 mb-3">
                First In, First Out Ticket Admission
              </p>
              <h1
                className="font-display font-bold tracking-tight text-slate-900 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)',
                  textWrap: 'balance',
                }}
              >
                Your Ticket, Your Turn!
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Book your tickets easily through our smart FIFO queue management system. Every request receives a unique queue token, live position tracking, and fair sequential admission backed by SQLite persistence.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  Book Now
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('live-queue')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-white text-slate-900 border border-slate-300 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
                >
                  View Live Queue
                </button>
              </div>
            </div>

            {/* Right Visual Anchor */}
            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] sm:min-h-[340px] lg:min-h-[390px] rounded-2xl overflow-hidden border border-slate-200/80 bg-white">
                <ImageWithFallback
                  src="/src/assets/images/hero_smart_ticketing_1797960597010.jpg"
                  alt="Modern digital ticket booking lobby and admission lounge"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width 4-Column KPI Strip */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="py-7 px-2 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Total Tickets Available</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {loading && !overview ? '—' : overview?.totalTicketsAvailable ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                of {overview?.totalTicketsCapacity ?? 100} total capacity
              </p>
            </div>
            <div className="py-7 px-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Customers Waiting</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-amber-700 tabular-nums">
                {loading && !overview ? '—' : overview?.customersWaiting ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview?.servingToken ? `Now serving ${overview.servingToken}` : 'Counter ready'}
              </p>
            </div>
            <div className="py-7 px-2 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Tickets Booked</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-indigo-700 tabular-nums">
                {loading && !overview ? '—' : overview?.ticketsBooked ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500 tabular-nums">
                {overview?.completedBookings ?? 0} confirmed orders
              </p>
            </div>
            <div className="py-7 px-4 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Avg. Wait Per Turn</p>
              <p className="mt-1.5 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {overview?.avgServiceMinutes ?? 3} min
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Strict FIFO processing order
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Beginner-Friendly How a Queue Works (FIFO) */}
      <section className="bg-slate-50 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
                How a Queue Works (FIFO)
              </h2>
              <p className="mt-1.5 text-sm sm:text-base text-slate-600">
                New to Data Structures? Think of a normal ticket line: First In, First Out.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('queue-lab')}
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
            >
              Try the Interactive Queue Lab →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
              <p className="font-mono text-xs font-semibold text-indigo-600">01 · Enqueue</p>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Join at the Back (Rear)
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                When you book a ticket, your request is placed at the very end of the line so earlier bookings keep their fair spot.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
              <p className="font-mono text-xs font-semibold text-amber-700">02 · Peek</p>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Wait in Arrival Order
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                We peek at the first person in line to check tickets and show live positions without removing anyone early.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-2">
              <p className="font-mono text-xs font-semibold text-emerald-700">03 · Dequeue</p>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Served at the Front
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                When your turn arrives, you leave from the Front of the line and your booking is processed first.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Events Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Upcoming Events
            </h2>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">
              Select an event to reserve your spot in the FIFO admission queue.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('my-bookings')}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer whitespace-nowrap"
          >
            Lookup existing booking →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {(overview?.events || []).map((ev) => {
            const soldOut = ev.availableTickets === 0;
            return (
              <article
                key={ev.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                  <ImageWithFallback
                    src={ev.imagePath}
                    alt={ev.eventName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <span>{ev.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">${ev.price} / ticket</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">
                    {ev.eventName}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                    {ev.description}
                  </p>
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="tabular-nums">{ev.eventDate}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{ev.venue}</span>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-3">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        soldOut ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {soldOut ? 'Waitlist open' : `${ev.availableTickets} left`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onBookEvent(ev)}
                      className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {soldOut ? 'Join Waitlist' : 'Book Event'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Compact Live Queue Snapshot */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                Live Queue Snapshot
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Real-time view of customers currently being served and waiting in FIFO order.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('queue-lab')}
                className="text-sm font-medium text-slate-600 hover:text-indigo-600 cursor-pointer whitespace-nowrap"
              >
                Explore Queue Lab
              </button>
              <button
                type="button"
                onClick={() => onNavigate('live-queue')}
                className="px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Full Queue View
              </button>
            </div>
          </div>

          {liveQueue ? (
            <QueueVisualizer queue={liveQueue} showRingBuffer compact />
          ) : (
            <div className="h-36 flex items-center justify-center text-sm text-slate-500">
              Loading live queue state…
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
