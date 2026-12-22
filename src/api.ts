import type {
  AdminDashboardResponse,
  AdminStatusResponse,
  BookingRecord,
  EventInventory,
  LiveQueueResponse,
  OverviewResponse,
} from './types';

// Keep admin session token strictly in memory (never localStorage/sessionStorage).
let adminBearerToken: string | null = null;

export function setAdminToken(token: string | null): void {
  adminBearerToken = token;
}

export function getAdminToken(): string | null {
  return adminBearerToken;
}

const TRANSIENT_STATUSES = new Set([502, 503, 504]);

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (adminBearerToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${adminBearerToken}`);
  }

  const method = (options.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await fetch(url, { ...options, headers });
      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        if (TRANSIENT_STATUSES.has(response.status) && attempt < maxAttempts) {
          await delay(300 * attempt);
          continue;
        }
        const message =
          typeof data.error === 'string' && data.error.length > 0
            ? data.error
            : `Request failed with status ${response.status}`;
        const err = new Error(message) as Error & { status?: number; payload?: Record<string, unknown> };
        err.status = response.status;
        err.payload = data;
        throw err;
      }
      return data as T;
    } catch (err) {
      const hasStatus = typeof err === 'object' && err !== null && 'status' in err;
      if (!hasStatus && attempt < maxAttempts) {
        await delay(300 * attempt);
        continue;
      }
      throw err;
    }
  }

  throw new Error('Request failed after retries.');
}

export const api = {
  getOverview: () => apiRequest<OverviewResponse>('/api/overview'),
  getEvents: () => apiRequest<{ events: EventInventory[] }>('/api/events'),
  getLiveQueue: () => apiRequest<LiveQueueResponse>('/api/queue/live'),

  createBooking: (payload: {
    name: string;
    email: string;
    phone: string;
    eventName: string;
    eventDate: string;
    ticketQuantity: number;
    idempotencyKey: string;
  }) =>
    apiRequest<{
      booking: BookingRecord;
      waitlisted: boolean;
      duplicatePrevented?: boolean;
      availableAtBooking?: number;
      message: string;
    }>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  lookupBookings: (query: string) =>
    apiRequest<{ bookings: BookingRecord[] }>(
      `/api/bookings/lookup?query=${encodeURIComponent(query)}`
    ),

  getAdminStatus: () => apiRequest<AdminStatusResponse>('/api/admin/status'),

  setupAdmin: (username: string, password: string) =>
    apiRequest<{ token: string; username: string; message: string }>('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  loginAdmin: (username: string, password: string) =>
    apiRequest<{ token: string; username: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logoutAdmin: () =>
    apiRequest<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),

  getAdminDashboard: (search = '', status = '') => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (status.trim() && status !== 'ALL') params.set('status', status.trim());
    const qs = params.toString();
    return apiRequest<AdminDashboardResponse>(`/api/admin/dashboard${qs ? `?${qs}` : ''}`);
  },

  processNextCustomer: () =>
    apiRequest<{
      message: string;
      completedToken: string | null;
      processingBooking: BookingRecord | null;
      queue: LiveQueueResponse;
    }>('/api/admin/queue/process-next', { method: 'POST' }),

  completeCurrentCustomer: () =>
    apiRequest<{ message: string; queue: LiveQueueResponse }>('/api/admin/queue/complete-current', {
      method: 'POST',
    }),

  cancelBooking: (bookingId: string) =>
    apiRequest<{ message: string; queue: LiveQueueResponse }>(
      `/api/admin/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { method: 'POST' }
    ),

  updateInventory: (
    eventId: number,
    payload: { addTickets?: number; availableTickets?: number }
  ) =>
    apiRequest<{ message: string; events: EventInventory[] }>(
      `/api/admin/inventory/${eventId}`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
