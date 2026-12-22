import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Code2,
  Eye,
  Minus,
  Plus,
  RotateCcw,
  Users,
  XCircle,
} from 'lucide-react';

interface LabNode {
  token: string;
  name: string;
}

type LabMode = 'beginner' | 'circular';
type CodeLang = 'english' | 'javascript' | 'python' | 'cpp';
type LastOp = 'init' | 'enqueue' | 'dequeue' | 'peek' | 'reset' | 'overflow' | 'underflow';

const SAMPLE_NAMES = [
  'Maya',
  'Vikram',
  'Diya',
  'Arjun',
  'Neha',
  'Kabir',
  'Isha',
  'Riya',
  'Siddharth',
  'Tanvi',
  'Dev',
  'Aanya',
];

const BEGINNER_CONCEPTS = [
  {
    id: 'what',
    label: 'What is a Queue?',
    title: '1. What is a Queue?',
    analogy: 'Think of waiting in line for movie tickets or at a coffee counter.',
    body: 'A Queue is a simple way to store items in order. New people always join at the Back (called the Rear). When the counter is ready, the person at the Front is served and leaves first. Nobody gets to cut in line!',
    example: 'Line: [Maya, Vikram, Diya] → Maya is at the Front, Diya is at the Rear.',
  },
  {
    id: 'fifo',
    label: 'FIFO Rule',
    title: '2. What does FIFO mean?',
    analogy: 'First Come, First Served.',
    body: 'FIFO stands for First In, First Out. The very first person who joins the queue is always the very first person to leave it. That makes a queue fair for everyone waiting.',
    example: 'If Maya arrived at 9:00 and Vikram arrived at 9:02, Maya is always served before Vikram.',
  },
  {
    id: 'enqueue',
    label: 'Enqueue',
    title: '3. Enqueue (Join the Back)',
    analogy: 'Walking up to the end of a waiting line.',
    body: 'Enqueue means adding a new item to the Rear (back) of the queue. It only touches the back of the line, so it stays super fast even if 100 people are waiting.',
    example: 'Before: [Maya, Vikram] → enqueue("Diya") → After: [Maya, Vikram, Diya].',
  },
  {
    id: 'dequeue',
    label: 'Dequeue',
    title: '4. Dequeue (Serve the Front)',
    analogy: 'The cashier helps the first person and they walk away with their ticket.',
    body: 'Dequeue removes and returns the item at the Front of the queue. If the queue is empty, there is nobody to serve — that is called an Underflow.',
    example: 'Before: [Maya, Vikram, Diya] → dequeue() returns "Maya" → After: [Vikram, Diya].',
  },
  {
    id: 'peek',
    label: 'Peek',
    title: '5. Peek (Look Without Removing)',
    analogy: 'Glancing at who is next in line without calling them up yet.',
    body: 'Peek lets you check who is standing at the Front without taking them out of the queue. It is useful when you want to verify tickets before finishing their order.',
    example: 'Queue: [Vikram, Diya] → peek() returns "Vikram", and the line stays [Vikram, Diya].',
  },
  {
    id: 'bounds',
    label: 'Empty & Full',
    title: '6. isEmpty() and isFull()',
    analogy: 'Checking if the waiting room is empty or out of chairs.',
    body: 'Before removing someone, we check isEmpty() so we do not try to serve an empty line (Underflow). Before adding someone to a fixed-size queue, we check isFull() so we do not exceed the limit (Overflow).',
    example: '0 items → isEmpty() is true. 7 of 7 slots used → isFull() is true.',
  },
  {
    id: 'uses',
    label: 'Real-World Uses',
    title: '7. Where are Queues used?',
    analogy: 'Any place where tasks should happen in the order they arrived.',
    body: 'Besides ticket booking lines, computers use queues everywhere: printing documents in order, playing songs in a playlist, handling website requests, customer support chats, and scheduling tasks on a CPU.',
    example: 'Printer queue: Page 1 prints first, then Page 2, then Page 3.',
  },
];

const CODE_SNIPPETS: Record<
  CodeLang,
  { label: string; filename: string; lines: Array<{ text: string; ops: LastOp[] }> }
> = {
  english: {
    label: 'Plain English',
    filename: 'how-it-works.txt',
    lines: [
      { text: 'Create an empty list called queue with a max size', ops: ['init', 'reset'] },
      { text: '', ops: [] },
      { text: 'To ENQUEUE (add a person):', ops: ['enqueue', 'overflow'] },
      { text: '  If queue is already full → say "Overflow! Wait first."', ops: ['overflow'] },
      { text: '  Otherwise → place the person at the BACK (rear)', ops: ['enqueue'] },
      { text: '', ops: [] },
      { text: 'To DEQUEUE (serve a person):', ops: ['dequeue', 'underflow'] },
      { text: '  If queue is empty → say "Underflow! Nobody waiting."', ops: ['underflow'] },
      { text: '  Otherwise → remove the person from the FRONT', ops: ['dequeue'] },
      { text: '', ops: [] },
      { text: 'To PEEK (check who is next):', ops: ['peek'] },
      { text: '  If empty → return nothing (null)', ops: [] },
      { text: '  Otherwise → show the person at the FRONT without removing', ops: ['peek'] },
    ],
  },
  javascript: {
    label: 'JavaScript',
    filename: 'queue.js',
    lines: [
      { text: 'const queue = [];', ops: ['init', 'reset'] },
      { text: 'const maxSize = 7;', ops: ['init', 'reset'] },
      { text: '', ops: [] },
      { text: 'function enqueue(person) {', ops: ['enqueue', 'overflow'] },
      { text: '  if (queue.length === maxSize) return "Overflow!";', ops: ['overflow'] },
      { text: '  queue.push(person); // add to BACK (rear)', ops: ['enqueue'] },
      { text: '}', ops: ['enqueue', 'overflow'] },
      { text: '', ops: [] },
      { text: 'function dequeue() {', ops: ['dequeue', 'underflow'] },
      { text: '  if (queue.length === 0) return "Underflow!";', ops: ['underflow'] },
      { text: '  return queue.shift(); // remove from FRONT', ops: ['dequeue'] },
      { text: '}', ops: ['dequeue', 'underflow'] },
      { text: '', ops: [] },
      { text: 'function peek() {', ops: ['peek'] },
      { text: '  return queue.length === 0 ? null : queue[0];', ops: ['peek'] },
      { text: '}', ops: ['peek'] },
    ],
  },
  python: {
    label: 'Python',
    filename: 'queue_demo.py',
    lines: [
      { text: 'class CircularQueue:', ops: ['init', 'reset'] },
      { text: '    def __init__(self, capacity=7):', ops: ['init', 'reset'] },
      { text: '        self.queue = [None] * capacity', ops: ['init', 'reset'] },
      { text: '        self.front = self.rear = -1', ops: ['init', 'reset'] },
      { text: '        self.size = 0', ops: ['init', 'reset'] },
      { text: '', ops: [] },
      { text: '    def enqueue(self, person):', ops: ['enqueue', 'overflow'] },
      { text: '        if self.size == len(self.queue): raise Exception("Full")', ops: ['overflow'] },
      { text: '        self.rear = 0 if self.size == 0 else (self.rear + 1) % len(self.queue)', ops: ['enqueue'] },
      { text: '        if self.size == 0: self.front = 0', ops: ['enqueue'] },
      { text: '        self.queue[self.rear] = person; self.size += 1', ops: ['enqueue'] },
      { text: '', ops: [] },
      { text: '    def dequeue(self):', ops: ['dequeue', 'underflow'] },
      { text: '        if self.size == 0: return None  # Underflow', ops: ['underflow'] },
      { text: '        person = self.queue[self.front]', ops: ['dequeue'] },
      { text: '        self.front = (self.front + 1) % len(self.queue); self.size -= 1', ops: ['dequeue'] },
      { text: '        return person', ops: ['dequeue'] },
      { text: '', ops: [] },
      { text: '    def peek(self):', ops: ['peek'] },
      { text: '        return None if self.size == 0 else self.queue[self.front]', ops: ['peek'] },
    ],
  },
  cpp: {
    label: 'C++',
    filename: 'queue.cpp',
    lines: [
      { text: '#include <queue>', ops: ['init', 'reset'] },
      { text: 'std::queue<std::string> q;', ops: ['init', 'reset'] },
      { text: '', ops: [] },
      { text: '// Enqueue: add to the back (rear)', ops: ['enqueue', 'overflow'] },
      { text: 'if (q.size() == maxSize) std::cout << "Overflow!";', ops: ['overflow'] },
      { text: 'else q.push(person);', ops: ['enqueue'] },
      { text: '', ops: [] },
      { text: '// Dequeue: remove from the front', ops: ['dequeue', 'underflow'] },
      { text: 'if (q.empty()) std::cout << "Underflow!";', ops: ['underflow'] },
      { text: 'else { first = q.front(); q.pop(); }', ops: ['dequeue'] },
      { text: '', ops: [] },
      { text: '// Peek: look at the front without removing', ops: ['peek'] },
      { text: 'std::string next = q.empty() ? "None" : q.front();', ops: ['peek'] },
    ],
  },
};

const COMPLEXITY_ROWS = [
  { op: 'enqueue(x)', time: 'O(1)', note: 'Always adds straight to the Rear slot' },
  { op: 'dequeue()', time: 'O(1)', note: 'Always removes straight from the Front slot' },
  { op: 'peek()', time: 'O(1)', note: 'Reads the Front item without changing the queue' },
  { op: 'isEmpty()', time: 'O(1)', note: 'Checks whether size equals 0' },
  { op: 'isFull()', time: 'O(1)', note: 'Checks whether size equals capacity' },
  { op: 'displayQueue()', time: 'O(n)', note: 'Walks from Front to Rear to list everyone' },
];

const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    question: 'Maya joins the ticket queue first, then Vikram, then Diya. Who gets served first?',
    options: ['Diya', 'Vikram', 'Maya', 'Whoever bought the most tickets'],
    answerIndex: 2,
    explanation: 'A Queue follows FIFO (First In, First Out). Since Maya arrived first, she is at the Front and gets served first.',
  },
  {
    id: 'q2',
    question: 'Which operation lets you look at the next person in line WITHOUT removing them?',
    options: ['enqueue()', 'dequeue()', 'peek()', 'reset()'],
    answerIndex: 2,
    explanation: 'peek() simply reads the Front element. Only dequeue() actually removes it from the queue.',
  },
  {
    id: 'q3',
    question: 'What happens if you try to call dequeue() when the queue has 0 people in it?',
    options: [
      'It adds a blank customer',
      'Underflow — there is nothing to remove',
      'Overflow — the queue is full',
      'It deletes the last confirmed ticket',
    ],
    answerIndex: 1,
    explanation: 'Trying to remove from an empty queue is called Underflow. Good code checks isEmpty() first.',
  },
];

export function QueueLabView() {
  const [mode, setMode] = useState<LabMode>('beginner');
  const [capacity, setCapacity] = useState(7);
  const [buffer, setBuffer] = useState<Array<LabNode | null>>(() => [
    { token: 'T01', name: 'Maya' },
    { token: 'T02', name: 'Vikram' },
    { token: 'T03', name: 'Diya' },
    null,
    null,
    null,
    null,
  ]);
  const [front, setFront] = useState(0);
  const [rear, setRear] = useState(2);
  const [size, setSize] = useState(3);
  const [seq, setSeq] = useState(4);
  const [customName, setCustomName] = useState('');
  const [peekFlash, setPeekFlash] = useState(false);
  const [lastOp, setLastOp] = useState<LastOp>('init');
  const [lastEnglish, setLastEnglish] = useState(
    'Starting line has 3 people: Maya is first (Front), Vikram is second, and Diya is last (Rear).'
  );
  const [lastFormula, setLastFormula] = useState('front = 0 · rear = 2 · size = 3/7');
  const [history, setHistory] = useState<Array<{ label: string; detail: string }>>([
    { label: 'Setup', detail: 'Added Maya (T01), Vikram (T02), and Diya (T03) to the line.' },
  ]);

  // Guided Beginner Checklist (auto-completes as user practices)
  const [stepsDone, setStepsDone] = useState({
    enqueued: false,
    peeked: false,
    dequeued: false,
  });

  // Concept & Code state
  const [activeConcept, setActiveConcept] = useState('what');
  const [codeLang, setCodeLang] = useState<CodeLang>('english');
  const [showComplexity, setShowComplexity] = useState(false);

  // Queue vs Stack mini-comparison state
  const [compItems, setCompItems] = useState<string[]>(['A', 'B', 'C']);
  const [compSeq, setCompSeq] = useState(3);
  const [lastQueueRemoved, setLastQueueRemoved] = useState<string | null>(null);
  const [lastStackRemoved, setLastStackRemoved] = useState<string | null>(null);
  const [stackItems, setStackItems] = useState<string[]>(['A', 'B', 'C']);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const pushHistory = (label: string, detail: string) => {
    setHistory((prev) => [{ label, detail }, ...prev].slice(0, 8));
  };

  const handleEnqueue = () => {
    if (size === capacity) {
      setLastOp('overflow');
      const msg = `The line is full (${size} of ${capacity} spots taken). Serve someone at the Front before adding a new person!`;
      setLastEnglish(msg);
      setLastFormula(`Overflow: isFull() == true (${size}/${capacity})`);
      pushHistory('Overflow', 'Queue is full — cannot enqueue until someone leaves.');
      return;
    }

    const label = customName.trim() || SAMPLE_NAMES[(seq - 1) % SAMPLE_NAMES.length];
    const token = `T${String(seq).padStart(2, '0')}`;
    const node: LabNode = { token, name: label };

    const nextBuf = [...buffer];
    let nextFront = front;
    let nextRear = rear;

    if (size === 0) {
      nextFront = 0;
      nextRear = 0;
    } else {
      nextRear = (rear + 1) % capacity;
    }
    nextBuf[nextRear] = node;

    const newSize = size + 1;
    setBuffer(nextBuf);
    setFront(nextFront);
    setRear(nextRear);
    setSize(newSize);
    setSeq(seq + 1);
    setCustomName('');
    setLastOp('enqueue');
    setStepsDone((prev) => ({ ...prev, enqueued: true }));

    setLastEnglish(
      `${label} (${token}) joined the back of the line. They are #${newSize} in line${
        newSize === 1 ? ' and will be served next!' : ` — waiting behind ${size} ${size === 1 ? 'person' : 'people'}.`
      }`
    );
    setLastFormula(`enqueue(${token}) → rear = (${rear} + 1) % ${capacity} = ${nextRear}`);
    pushHistory('Enqueue', `${token} (${label}) joined at Rear position #${newSize} (slot [${nextRear}]).`);
  };

  const handleDequeue = () => {
    if (size === 0) {
      setLastOp('underflow');
      setLastEnglish('Nobody is waiting right now! Add someone to the queue first before serving.');
      setLastFormula('Underflow: isEmpty() == true (size == 0)');
      pushHistory('Underflow', 'Queue is empty — nothing at Front to remove.');
      return;
    }

    const removed = buffer[front];
    const nextBuf = [...buffer];
    nextBuf[front] = null;

    const nextSize = size - 1;
    let nextFront = front;
    let nextRear = rear;
    if (nextSize === 0) {
      nextFront = -1;
      nextRear = -1;
    } else {
      nextFront = (front + 1) % capacity;
    }

    const nextInLine = nextSize > 0 ? nextBuf[nextFront] : null;
    setBuffer(nextBuf);
    setFront(nextFront);
    setRear(nextRear);
    setSize(nextSize);
    setLastOp('dequeue');
    setStepsDone((prev) => ({ ...prev, dequeued: true }));

    setLastEnglish(
      `Served ${removed?.name} (${removed?.token}) from the Front of the line!${
        nextInLine ? ` ${nextInLine.name} (${nextInLine.token}) moves up to the Front.` : ' The line is now empty.'
      }`
    );
    setLastFormula(`dequeue() → removed [${front}], new front = ${nextFront}`);
    pushHistory(
      'Dequeue',
      `${removed?.token} (${removed?.name}) left from Front. ${nextSize} remaining.`
    );
  };

  const handlePeek = () => {
    if (size === 0) {
      setLastOp('peek');
      setLastEnglish('Peek checked the Front, but nobody is waiting right now (null).');
      setLastFormula('peek() → null (queue is empty)');
      pushHistory('Peek', 'Looked at Front — queue is empty.');
      return;
    }
    const item = buffer[front];
    setPeekFlash(false);
    requestAnimationFrame(() => setPeekFlash(true));
    setLastOp('peek');
    setStepsDone((prev) => ({ ...prev, peeked: true }));
    setLastEnglish(
      `Peek looked at the Front: ${item?.name} (${item?.token}) is next! They stayed in line — nobody was removed.`
    );
    setLastFormula(`peek() → buffer[${front}] = ${item?.token} (unchanged)`);
    pushHistory('Peek', `Inspected ${item?.token} (${item?.name}) without removing.`);
  };

  const handleReset = (newCap = capacity) => {
    const emptyBuf = new Array<LabNode | null>(newCap).fill(null);
    setCapacity(newCap);
    setBuffer(emptyBuf);
    setFront(-1);
    setRear(-1);
    setSize(0);
    setSeq(1);
    setPeekFlash(false);
    setLastOp('reset');
    setLastEnglish(`Cleared the line! There are now ${newCap} empty spots waiting for the first person.`);
    setLastFormula(`reset(${newCap}) → front = -1 · rear = -1 · size = 0`);
    setHistory([{ label: 'Reset', detail: `Emptied queue (capacity ${newCap}).` }]);
  };

  const handleLoadSample = () => {
    const sampleSize = Math.min(3, capacity);
    const nextBuf = new Array<LabNode | null>(capacity).fill(null);
    for (let i = 0; i < sampleSize; i += 1) {
      nextBuf[i] = { token: `T0${i + 1}`, name: SAMPLE_NAMES[i] };
    }
    setBuffer(nextBuf);
    setFront(0);
    setRear(sampleSize - 1);
    setSize(sampleSize);
    setSeq(sampleSize + 1);
    setPeekFlash(false);
    setLastOp('init');
    setLastEnglish('Loaded 3 sample customers: Maya is first in line, Vikram is second, Diya is last.');
    setLastFormula(`front = 0 · rear = ${sampleSize - 1} · size = ${sampleSize}/${capacity}`);
    setHistory([{ label: 'Sample', detail: 'Loaded Maya, Vikram, and Diya into the line.' }]);
  };

  // Queue vs Stack Comparison actions
  const handleCompAdd = () => {
    if (compItems.length >= 6 && stackItems.length >= 6) return;
    const nextLetter = String.fromCharCode(65 + (compSeq % 26));
    setCompSeq((p) => p + 1);
    setCompItems((prev) => (prev.length < 6 ? [...prev, nextLetter] : prev));
    setStackItems((prev) => (prev.length < 6 ? [...prev, nextLetter] : prev));
  };

  const handleCompRemove = () => {
    if (compItems.length > 0) {
      setLastQueueRemoved(compItems[0]);
      setCompItems((prev) => prev.slice(1));
    }
    if (stackItems.length > 0) {
      setLastStackRemoved(stackItems[stackItems.length - 1]);
      setStackItems((prev) => prev.slice(0, -1));
    }
  };

  const handleCompReset = () => {
    setCompItems(['A', 'B', 'C']);
    setStackItems(['A', 'B', 'C']);
    setCompSeq(3);
    setLastQueueRemoved(null);
    setLastStackRemoved(null);
  };

  // Ordered FIFO list from front -> rear
  const orderedNodes: Array<LabNode & { slotIdx: number }> = [];
  for (let i = 0; i < size; i += 1) {
    const idx = (front + i) % capacity;
    const item = buffer[idx];
    if (item) orderedNodes.push({ ...item, slotIdx: idx });
  }

  const currentConcept =
    BEGINNER_CONCEPTS.find((c) => c.id === activeConcept) || BEGINNER_CONCEPTS[0];
  const currentSnippet = CODE_SNIPPETS[codeLang];
  const completedStepsCount =
    Number(stepsDone.enqueued) + Number(stepsDone.peeked) + Number(stepsDone.dequeued);
  const quizCorrectCount = QUIZ_QUESTIONS.filter(
    (q) => quizAnswers[q.id] === q.answerIndex
  ).length;
  const quizAnsweredCount = Object.keys(quizAnswers).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10 animate-fade-up">
      {/* Header + Mode Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-indigo-600 mb-1.5">
            Interactive Data Structure Learning Lab
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Learn the Queue Concept (FIFO)
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            Start with the simple ticket line to understand <strong>First In, First Out</strong>. Whenever you feel ready, switch to Circular Queue mode to see how memory slots wrap around.
          </p>
        </div>

        {/* Segmented Mode Control */}
        <div
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg shrink-0"
          role="tablist"
          aria-label="Queue visualization mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'beginner'}
            onClick={() => setMode('beginner')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'beginner'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Beginner: Simple Line
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'circular'}
            onClick={() => setMode('circular')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'circular'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Advanced: Circular Array
          </button>
        </div>
      </div>

      {/* Guided 3-Step Beginner Walkthrough Strip */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>Try These 3 Beginner Steps</span>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {completedStepsCount}/3 tried
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            className={`rounded-xl border p-4 flex items-start gap-3 transition-colors ${
              stepsDone.enqueued
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                stepsDone.enqueued
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
            >
              {stepsDone.enqueued ? <Check className="w-3.5 h-3.5" /> : '1'}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Add to the back (Enqueue)</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Click <strong>Enqueue</strong> to add a person at the end of the line.
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 flex items-start gap-3 transition-colors ${
              stepsDone.peeked
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                stepsDone.peeked
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
            >
              {stepsDone.peeked ? <Check className="w-3.5 h-3.5" /> : '2'}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Check who is next (Peek)</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Click <strong>Peek</strong> to see the Front person without removing them.
              </p>
            </div>
          </div>

          <div
            className={`rounded-xl border p-4 flex items-start gap-3 transition-colors ${
              stepsDone.dequeued
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                stepsDone.dequeued
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white border border-slate-300 text-slate-600'
              }`}
            >
              {stepsDone.dequeued ? <Check className="w-3.5 h-3.5" /> : '3'}
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Serve the first (Dequeue)</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Click <strong>Dequeue</strong> to remove the Front person from the line.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Interactive Stage */}
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-7">
          {/* Plain-English + Technical Pointer Readout */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 tabular-nums">
              <span>
                Waiting: <strong className="font-mono text-slate-900">{size} / {capacity}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                First (Front):{' '}
                <strong className="font-mono text-indigo-700">
                  {size > 0 ? buffer[front]?.name : 'none'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Last (Rear):{' '}
                <strong className="font-mono text-purple-700">
                  {size > 0 ? buffer[rear]?.name : 'none'}
                </strong>
              </span>
              {mode === 'circular' && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono">
                    front={front}, rear={rear}
                  </span>
                </>
              )}
            </div>

            <div className="text-xs font-mono text-slate-500 tabular-nums">
              {size === 0 ? 'Empty' : size === capacity ? 'Full' : `${capacity - size} open`}
            </div>
          </div>

          {/* Beginner Simple Line Visualization */}
          {mode === 'beginner' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Leave here (Dequeue from Front)
                </span>
                <span className="inline-flex items-center gap-1.5 text-indigo-700">
                  Join here (Enqueue at Rear)
                  <ArrowLeft className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="min-w-[540px] flex items-stretch gap-3">
                  {/* Ticket Counter Anchor */}
                  <div className="w-28 shrink-0 rounded-xl border border-emerald-300 bg-emerald-50 p-3 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-semibold text-emerald-800">Ticket Counter</span>
                    <span className="mt-1 text-xs text-emerald-700">Serves Front</span>
                  </div>

                  {/* Queue Corridor */}
                  <div className="flex-1 min-h-[126px] rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 flex items-center gap-3">
                    {orderedNodes.length === 0 ? (
                      <div className="w-full flex items-center justify-center gap-2 text-sm text-slate-500">
                        <Users className="w-4 h-4 text-slate-400" />
                        <span>The line is empty. Click <strong>Enqueue</strong> to add the first person.</span>
                      </div>
                    ) : (
                      orderedNodes.map((node, i) => {
                        const isFront = i === 0;
                        const isRear = i === orderedNodes.length - 1;
                        const isFlashed = isFront && peekFlash;
                        return (
                          <div key={`${node.token}-${node.slotIdx}`} className="flex items-center gap-2.5 shrink-0">
                            <div
                              className={`w-28 rounded-xl border p-3 text-center transition-all animate-queue-enter ${
                                isFlashed ? 'animate-queue-highlight ring-2 ring-indigo-500 border-indigo-500' : ''
                              } ${
                                isFront
                                  ? 'bg-indigo-50 border-indigo-400'
                                  : isRear
                                    ? 'bg-purple-50 border-purple-300'
                                    : 'bg-white border-amber-300'
                              }`}
                            >
                              <div className="text-[11px] font-semibold h-4">
                                {isFront && isRear && <span className="text-purple-700">Front &amp; Rear</span>}
                                {isFront && !isRear && <span className="text-indigo-700">Front (Next)</span>}
                                {!isFront && isRear && <span className="text-purple-700">Rear (Last)</span>}
                                {!isFront && !isRear && <span className="text-slate-500">#{i + 1} in line</span>}
                              </div>
                              <p className="font-display text-sm font-bold text-slate-900 mt-1 truncate">
                                {node.name}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                                Token {node.token}
                              </p>
                            </div>
                            {!isRear && (
                              <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500">
                <span>
                  <strong className="text-indigo-700">Front</strong> = leaves first
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-purple-700">Rear</strong> = joins last
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Open seats remaining: <strong className="font-mono text-slate-800 tabular-nums">{capacity - size}</strong>
                </span>
              </div>
            </div>
          ) : (
            /* Advanced Circular Array Buffer Visualization */
            <div className="space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 mb-1">
                  Underlying Array Buffer (Circular Wrap-Around)
                </h2>
                <p className="text-xs text-slate-500 mb-3">
                  When the Rear reaches slot [{capacity - 1}], it wraps back to slot [0] using{' '}
                  <span className="font-mono text-slate-800">(index + 1) % {capacity}</span> so empty slots get reused.
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2.5">
                  {buffer.map((slot, idx) => {
                    const isFront = size > 0 && idx === front;
                    const isRear = size > 0 && idx === rear;
                    const isFlashed = isFront && peekFlash;
                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border p-3 text-center transition-all ${
                          isFlashed ? 'animate-queue-highlight ring-2 ring-indigo-500 border-indigo-500' : ''
                        } ${
                          slot
                            ? isFront
                              ? 'bg-indigo-50 border-indigo-400'
                              : isRear
                                ? 'bg-purple-50 border-purple-400'
                                : 'bg-amber-50/70 border-amber-300'
                            : 'bg-slate-50 border-dashed border-slate-300'
                        }`}
                      >
                        <div className="font-mono text-[11px] text-slate-500 tabular-nums">[{idx}]</div>
                        <div
                          className={`font-mono text-sm font-bold mt-1 tabular-nums ${
                            slot ? 'text-slate-900' : 'text-slate-400'
                          }`}
                        >
                          {slot ? slot.token : 'empty'}
                        </div>
                        <div className="text-xs text-slate-600 truncate mt-0.5 h-4">
                          {slot ? slot.name : ''}
                        </div>
                        <div className="h-4 mt-1 text-[10px] font-bold">
                          {isFront && isRear && <span className="text-purple-700">FRONT / REAR</span>}
                          {isFront && !isRear && <span className="text-indigo-700">FRONT</span>}
                          {!isFront && isRear && <span className="text-purple-700">REAR</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-5 border-t border-slate-100">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  Logical FIFO Order (Front → Rear)
                </h2>
                {orderedNodes.length === 0 ? (
                  <div className="py-5 text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl text-center">
                    Queue is empty. Click <strong>Enqueue</strong> to insert the first item.
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {orderedNodes.map((node, i) => (
                      <div key={`${node.token}-${node.slotIdx}`} className="flex items-center gap-2">
                        <div
                          className={`px-3 py-2 rounded-lg border font-mono text-xs font-semibold tabular-nums ${
                            i === 0
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          {node.token} · {node.name} [{node.slotIdx}]
                        </div>
                        {i < orderedNodes.length - 1 && (
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Plain-English Live Explanation */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
            <p className="text-sm font-medium text-slate-900">{lastEnglish}</p>
            <p className="text-xs font-mono text-slate-600 tabular-nums">{lastFormula}</p>
          </div>

          {/* Live Highlighted Code Viewer */}
          <div className="pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Code2 className="w-4 h-4 text-indigo-600" />
                <span>Code Behind the Last Click</span>
              </div>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(Object.keys(CODE_SNIPPETS) as CodeLang[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setCodeLang(lang)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      codeLang === lang
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {CODE_SNIPPETS[lang].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-slate-900 text-slate-200 p-4 overflow-x-auto">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2 pb-2 border-b border-slate-800">
                <span>{currentSnippet.filename}</span>
                <span>Highlighted: {lastOp}</span>
              </div>
              <pre className="font-mono text-xs leading-relaxed">
                <code>
                  {currentSnippet.lines.map((line, idx) => {
                    const isHighlighted = line.ops.includes(lastOp);
                    return (
                      <div
                        key={idx}
                        className={`px-2 -mx-2 rounded ${
                          isHighlighted
                            ? 'bg-indigo-500/25 text-indigo-100 font-semibold'
                            : 'text-slate-300'
                        }`}
                      >
                        {line.text || ' '}
                      </div>
                    );
                  })}
                </code>
              </pre>
            </div>
          </div>
        </section>

        {/* Right Control Deck */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Try Queue Operations
            </h2>

            <div>
              <label htmlFor="lab-name" className="block text-xs font-medium text-slate-600 mb-1.5">
                Person Name (Optional)
              </label>
              <input
                id="lab-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleEnqueue();
                }}
                placeholder="Type a name or leave blank"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={handleEnqueue}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Enqueue (Add to Back)
              </button>
              <button
                type="button"
                onClick={handleDequeue}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                Dequeue (Serve Front)
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePeek}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Peek
                </button>
                <button
                  type="button"
                  onClick={() => handleReset(capacity)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Empty Line
                </button>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
              >
                Load 3 Sample Customers
              </button>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                <label htmlFor="lab-capacity">Max Line Size</label>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {capacity} spots
                </span>
              </div>
              <input
                id="lab-capacity"
                type="range"
                min={4}
                max={10}
                value={capacity}
                onChange={(e) => handleReset(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>

          {/* Step-by-Step Operation Log */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">
              What Just Happened Log
            </h2>
            <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto text-xs">
              {history.map((entry, i) => (
                <li key={`${entry.label}-${i}`} className="py-2 space-y-0.5">
                  <span className={`font-semibold ${i === 0 ? 'text-indigo-700' : 'text-slate-600'}`}>
                    {entry.label}
                  </span>
                  <p className="text-slate-600 leading-snug">{entry.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* Interactive Queue (FIFO) vs Stack (LIFO) Comparison */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Queue (FIFO) vs. Stack (LIFO)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Beginners often mix these two up. Click <strong>Add Next Letter</strong> or <strong>Remove One</strong> to see why a ticket booking system MUST use a Queue instead of a Stack.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCompAdd}
              disabled={compItems.length >= 6 && stackItems.length >= 6}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Add Next Letter
            </button>
            <button
              type="button"
              onClick={handleCompRemove}
              disabled={compItems.length === 0 && stackItems.length === 0}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Remove One
            </button>
            <button
              type="button"
              onClick={handleCompReset}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Queue Panel */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Queue — First In, First Out
              </h3>
              <span className="text-xs text-indigo-700 font-medium">Fair Ticket Line</span>
            </div>
            <div className="min-h-[88px] flex items-center gap-2 overflow-x-auto pb-1">
              {compItems.length === 0 ? (
                <span className="text-xs text-slate-500">Queue is empty.</span>
              ) : (
                compItems.map((letter, i) => (
                  <div
                    key={`${letter}-${i}`}
                    className={`w-12 h-12 rounded-lg border flex flex-col items-center justify-center font-mono font-bold text-sm shrink-0 ${
                      i === 0
                        ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                        : 'bg-white border-indigo-200 text-slate-800'
                    }`}
                  >
                    <span>{letter}</span>
                    {i === 0 && <span className="text-[9px] font-sans font-semibold text-emerald-800">Next</span>}
                  </div>
                ))
              )}
            </div>
            <p className="text-xs text-slate-600">
              {lastQueueRemoved ? (
                <>
                  Last removed: <strong className="font-mono text-emerald-800">{lastQueueRemoved}</strong>{' '}
                  (the oldest item at the <strong>Front</strong>).
                </>
              ) : (
                'Clicking Remove takes out the oldest item first (A leaves before B and C).'
              )}
            </p>
          </div>

          {/* Stack Panel */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Stack — Last In, First Out
              </h3>
              <span className="text-xs text-slate-600 font-medium">Stack of Plates</span>
            </div>
            <div className="min-h-[88px] flex items-center gap-2 overflow-x-auto pb-1">
              {stackItems.length === 0 ? (
                <span className="text-xs text-slate-500">Stack is empty.</span>
              ) : (
                stackItems.map((letter, i) => {
                  const isTop = i === stackItems.length - 1;
                  return (
                    <div
                      key={`${letter}-${i}`}
                      className={`w-12 h-12 rounded-lg border flex flex-col items-center justify-center font-mono font-bold text-sm shrink-0 ${
                        isTop
                          ? 'bg-amber-100 border-amber-400 text-amber-950'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <span>{letter}</span>
                      {isTop && <span className="text-[9px] font-sans font-semibold text-amber-900">Top</span>}
                    </div>
                  );
                })
              )}
            </div>
            <p className="text-xs text-slate-600">
              {lastStackRemoved ? (
                <>
                  Last removed: <strong className="font-mono text-amber-900">{lastStackRemoved}</strong>{' '}
                  (the newest item on <strong>Top</strong> — unfair for a ticket line!).
                </>
              ) : (
                'Clicking Remove takes out the newest item first (C leaves while A stays waiting).'
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Beginner Concepts Guide + Quick Quiz */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Beginner Concept Guide
            </h2>
            <button
              type="button"
              onClick={() => setShowComplexity((p) => !p)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              {showComplexity ? 'Hide Big-O Table' : 'Show Big-O Table'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
            {BEGINNER_CONCEPTS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveConcept(sec.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeConcept === sec.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sec.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-indigo-700">
              {currentConcept.title}
            </h3>
            <p className="text-sm font-medium text-slate-800">{currentConcept.analogy}</p>
            <p className="text-sm text-slate-600 leading-relaxed">{currentConcept.body}</p>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-700">
              {currentConcept.example}
            </div>
          </div>

          {showComplexity && (
            <div className="pt-4 border-t border-slate-200 overflow-x-auto">
              <p className="text-xs font-semibold text-slate-900 mb-2">
                Time Complexity (How fast each operation runs)
              </p>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 text-left">
                  <tr>
                    <th className="py-2 px-3">Operation</th>
                    <th className="py-2 px-3">Speed</th>
                    <th className="py-2 px-3">Why</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPLEXITY_ROWS.map((row) => (
                    <tr key={row.op}>
                      <td className="py-2 px-3 font-mono text-xs font-semibold text-slate-900">
                        {row.op}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs font-bold text-indigo-700">
                        {row.time}
                      </td>
                      <td className="py-2 px-3 text-xs text-slate-600">{row.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Quick 3-Question Self-Check Quiz */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Quick Self-Check
            </h2>
            {quizAnsweredCount > 0 && (
              <button
                type="button"
                onClick={() => setQuizAnswers({})}
                className="text-xs font-medium text-slate-500 hover:text-indigo-600 cursor-pointer"
              >
                Reset quiz
              </button>
            )}
          </div>

          <div className="space-y-5">
            {QUIZ_QUESTIONS.map((q, qIdx) => {
              const chosen = quizAnswers[q.id];
              const answered = chosen !== undefined;
              const isCorrect = chosen === q.answerIndex;
              return (
                <div key={q.id} className="space-y-2 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                  <p className="text-sm font-medium text-slate-900">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {q.options.map((opt, optIdx) => {
                      const selected = chosen === optIdx;
                      const showRight = answered && optIdx === q.answerIndex;
                      const showWrong = answered && selected && !isCorrect;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                            showRight
                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                              : showWrong
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {answered && (
                    <div
                      className={`flex items-start gap-2 text-xs leading-snug pt-1 ${
                        isCorrect ? 'text-emerald-800' : 'text-rose-800'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                      )}
                      <span>{q.explanation}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {quizAnsweredCount === QUIZ_QUESTIONS.length && (
            <p className="text-xs font-medium text-slate-700 pt-2 border-t border-slate-100 tabular-nums">
              You got {quizCorrectCount} of {QUIZ_QUESTIONS.length} right.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
