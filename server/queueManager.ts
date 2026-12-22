/**
 * Manual Circular Queue (FIFO - First In, First Out) implementation.
 * Zero external queue libraries are used — all array indexing, modulo wrap-around,
 * front/rear pointers, and boundary checks are implemented explicitly.
 *
 * Time Complexities:
 *   enqueue(item)   -> O(1)
 *   dequeue()       -> O(1)
 *   peek()          -> O(1)
 *   isEmpty()       -> O(1)
 *   isFull()        -> O(1)
 *   getQueueSize()  -> O(1)
 *   displayQueue()  -> O(n)
 */

export interface InternalSlot<T> {
  index: number;
  isFront: boolean;
  isRear: boolean;
  item: T | null;
}

export class CircularQueue<T> {
  private readonly buffer: Array<T | null>;
  private readonly capacity: number;
  private front: number;
  private rear: number;
  private size: number;

  constructor(capacity: number = 50) {
    if (!Number.isInteger(capacity) || capacity <= 0) {
      throw new Error('Queue capacity must be a positive integer.');
    }
    this.capacity = capacity;
    this.buffer = new Array<T | null>(capacity).fill(null);
    this.front = -1;
    this.rear = -1;
    this.size = 0;
  }

  /** Returns true when the queue holds zero elements. O(1) */
  public isEmpty(): boolean {
    return this.size === 0;
  }

  /** Returns true when the queue has reached fixed maximum capacity. O(1) */
  public isFull(): boolean {
    return this.size === this.capacity;
  }

  /** Returns the current number of waiting elements in the queue. O(1) */
  public getQueueSize(): number {
    return this.size;
  }

  public getCapacity(): number {
    return this.capacity;
  }

  public getFrontIndex(): number {
    return this.front;
  }

  public getRearIndex(): number {
    return this.rear;
  }

  /**
   * Inserts a new element at the rear of the queue using circular modulo indexing.
   * Throws an error if the queue is already at capacity. O(1)
   */
  public enqueue(item: T): number {
    if (this.isFull()) {
      throw new Error('Queue Overflow: Maximum waiting queue capacity reached.');
    }
    if (this.isEmpty()) {
      this.front = 0;
      this.rear = 0;
    } else {
      this.rear = (this.rear + 1) % this.capacity;
    }
    this.buffer[this.rear] = item;
    this.size += 1;
    return this.size;
  }

  /**
   * Removes and returns the element at the front of the queue (FIFO order).
   * Returns null if the queue is empty. O(1)
   */
  public dequeue(): T | null {
    if (this.isEmpty()) {
      return null;
    }
    const item = this.buffer[this.front];
    this.buffer[this.front] = null;
    this.size -= 1;

    if (this.size === 0) {
      this.front = -1;
      this.rear = -1;
    } else {
      this.front = (this.front + 1) % this.capacity;
    }
    return item;
  }

  /**
   * Inspects the element at the front without removing it. O(1)
   */
  public peek(): T | null {
    if (this.isEmpty()) {
      return null;
    }
    return this.buffer[this.front];
  }

  /**
   * Returns all elements currently in the queue strictly in FIFO order (front -> rear). O(n)
   */
  public displayQueue(): T[] {
    const result: T[] = [];
    for (let i = 0; i < this.size; i += 1) {
      const idx = (this.front + i) % this.capacity;
      const item = this.buffer[idx];
      if (item !== null) {
        result.push(item);
      }
    }
    return result;
  }

  /**
   * Exposes the physical circular buffer array along with front/rear pointers
   * for graphical visualization. O(capacity)
   */
  public getInternalSlots(limit?: number): InternalSlot<T>[] {
    const count = limit ? Math.min(limit, this.capacity) : this.capacity;
    const slots: InternalSlot<T>[] = [];
    for (let i = 0; i < count; i += 1) {
      slots.push({
        index: i,
        isFront: !this.isEmpty() && this.front === i,
        isRear: !this.isEmpty() && this.rear === i,
        item: this.buffer[i],
      });
    }
    return slots;
  }

  /**
   * Removes matching item(s) (e.g., when a waiting booking is cancelled by an admin)
   * and preserves the exact FIFO order of all remaining elements. O(n)
   */
  public removeWhere(predicate: (item: T) => boolean): T | null {
    const items = this.displayQueue();
    let removed: T | null = null;
    const remaining: T[] = [];
    for (const item of items) {
      if (removed === null && predicate(item)) {
        removed = item;
      } else {
        remaining.push(item);
      }
    }
    if (removed !== null) {
      this.clear();
      for (const item of remaining) {
        this.enqueue(item);
      }
    }
    return removed;
  }

  /** Empties the circular queue and resets front/rear pointers. O(capacity) */
  public clear(): void {
    this.buffer.fill(null);
    this.front = -1;
    this.rear = -1;
    this.size = 0;
  }
}
