import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CircularQueue } from './queueManager.ts';
import type {
  BookingRecord,
  BookingStatus,
  CustomerRecord,
  EventInventory,
  QueueNodeSnapshot,
  QueueOperationLog,
} from './types.ts';

export const AVG_SERVICE_MINUTES = 3;
export const MAX_QUEUE_CAPACITY = 20;

const DB_DIR = path.resolve(process.cwd(), 'database');
const DB_PATH = path.resolve(DB_DIR, 'smart_queue.db');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expected = Buffer.from(hexHash, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function safeCompareStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn comparable time before returning false
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export class SmartQueueStore {
  public readonly db: DatabaseSync;
  public readonly queue: CircularQueue<QueueNodeSnapshot>;

  constructor() {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
    }
    this.db = new DatabaseSync(DB_PATH);
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');

    this.queue = new CircularQueue<QueueNodeSnapshot>(MAX_QUEUE_CAPACITY);

    this.initSchema();
    this.seedIfEmpty();
    this.rebuildQueueFromDatabase();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_sessions (
        token_hash TEXT PRIMARY KEY,
        admin_username TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ticket_inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        event_name TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL,
        venue TEXT NOT NULL,
        event_date TEXT NOT NULL,
        price REAL NOT NULL,
        total_tickets INTEGER NOT NULL CHECK (total_tickets >= 0),
        available_tickets INTEGER NOT NULL CHECK (available_tickets >= 0),
        image_path TEXT NOT NULL,
        description TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_id TEXT NOT NULL UNIQUE,
        customer_id INTEGER NOT NULL,
        event_name TEXT NOT NULL,
        event_date TEXT NOT NULL,
        ticket_quantity INTEGER NOT NULL CHECK (ticket_quantity > 0),
        queue_token TEXT NOT NULL UNIQUE,
        queue_position INTEGER NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('WAITING', 'PROCESSING', 'CONFIRMED', 'CANCELLED')),
        idempotency_key TEXT UNIQUE,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS queue_events_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation TEXT NOT NULL CHECK (operation IN ('ENQUEUE', 'DEQUEUE', 'CONFIRM', 'CANCEL', 'INVENTORY')),
        token TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);
      CREATE INDEX IF NOT EXISTS idx_bookings_customer ON bookings(customer_id);
      CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    `);
  }

  private seedIfEmpty(): void {
    const invCount = this.db.prepare('SELECT COUNT(*) AS count FROM ticket_inventory').get() as { count: number };
    if (invCount.count === 0) {
      const insertEvent = this.db.prepare(`
        INSERT INTO ticket_inventory (
          event_name, category, venue, event_date, price,
          total_tickets, available_tickets, image_path, description
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      // Total initial capacity across events = 100 tickets (40 + 30 + 30)
      insertEvent.run(
        'Global Tech Summit 2027',
        'Conference',
        'Grand Auditorium, Hall A',
        '2027-01-18',
        45,
        40,
        36,
        '/src/assets/images/event_tech_summit_1797960597249.jpg',
        'Keynotes on distributed systems, applied computing, and engineering leadership with reserved FIFO admission.'
      );
      insertEvent.run(
        'Philharmonic Evening Gala',
        'Concert',
        'Civic Symphony Hall',
        '2027-01-24',
        60,
        30,
        28,
        '/src/assets/images/event_symphony_hall_1797960595668.jpg',
        'An acoustic evening featuring contemporary orchestral arrangements and live chamber ensembles.'
      );
      insertEvent.run(
        'Future Design & Science Expo',
        'Exhibition',
        'North Glass Pavilion',
        '2027-02-02',
        30,
        30,
        30,
        '/src/assets/images/event_expo_pavilion_1797960598118.jpg',
        'Interactive galleries spanning industrial design, robotics demonstrations, and sustainable architecture.'
      );
    }

    const bookingCount = this.db.prepare('SELECT COUNT(*) AS count FROM bookings').get() as { count: number };
    if (bookingCount.count === 0) {
      const now = Date.now();
      const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();

      const insertCustomer = this.db.prepare(
        'INSERT INTO customers (name, email, phone, created_at) VALUES (?, ?, ?, ?)'
      );
      const insertBooking = this.db.prepare(`
        INSERT INTO bookings (
          booking_id, customer_id, event_name, event_date, ticket_quantity,
          queue_token, queue_position, status, idempotency_key, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      const seedRows: Array<{
        name: string;
        email: string;
        phone: string;
        bookingId: string;
        eventName: string;
        eventDate: string;
        qty: number;
        token: string;
        pos: number;
        status: BookingStatus;
        minsAgo: number;
      }> = [
        {
          name: 'Aarav Mehta',
          email: 'aarav.mehta@example.com',
          phone: '9876543210',
          bookingId: 'BK-2027-1001',
          eventName: 'Global Tech Summit 2027',
          eventDate: '2027-01-18',
          qty: 2,
          token: 'SQ001',
          pos: 0,
          status: 'CONFIRMED',
          minsAgo: 28,
        },
        {
          name: 'Priya Nair',
          email: 'priya.nair@example.com',
          phone: '9876543211',
          bookingId: 'BK-2027-1002',
          eventName: 'Philharmonic Evening Gala',
          eventDate: '2027-01-24',
          qty: 2,
          token: 'SQ002',
          pos: 0,
          status: 'CONFIRMED',
          minsAgo: 22,
        },
        {
          name: 'Rohan Sharma',
          email: 'rohan.sharma@example.com',
          phone: '9876543212',
          bookingId: 'BK-2027-1003',
          eventName: 'Global Tech Summit 2027',
          eventDate: '2027-01-18',
          qty: 2,
          token: 'SQ003',
          pos: 0,
          status: 'PROCESSING',
          minsAgo: 16,
        },
        {
          name: 'Ananya Verma',
          email: 'ananya.verma@example.com',
          phone: '9876543213',
          bookingId: 'BK-2027-1004',
          eventName: 'Future Design & Science Expo',
          eventDate: '2027-02-02',
          qty: 3,
          token: 'SQ004',
          pos: 1,
          status: 'WAITING',
          minsAgo: 11,
        },
        {
          name: 'Karthik Iyer',
          email: 'karthik.iyer@example.com',
          phone: '9876543214',
          bookingId: 'BK-2027-1005',
          eventName: 'Global Tech Summit 2027',
          eventDate: '2027-01-18',
          qty: 1,
          token: 'SQ005',
          pos: 2,
          status: 'WAITING',
          minsAgo: 7,
        },
        {
          name: 'Sneha Kulkarni',
          email: 'sneha.kulkarni@example.com',
          phone: '9876543215',
          bookingId: 'BK-2027-1006',
          eventName: 'Philharmonic Evening Gala',
          eventDate: '2027-01-24',
          qty: 2,
          token: 'SQ006',
          pos: 3,
          status: 'WAITING',
          minsAgo: 3,
        },
      ];

      for (const row of seedRows) {
        const ts = iso(row.minsAgo);
        const custRes = insertCustomer.run(row.name, row.email, row.phone, ts);
        insertBooking.run(
          row.bookingId,
          Number(custRes.lastInsertRowid),
          row.eventName,
          row.eventDate,
          row.qty,
          row.token,
          row.pos,
          row.status,
          `seed-${row.token}`,
          ts,
          ts
        );
      }

      this.logOperation('CONFIRM', 'SQ001', 'Aarav Mehta confirmed for 2 tickets (Global Tech Summit 2027).', iso(25));
      this.logOperation('CONFIRM', 'SQ002', 'Priya Nair confirmed for 2 tickets (Philharmonic Evening Gala).', iso(19));
      this.logOperation('DEQUEUE', 'SQ003', 'Rohan Sharma moved to service counter (PROCESSING).', iso(14));
      this.logOperation('ENQUEUE', 'SQ004', 'Ananya Verma joined rear at queue position 1.', iso(11));
      this.logOperation('ENQUEUE', 'SQ005', 'Karthik Iyer joined rear at queue position 2.', iso(7));
      this.logOperation('ENQUEUE', 'SQ006', 'Sneha Kulkarni joined rear at queue position 3.', iso(3));
    }
  }

  public logOperation(
    operation: QueueOperationLog['operation'],
    token: string,
    detail: string,
    timestamp?: string
  ): void {
    const ts = timestamp || new Date().toISOString();
    this.db
      .prepare('INSERT INTO queue_events_log (operation, token, detail, created_at) VALUES (?, ?, ?, ?)')
      .run(operation, token, detail, ts);
  }

  public rebuildQueueFromDatabase(): void {
    this.queue.clear();
    const rows = this.db
      .prepare(`
        SELECT b.booking_id, b.queue_token, c.name AS customer_name, b.event_name,
               b.ticket_quantity, b.event_date, b.status, b.created_at
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        WHERE b.status = 'WAITING'
        ORDER BY b.id ASC
      `)
      .all() as Array<{
      booking_id: string;
      queue_token: string;
      customer_name: string;
      event_name: string;
      ticket_quantity: number;
      event_date: string;
      status: BookingStatus;
      created_at: string;
    }>;

    let pos = 1;
    const updatePos = this.db.prepare('UPDATE bookings SET queue_position = ? WHERE booking_id = ?');
    for (const row of rows) {
      if (this.queue.isFull()) break;
      const node: QueueNodeSnapshot = {
        bookingId: row.booking_id,
        queueToken: row.queue_token,
        customerName: row.customer_name,
        eventName: row.event_name,
        ticketQuantity: row.ticket_quantity,
        eventDate: row.event_date,
        queuePosition: pos,
        status: row.status,
        estimatedWaitMinutes: pos * AVG_SERVICE_MINUTES,
        createdAt: row.created_at,
      };
      this.queue.enqueue(node);
      updatePos.run(pos, row.booking_id);
      pos += 1;
    }
  }

  public syncQueuePositionsToDb(): void {
    const items = this.queue.displayQueue();
    const updatePos = this.db.prepare('UPDATE bookings SET queue_position = ? WHERE booking_id = ?');
    for (let i = 0; i < items.length; i += 1) {
      const pos = i + 1;
      items[i].queuePosition = pos;
      items[i].estimatedWaitMinutes = pos * AVG_SERVICE_MINUTES;
      updatePos.run(pos, items[i].bookingId);
    }
  }

  public getNextToken(): string {
    const row = this.db
      .prepare('SELECT MAX(CAST(SUBSTR(queue_token, 3) AS INTEGER)) AS max_num FROM bookings')
      .get() as { max_num: number | null };
    const next = (row.max_num ?? 0) + 1;
    return `SQ${String(next).padStart(3, '0')}`;
  }

  public getNextBookingId(): string {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM bookings')
      .get() as { count: number };
    const seq = 1001 + row.count;
    const randSuffix = crypto.randomInt(10, 99);
    return `BK-2027-${seq}${randSuffix}`;
  }

  public mapEventRow(row: {
    id: number;
    event_name: string;
    category: string;
    venue: string;
    event_date: string;
    price: number;
    total_tickets: number;
    available_tickets: number;
    image_path: string;
    description: string;
  }): EventInventory {
    return {
      id: row.id,
      eventName: row.event_name,
      category: row.category,
      venue: row.venue,
      eventDate: row.event_date,
      price: row.price,
      totalTickets: row.total_tickets,
      availableTickets: row.available_tickets,
      bookedTickets: Math.max(0, row.total_tickets - row.available_tickets),
      imagePath: row.image_path,
      description: row.description,
    };
  }

  public getEvents(): EventInventory[] {
    const rows = this.db
      .prepare('SELECT * FROM ticket_inventory ORDER BY id ASC')
      .all() as Array<{
      id: number;
      event_name: string;
      category: string;
      venue: string;
      event_date: string;
      price: number;
      total_tickets: number;
      available_tickets: number;
      image_path: string;
      description: string;
    }>;
    return rows.map((r) => this.mapEventRow(r));
  }

  public mapBookingRow(row: {
    id: number;
    booking_id: string;
    customer_id: number;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    event_name: string;
    event_date: string;
    ticket_quantity: number;
    queue_token: string;
    queue_position: number;
    status: BookingStatus;
    created_at: string;
    updated_at: string;
  }): BookingRecord {
    return {
      id: row.id,
      bookingId: row.booking_id,
      customerId: row.customer_id,
      customerName: row.customer_name,
      customerEmail: row.customer_email,
      customerPhone: row.customer_phone,
      eventName: row.event_name,
      eventDate: row.event_date,
      ticketQuantity: row.ticket_quantity,
      queueToken: row.queue_token,
      queuePosition: row.queue_position,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      estimatedWaitMinutes:
        row.status === 'WAITING'
          ? Math.max(1, row.queue_position) * AVG_SERVICE_MINUTES
          : 0,
    };
  }

  public getBookingByBookingId(bookingId: string): BookingRecord | null {
    const row = this.db
      .prepare(`
        SELECT b.id, b.booking_id, b.customer_id, c.name AS customer_name,
               c.email AS customer_email, c.phone AS customer_phone,
               b.event_name, b.event_date, b.ticket_quantity, b.queue_token,
               b.queue_position, b.status, b.created_at, b.updated_at
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        WHERE UPPER(b.booking_id) = UPPER(?)
      `)
      .get(bookingId) as Parameters<SmartQueueStore['mapBookingRow']>[0] | undefined;
    return row ? this.mapBookingRow(row) : null;
  }

  public getCurrentServing(): BookingRecord | null {
    const row = this.db
      .prepare(`
        SELECT b.id, b.booking_id, b.customer_id, c.name AS customer_name,
               c.email AS customer_email, c.phone AS customer_phone,
               b.event_name, b.event_date, b.ticket_quantity, b.queue_token,
               b.queue_position, b.status, b.created_at, b.updated_at
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        WHERE b.status = 'PROCESSING'
        ORDER BY b.updated_at ASC, b.id ASC
        LIMIT 1
      `)
      .get() as Parameters<SmartQueueStore['mapBookingRow']>[0] | undefined;
    return row ? this.mapBookingRow(row) : null;
  }

  public getAllBookings(search?: string, statusFilter?: string): BookingRecord[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (statusFilter && ['WAITING', 'PROCESSING', 'CONFIRMED', 'CANCELLED'].includes(statusFilter)) {
      clauses.push('b.status = ?');
      params.push(statusFilter);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      clauses.push('(LOWER(c.name) LIKE LOWER(?) OR LOWER(b.booking_id) LIKE LOWER(?) OR LOWER(b.queue_token) LIKE LOWER(?) OR c.phone LIKE ?)');
      params.push(term, term, term, term);
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`
        SELECT b.id, b.booking_id, b.customer_id, c.name AS customer_name,
               c.email AS customer_email, c.phone AS customer_phone,
               b.event_name, b.event_date, b.ticket_quantity, b.queue_token,
               b.queue_position, b.status, b.created_at, b.updated_at
        FROM bookings b
        JOIN customers c ON c.id = b.customer_id
        ${whereSql}
        ORDER BY
          CASE b.status
            WHEN 'PROCESSING' THEN 0
            WHEN 'WAITING' THEN 1
            WHEN 'CONFIRMED' THEN 2
            WHEN 'CANCELLED' THEN 3
          END,
          CASE WHEN b.status = 'WAITING' THEN b.queue_position ELSE 9999 END ASC,
          b.id DESC
      `)
      .all(...params) as Array<Parameters<SmartQueueStore['mapBookingRow']>[0]>;

    return rows.map((r) => this.mapBookingRow(r));
  }

  public getAllCustomers(): CustomerRecord[] {
    const rows = this.db
      .prepare(`
        SELECT c.id, c.name, c.email, c.phone, c.created_at,
               COUNT(b.id) AS total_bookings,
               COALESCE(SUM(CASE WHEN b.status != 'CANCELLED' THEN b.ticket_quantity ELSE 0 END), 0) AS total_tickets
        FROM customers c
        LEFT JOIN bookings b ON b.customer_id = c.id
        GROUP BY c.id
        ORDER BY c.id DESC
      `)
      .all() as Array<{
      id: number;
      name: string;
      email: string;
      phone: string;
      created_at: string;
      total_bookings: number;
      total_tickets: number;
    }>;

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      createdAt: r.created_at,
      totalBookings: r.total_bookings,
      totalTickets: r.total_tickets,
    }));
  }

  public getRecentOperations(limit: number = 12): QueueOperationLog[] {
    const rows = this.db
      .prepare('SELECT id, operation, token, detail, created_at FROM queue_events_log ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<{
      id: number;
      operation: QueueOperationLog['operation'];
      token: string;
      detail: string;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      operation: r.operation,
      token: r.token,
      detail: r.detail,
      createdAt: r.created_at,
    }));
  }

  public hasAdminAccount(): boolean {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM admins').get() as { count: number };
    return row.count > 0;
  }

  public createAdminSession(username: string): string {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = Date.now() + 8 * 60 * 60 * 1000; // 8 hours
    this.db
      .prepare('INSERT INTO admin_sessions (token_hash, admin_username, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .run(tokenHash, username, expiresAt, new Date().toISOString());
    return rawToken;
  }

  public verifyAdminSession(rawToken: string): string | null {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const row = this.db
      .prepare('SELECT admin_username, expires_at FROM admin_sessions WHERE token_hash = ?')
      .get(tokenHash) as { admin_username: string; expires_at: number } | undefined;
    if (!row) return null;
    if (Date.now() > row.expires_at) {
      this.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return row.admin_username;
  }

  public deleteAdminSession(rawToken: string): void {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    this.db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
  }

  public pruneExpiredSessions(): void {
    this.db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());
  }
}
