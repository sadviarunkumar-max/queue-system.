import express, { type Request, type Response, type NextFunction } from 'express';
import {
  AVG_SERVICE_MINUTES,
  SmartQueueStore,
  hashPassword,
  safeCompareStrings,
  verifyPassword,
} from './database.ts';
import type { LiveQueueResponse, OverviewResponse } from './types.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\d{10,15}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

interface AuthedRequest extends Request {
  adminUsername?: string;
  bearerToken?: string;
}

function buildLiveQueueSnapshot(store: SmartQueueStore): LiveQueueResponse {
  const serving = store.getCurrentServing();
  const waiting = store.queue.displayQueue();
  const nextCustomer = store.queue.peek();

  const recentlyConfirmed = store.getAllBookings('', 'CONFIRMED').slice(0, 6);
  const recentlyCancelled = store.getAllBookings('', 'CANCELLED').slice(0, 5);
  const recentOps = store.getRecentOperations(12);

  return {
    serving,
    nextCustomer,
    waiting,
    recentlyConfirmed,
    recentlyCancelled,
    ringBuffer: store.queue.getInternalSlots(),
    frontIndex: store.queue.getFrontIndex(),
    rearIndex: store.queue.getRearIndex(),
    size: store.queue.getQueueSize(),
    capacity: store.queue.getCapacity(),
    isEmpty: store.queue.isEmpty(),
    isFull: store.queue.isFull(),
    estimatedWaitMinutes: waiting.length * AVG_SERVICE_MINUTES,
    avgServiceMinutes: AVG_SERVICE_MINUTES,
    recentOps,
  };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export function createApiRouter(store: SmartQueueStore): express.Router {
  const router = express.Router();

  const getEnvAdminPassword = (): string => (process.env.ADMIN_PASSWORD || '').trim();
  const getEnvAdminUsername = (): string => (process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';

  const requireAdmin = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    store.pruneExpiredSessions();
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Administrator authentication required.' });
      return;
    }
    const username = store.verifyAdminSession(token);
    if (!username) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    req.adminUsername = username;
    req.bearerToken = token;
    next();
  };

  // --- Health Check ---
  router.get('/health', (_req: Request, res: Response) => {
    res.json({ ok: true, queueSize: store.queue.getQueueSize() });
  });

  // --- Public Overview & Events ---
  router.get('/overview', (_req: Request, res: Response) => {
    try {
      const events = store.getEvents();
      const totalTicketsCapacity = events.reduce((acc, e) => acc + e.totalTickets, 0);
      const totalTicketsAvailable = events.reduce((acc, e) => acc + e.availableTickets, 0);
      const ticketsBooked = Math.max(0, totalTicketsCapacity - totalTicketsAvailable);
      const completedRow = store.db
        .prepare("SELECT COUNT(*) AS count FROM bookings WHERE status = 'CONFIRMED'")
        .get() as { count: number };
      const serving = store.getCurrentServing();

      const payload: OverviewResponse = {
        totalTicketsAvailable,
        totalTicketsCapacity,
        ticketsBooked,
        customersWaiting: store.queue.getQueueSize(),
        completedBookings: completedRow.count,
        avgServiceMinutes: AVG_SERVICE_MINUTES,
        servingToken: serving ? serving.queueToken : null,
        events,
      };
      res.json(payload);
    } catch (err) {
      console.error('Overview endpoint error:', err);
      res.status(500).json({ error: 'Unable to load queue overview right now.' });
    }
  });

  router.get('/events', (_req: Request, res: Response) => {
    try {
      res.json({ events: store.getEvents() });
    } catch (err) {
      console.error('Events endpoint error:', err);
      res.status(500).json({ error: 'Unable to load events right now.' });
    }
  });

  // --- Public Live Queue ---
  router.get('/queue/live', (_req: Request, res: Response) => {
    try {
      res.json(buildLiveQueueSnapshot(store));
    } catch (err) {
      console.error('Live queue endpoint error:', err);
      res.status(500).json({ error: 'Unable to load live queue state right now.' });
    }
  });

  // --- Public Ticket Booking (Enqueue into FIFO Circular Queue) ---
  router.post('/bookings', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/[\s\-()+]/g, '') : '';
    const eventName = typeof body.eventName === 'string' ? body.eventName.trim() : '';
    const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
    const rawQty = Number(body.ticketQuantity);
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length >= 8
        ? body.idempotencyKey.trim().slice(0, 128)
        : null;

    if (name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Please enter a valid customer name (2–80 characters).' });
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!PHONE_REGEX.test(rawPhone)) {
      res.status(400).json({ error: 'Please enter a valid mobile number (10–15 digits).' });
      return;
    }
    if (!Number.isInteger(rawQty) || rawQty < 1 || rawQty > 10) {
      res.status(400).json({ error: 'Ticket quantity must be a whole number between 1 and 10.' });
      return;
    }
    if (!DATE_REGEX.test(eventDate)) {
      res.status(400).json({ error: 'Please choose a valid preferred date.' });
      return;
    }

    const eventRow = store.db
      .prepare('SELECT * FROM ticket_inventory WHERE event_name = ?')
      .get(eventName) as {
      id: number;
      event_name: string;
      available_tickets: number;
      total_tickets: number;
    } | undefined;

    if (!eventRow) {
      res.status(400).json({ error: 'Selected event was not found. Please pick an available event.' });
      return;
    }

    // Duplicate submission check (idempotency key)
    if (idempotencyKey) {
      const existingByKey = store.db
        .prepare('SELECT booking_id FROM bookings WHERE idempotency_key = ?')
        .get(idempotencyKey) as { booking_id: string } | undefined;
      if (existingByKey) {
        const existing = store.getBookingByBookingId(existingByKey.booking_id);
        if (existing) {
          res.status(200).json({
            booking: existing,
            duplicatePrevented: true,
            waitlisted: eventRow.available_tickets < rawQty,
            message: 'Your booking was already received. Showing your existing token.',
          });
          return;
        }
      }
    }

    // Duplicate submission guard: same phone + event + date already active in last 2 minutes
    const recentDup = store.db
      .prepare(`
        SELECT b.booking_id
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        WHERE c.phone = ? AND b.event_name = ? AND b.event_date = ?
          AND b.status IN ('WAITING', 'PROCESSING')
          AND b.created_at >= ?
        LIMIT 1
      `)
      .get(rawPhone, eventName, eventDate, new Date(Date.now() - 2 * 60_000).toISOString()) as
      | { booking_id: string }
      | undefined;

    if (recentDup) {
      res.status(409).json({
        error: `A booking for this mobile number and event is already active in the queue (${recentDup.booking_id}). Check "My Bookings" to view your token.`,
      });
      return;
    }

    if (store.queue.isFull()) {
      res.status(429).json({
        error: `Queue capacity reached (${store.queue.getCapacity()} waiting). Please try again after the next customer is processed.`,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const bookingId = store.getNextBookingId();
    const queueToken = store.getNextToken();
    const queuePosition = store.queue.getQueueSize() + 1;
    const waitlisted = eventRow.available_tickets < rawQty;

    try {
      store.db.exec('BEGIN TRANSACTION;');

      // Reuse existing customer record with same email+phone if present
      let customerId: number;
      const existingCustomer = store.db
        .prepare('SELECT id FROM customers WHERE email = ? AND phone = ? LIMIT 1')
        .get(email, rawPhone) as { id: number } | undefined;

      if (existingCustomer) {
        customerId = existingCustomer.id;
        store.db
          .prepare('UPDATE customers SET name = ? WHERE id = ?')
          .run(name, customerId);
      } else {
        const custRes = store.db
          .prepare('INSERT INTO customers (name, email, phone, created_at) VALUES (?, ?, ?, ?)')
          .run(name, email, rawPhone, nowIso);
        customerId = Number(custRes.lastInsertRowid);
      }

      store.db
        .prepare(`
          INSERT INTO bookings (
            booking_id, customer_id, event_name, event_date, ticket_quantity,
            queue_token, queue_position, status, idempotency_key, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'WAITING', ?, ?, ?)
        `)
        .run(
          bookingId,
          customerId,
          eventName,
          eventDate,
          rawQty,
          queueToken,
          queuePosition,
          idempotencyKey,
          nowIso,
          nowIso
        );

      store.logOperation(
        'ENQUEUE',
        queueToken,
        waitlisted
          ? `${name} entered waiting queue at position ${queuePosition} (awaiting ${rawQty} tickets to be released).`
          : `${name} joined queue rear at position ${queuePosition} for ${rawQty} ticket${rawQty > 1 ? 's' : ''} (${eventName}).`,
        nowIso
      );

      store.db.exec('COMMIT;');
    } catch (err) {
      store.db.exec('ROLLBACK;');
      console.error('Booking insert error:', err);
      res.status(500).json({ error: 'Unable to save booking. Please try again.' });
      return;
    }

    // ENQUEUE into the in-memory Circular Queue structure (strictly FIFO)
    store.queue.enqueue({
      bookingId,
      queueToken,
      customerName: name,
      eventName,
      ticketQuantity: rawQty,
      eventDate,
      queuePosition,
      status: 'WAITING',
      estimatedWaitMinutes: queuePosition * AVG_SERVICE_MINUTES,
      createdAt: nowIso,
    });

    const createdBooking = store.getBookingByBookingId(bookingId);
    res.status(201).json({
      booking: createdBooking,
      waitlisted,
      availableAtBooking: eventRow.available_tickets,
      message: waitlisted
        ? `Current tickets are lower than ${rawQty}, so you have been placed in the waiting queue as ${queueToken}.`
        : `Booking confirmed in queue! Your FIFO token is ${queueToken}.`,
    });
  });

  // --- Public Booking Lookup (My Bookings) ---
  router.get('/bookings/lookup', (req: Request, res: Response) => {
    const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
    if (query.length < 3) {
      res.status(400).json({ error: 'Enter a Booking ID (e.g. BK-2027-1004) or mobile number to search.' });
      return;
    }
    const cleanPhone = query.replace(/[\s\-()+]/g, '');

    const rows = store.db
      .prepare(`
        SELECT b.id, b.booking_id, b.customer_id, c.name AS customer_name,
               c.email AS customer_email, c.phone AS customer_phone,
               b.event_name, b.event_date, b.ticket_quantity, b.queue_token,
               b.queue_position, b.status, b.created_at, b.updated_at
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        WHERE UPPER(b.booking_id) = UPPER(?)
           OR UPPER(b.queue_token) = UPPER(?)
           OR c.phone = ?
        ORDER BY b.id DESC
        LIMIT 20
      `)
      .all(query, query, cleanPhone) as Array<Parameters<SmartQueueStore['mapBookingRow']>[0]>;

    res.json({
      bookings: rows.map((r) => store.mapBookingRow(r)),
    });
  });

  // --- Admin Auth Status / Setup / Login / Logout ---
  router.get('/admin/status', (req: Request, res: Response) => {
    store.pruneExpiredSessions();
    const envPassword = getEnvAdminPassword();
    const hasDbAdmin = store.hasAdminAccount();
    const token = extractBearerToken(req);
    const username = token ? store.verifyAdminSession(token) : null;

    res.json({
      needsSetup: !envPassword && !hasDbAdmin,
      envOverride: Boolean(envPassword),
      authenticated: Boolean(username),
      username,
    });
  });

  router.post('/admin/setup', (req: Request, res: Response) => {
    const envPassword = getEnvAdminPassword();
    if (envPassword || store.hasAdminAccount()) {
      res.status(403).json({ error: 'Administrator account is already configured.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (username.length < 3 || username.length > 32 || !/^[a-zA-Z0-9_.-]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–32 characters (letters, numbers, _, ., -).' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const passwordHash = hashPassword(password);
    try {
      store.db
        .prepare('INSERT INTO admins (username, password_hash, created_at) VALUES (?, ?, ?)')
        .run(username, passwordHash, new Date().toISOString());
    } catch {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }

    const token = store.createAdminSession(username);
    res.status(201).json({
      token,
      username,
      message: 'Administrator account created and signed in.',
    });
  });

  router.post('/admin/login', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const username = typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const envPassword = getEnvAdminPassword();
    if (envPassword) {
      const envUser = getEnvAdminUsername();
      if (!safeCompareStrings(username, envUser) || !safeCompareStrings(password, envPassword)) {
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      const token = store.createAdminSession(envUser);
      res.json({ token, username: envUser });
      return;
    }

    const adminRow = store.db
      .prepare('SELECT username, password_hash FROM admins WHERE LOWER(username) = LOWER(?) LIMIT 1')
      .get(username) as { username: string; password_hash: string } | undefined;

    if (!adminRow || !verifyPassword(password, adminRow.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator username or password.' });
      return;
    }

    const token = store.createAdminSession(adminRow.username);
    res.json({ token, username: adminRow.username });
  });

  router.post('/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      store.deleteAdminSession(token);
    }
    res.json({ ok: true });
  });

  // --- Protected Admin Routes ---
  router.get('/admin/dashboard', requireAdmin, (req: AuthedRequest, res: Response) => {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    const events = store.getEvents();
    const bookings = store.getAllBookings(search, status);
    const customers = store.getAllCustomers();

    const totalTickets = events.reduce((acc, e) => acc + e.totalTickets, 0);
    const availableTickets = events.reduce((acc, e) => acc + e.availableTickets, 0);

    const statusCounts = store.db
      .prepare('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status')
      .all() as Array<{ status: string; count: number }>;

    const countMap = new Map(statusCounts.map((s) => [s.status, s.count]));
    const totalBookings = statusCounts.reduce((acc, s) => acc + s.count, 0);

    res.json({
      stats: {
        totalCustomers: customers.length,
        totalBookings,
        waitingCustomers: store.queue.getQueueSize(),
        processingCustomers: countMap.get('PROCESSING') || 0,
        completedBookings: countMap.get('CONFIRMED') || 0,
        cancelledBookings: countMap.get('CANCELLED') || 0,
        availableTickets,
        totalTickets,
        bookedTickets: Math.max(0, totalTickets - availableTickets),
      },
      bookings,
      customers,
      events,
      queue: buildLiveQueueSnapshot(store),
    });
  });

  router.post('/admin/queue/process-next', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const nowIso = new Date().toISOString();
    const currentServing = store.getCurrentServing();
    const peekNext = store.queue.peek();

    let completedToken: string | null = null;

    // Check if the next waiting customer has enough available tickets BEFORE dequeuing
    if (peekNext) {
      const eventInv = store.db
        .prepare('SELECT id, available_tickets FROM ticket_inventory WHERE event_name = ?')
        .get(peekNext.eventName) as { id: number; available_tickets: number } | undefined;

      if (!eventInv || eventInv.available_tickets < peekNext.ticketQuantity) {
        // Complete any currently serving customer first if desired? No—keep atomic FIFO behavior clear
        if (currentServing) {
          store.db
            .prepare("UPDATE bookings SET status = 'CONFIRMED', queue_position = 0, updated_at = ? WHERE booking_id = ?")
            .run(nowIso, currentServing.bookingId);
          store.logOperation(
            'CONFIRM',
            currentServing.queueToken,
            `${currentServing.customerName} completed and confirmed (${currentServing.ticketQuantity} tickets).`,
            nowIso
          );
          completedToken = currentServing.queueToken;
        }
        res.status(409).json({
          error: `Insufficient tickets for front customer ${peekNext.queueToken} (${peekNext.customerName}) — needs ${peekNext.ticketQuantity} ticket(s) for ${peekNext.eventName}, only ${eventInv?.available_tickets ?? 0} available. Add tickets in Inventory to proceed in strict FIFO order.`,
          completedToken,
          queue: buildLiveQueueSnapshot(store),
        });
        return;
      }
    }

    if (!currentServing && !peekNext) {
      res.status(400).json({
        error: 'The waiting queue is empty. No customers to process.',
        queue: buildLiveQueueSnapshot(store),
      });
      return;
    }

    let nextBookingId: string | null = null;
    let nextToken: string | null = null;

    try {
      store.db.exec('BEGIN TRANSACTION;');

      if (currentServing) {
        store.db
          .prepare("UPDATE bookings SET status = 'CONFIRMED', queue_position = 0, updated_at = ? WHERE booking_id = ?")
          .run(nowIso, currentServing.bookingId);
        store.logOperation(
          'CONFIRM',
          currentServing.queueToken,
          `${currentServing.customerName} booking finalized as CONFIRMED.`,
          nowIso
        );
        completedToken = currentServing.queueToken;
      }

      if (peekNext) {
        // Perform DEQUEUE from the front of the Circular Queue (FIFO)
        const dequeued = store.queue.dequeue();
        if (dequeued) {
          nextBookingId = dequeued.bookingId;
          nextToken = dequeued.queueToken;

          const updateInv = store.db
            .prepare(
              'UPDATE ticket_inventory SET available_tickets = available_tickets - ? WHERE event_name = ? AND available_tickets >= ?'
            )
            .run(dequeued.ticketQuantity, dequeued.eventName, dequeued.ticketQuantity);

          if (updateInv.changes === 0) {
            throw new Error('Ticket inventory check failed during dequeue.');
          }

          store.db
            .prepare("UPDATE bookings SET status = 'PROCESSING', queue_position = 0, updated_at = ? WHERE booking_id = ?")
            .run(nowIso, dequeued.bookingId);

          store.logOperation(
            'DEQUEUE',
            dequeued.queueToken,
            `Dequeued front customer ${dequeued.customerName} (${dequeued.ticketQuantity} ticket${dequeued.ticketQuantity > 1 ? 's' : ''}) for service.`,
            nowIso
          );
        }
      }

      store.syncQueuePositionsToDb();
      store.db.exec('COMMIT;');
    } catch (err) {
      store.db.exec('ROLLBACK;');
      store.rebuildQueueFromDatabase();
      console.error('Process next error:', err);
      res.status(500).json({ error: 'Failed to process next customer. Queue restored.' });
      return;
    }

    const messageParts: string[] = [];
    if (completedToken) messageParts.push(`${completedToken} marked CONFIRMED`);
    if (nextToken) messageParts.push(`${nextToken} dequeued and now PROCESSING`);

    res.json({
      message: `${messageParts.join(' · ')}.`,
      completedToken,
      processingBooking: nextBookingId ? store.getBookingByBookingId(nextBookingId) : null,
      queue: buildLiveQueueSnapshot(store),
    });
  });

  router.post('/admin/queue/complete-current', requireAdmin, (_req: AuthedRequest, res: Response) => {
    const currentServing = store.getCurrentServing();
    if (!currentServing) {
      res.status(400).json({ error: 'No customer is currently being served.' });
      return;
    }
    const nowIso = new Date().toISOString();
    store.db
      .prepare("UPDATE bookings SET status = 'CONFIRMED', queue_position = 0, updated_at = ? WHERE booking_id = ?")
      .run(nowIso, currentServing.bookingId);
    store.logOperation(
      'CONFIRM',
      currentServing.queueToken,
      `${currentServing.customerName} booking completed and confirmed.`,
      nowIso
    );

    res.json({
      message: `${currentServing.queueToken} (${currentServing.customerName}) is now CONFIRMED.`,
      queue: buildLiveQueueSnapshot(store),
    });
  });

  router.post('/admin/bookings/:bookingId/cancel', requireAdmin, (req: AuthedRequest, res: Response) => {
    const bookingId = String(req.params.bookingId || '').trim();
    const booking = store.getBookingByBookingId(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.status === 'CANCELLED') {
      res.status(400).json({ error: 'This booking is already cancelled.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const shouldRestoreTickets = booking.status === 'PROCESSING' || booking.status === 'CONFIRMED';

    try {
      store.db.exec('BEGIN TRANSACTION;');

      store.db
        .prepare("UPDATE bookings SET status = 'CANCELLED', queue_position = 0, updated_at = ? WHERE booking_id = ?")
        .run(nowIso, booking.bookingId);

      if (shouldRestoreTickets) {
        store.db
          .prepare('UPDATE ticket_inventory SET available_tickets = available_tickets + ? WHERE event_name = ?')
          .run(booking.ticketQuantity, booking.eventName);
      }

      if (booking.status === 'WAITING') {
        store.queue.removeWhere((item) => item.bookingId === booking.bookingId);
        store.syncQueuePositionsToDb();
      }

      store.logOperation(
        'CANCEL',
        booking.queueToken,
        shouldRestoreTickets
          ? `${booking.customerName} cancelled (${booking.ticketQuantity} ticket${booking.ticketQuantity > 1 ? 's' : ''} returned to ${booking.eventName}).`
          : `${booking.customerName} removed from waiting queue.`,
        nowIso
      );

      store.db.exec('COMMIT;');
    } catch (err) {
      store.db.exec('ROLLBACK;');
      store.rebuildQueueFromDatabase();
      console.error('Cancel booking error:', err);
      res.status(500).json({ error: 'Failed to cancel booking.' });
      return;
    }

    res.json({
      message: shouldRestoreTickets
        ? `Booking ${booking.bookingId} cancelled and ${booking.ticketQuantity} ticket(s) restored.`
        : `Booking ${booking.bookingId} cancelled and removed from the waiting queue.`,
      queue: buildLiveQueueSnapshot(store),
    });
  });

  router.post('/admin/inventory/:eventId', requireAdmin, (req: AuthedRequest, res: Response) => {
    const eventId = Number(req.params.eventId);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }

    const row = store.db
      .prepare('SELECT * FROM ticket_inventory WHERE id = ?')
      .get(eventId) as {
      id: number;
      event_name: string;
      total_tickets: number;
      available_tickets: number;
    } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Event inventory record not found.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const bookedCount = Math.max(0, row.total_tickets - row.available_tickets);
    let newTotal = row.total_tickets;
    let newAvailable = row.available_tickets;

    if (body.addTickets !== undefined) {
      const delta = Number(body.addTickets);
      if (!Number.isInteger(delta) || delta <= 0 || delta > 500) {
        res.status(400).json({ error: 'Tickets to add must be a positive whole number (1–500).' });
        return;
      }
      newTotal = row.total_tickets + delta;
      newAvailable = row.available_tickets + delta;
    } else if (body.availableTickets !== undefined) {
      const targetAvail = Number(body.availableTickets);
      if (!Number.isInteger(targetAvail) || targetAvail < 0 || targetAvail > 2000) {
        res.status(400).json({ error: 'Available tickets must be a non-negative whole number (0–2000).' });
        return;
      }
      newAvailable = targetAvail;
      newTotal = bookedCount + targetAvail;
    } else {
      res.status(400).json({ error: 'Provide either addTickets or availableTickets.' });
      return;
    }

    store.db
      .prepare('UPDATE ticket_inventory SET total_tickets = ?, available_tickets = ? WHERE id = ?')
      .run(newTotal, newAvailable, eventId);

    store.logOperation(
      'INVENTORY',
      'TICKETS',
      `${row.event_name} inventory updated: ${newAvailable} available / ${newTotal} total.`
    );

    res.json({
      message: `Updated ${row.event_name}: ${newAvailable} available (${newTotal} total).`,
      events: store.getEvents(),
    });
  });

  return router;
}
