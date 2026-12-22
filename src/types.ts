export type PageId = 'home' | 'booking' | 'live-queue' | 'my-bookings' | 'queue-lab' | 'admin';

export type BookingStatus = 'WAITING' | 'PROCESSING' | 'CONFIRMED' | 'CANCELLED';

export interface EventInventory {
  id: number;
  eventName: string;
  category: string;
  venue: string;
  eventDate: string;
  price: number;
  totalTickets: number;
  availableTickets: number;
  bookedTickets: number;
  imagePath: string;
  description: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  email: string;
  phone: string;
  createdAt: string;
  totalBookings?: number;
  totalTickets?: number;
}

export interface BookingRecord {
  id: number;
  bookingId: string;
  customerId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  eventName: string;
  eventDate: string;
  ticketQuantity: number;
  queueToken: string;
  queuePosition: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  estimatedWaitMinutes: number;
}

export interface QueueNodeSnapshot {
  bookingId: string;
  queueToken: string;
  customerName: string;
  eventName: string;
  ticketQuantity: number;
  eventDate: string;
  queuePosition: number;
  status: BookingStatus;
  estimatedWaitMinutes: number;
  createdAt: string;
}

export interface QueueSlotSnapshot {
  index: number;
  isFront: boolean;
  isRear: boolean;
  item: QueueNodeSnapshot | null;
}

export interface QueueOperationLog {
  id: number;
  operation: 'ENQUEUE' | 'DEQUEUE' | 'CONFIRM' | 'CANCEL' | 'INVENTORY';
  token: string;
  detail: string;
  createdAt: string;
}

export interface LiveQueueResponse {
  serving: BookingRecord | null;
  nextCustomer: QueueNodeSnapshot | null;
  waiting: QueueNodeSnapshot[];
  recentlyConfirmed: BookingRecord[];
  recentlyCancelled: BookingRecord[];
  ringBuffer: QueueSlotSnapshot[];
  frontIndex: number;
  rearIndex: number;
  size: number;
  capacity: number;
  isEmpty: boolean;
  isFull: boolean;
  estimatedWaitMinutes: number;
  avgServiceMinutes: number;
  recentOps: QueueOperationLog[];
}

export interface OverviewResponse {
  totalTicketsAvailable: number;
  totalTicketsCapacity: number;
  ticketsBooked: number;
  customersWaiting: number;
  completedBookings: number;
  avgServiceMinutes: number;
  servingToken: string | null;
  events: EventInventory[];
}

export interface AdminStatusResponse {
  needsSetup: boolean;
  envOverride: boolean;
  authenticated: boolean;
  username: string | null;
}

export interface AdminDashboardResponse {
  stats: {
    totalCustomers: number;
    totalBookings: number;
    waitingCustomers: number;
    processingCustomers: number;
    completedBookings: number;
    cancelledBookings: number;
    availableTickets: number;
    totalTickets: number;
    bookedTickets: number;
  };
  bookings: BookingRecord[];
  customers: CustomerRecord[];
  events: EventInventory[];
  queue: LiveQueueResponse;
}
