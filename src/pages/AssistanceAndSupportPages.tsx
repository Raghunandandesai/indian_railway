import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bell,
  Bot,
  CheckCircle2,
  LifeBuoy,
  PhoneCall,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type {
  AssistantChatMessage,
  EmergencyCategory,
  EmergencyRequest,
  ExchangeTransaction,
  FoodOrder,
  SeatExchangeRequest,
} from '../shared/types';

// 1. SAATHI EMERGENCY SUPPORT PAGE
export function AssistancePage() {
  const { passenger, activeJourney } = useApp();
  const pid = passenger?.passengerId ?? 'RS-PASS-1001';

  const [category, setCategory] = useState<EmergencyCategory>('Medical assistance');
  const [coachNumber, setCoachNumber] = useState(activeJourney?.seat?.coachNumber ?? 'S3');
  const [berthNumber, setBerthNumber] = useState(String(activeJourney?.seat?.berthNumber ?? '42'));
  const [description, setDescription] = useState('');
  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [submittedNotice, setSubmittedNotice] = useState('');

  const loadEmergency = useCallback(async () => {
    const res = await fetch(`/api/emergency/${encodeURIComponent(pid)}`);
    if (res.ok) {
      const data = (await res.json()) as { requests: EmergencyRequest[] };
      setRequests(data.requests ?? []);
    }
  }, [pid]);

  useEffect(() => {
    loadEmergency();
  }, [loadEmergency]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    const res = await fetch('/api/emergency/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        passengerId: pid,
        journeyId: activeJourney?.journey.journeyId ?? 'JRN-1001',
        trainNumber: activeJourney?.journey.trainNumber ?? '12627',
        coachNumber,
        berthNumber: Number(berthNumber),
        category,
        description,
      }),
    });
    if (res.ok) {
      setDescription('');
      setSubmittedNotice(
        'Request logged in the RailSaathi demonstration queue. Official emergency services were NOT automatically contacted.',
      );
      await loadEmergency();
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">SAATHI EMERGENCY SUPPORT</h1>
            <p className="text-sm text-rose-900 mt-1">
              RailSaathi is an academic demonstration platform and is <strong>not</strong> a replacement for official emergency services.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0 text-xs font-semibold">
          <span className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-rose-800 inline-flex items-center gap-1.5">
            <PhoneCall className="w-4 h-4" /> Railway Helpline: 139
          </span>
          <span className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-rose-800 inline-flex items-center gap-1.5">
            <PhoneCall className="w-4 h-4" /> National Emergency: 112
          </span>
        </div>
      </div>

      {submittedNotice && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
          {submittedNotice}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <LifeBuoy className="w-5 h-5 text-rose-600" /> Log Assistance Request
          </h2>
          <p className="text-xs text-slate-600 font-mono-tabular">
            Passenger: {passenger?.fullName ?? 'Aarav Sharma'} ({pid}) · Train {activeJourney?.journey.trainNumber ?? '12627'}
          </p>

          <div>
            <label htmlFor="emg-cat" className="block text-xs font-semibold text-slate-700 mb-1">
              Emergency Category
            </label>
            <select
              id="emg-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as EmergencyCategory)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="Medical assistance">Medical assistance</option>
              <option value="Security concern">Security concern</option>
              <option value="Passenger assistance">Passenger assistance</option>
              <option value="Lost belongings">Lost belongings</option>
              <option value="Other emergency">Other emergency</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="emg-coach" className="block text-xs font-semibold text-slate-700 mb-1">
                Coach
              </label>
              <input
                id="emg-coach"
                type="text"
                value={coachNumber}
                onChange={(e) => setCoachNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="emg-berth" className="block text-xs font-semibold text-slate-700 mb-1">
                Berth
              </label>
              <input
                id="emg-berth"
                type="number"
                value={berthNumber}
                onChange={(e) => setBerthNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label htmlFor="emg-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Description of the Issue
            </label>
            <textarea
              id="emg-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the assistance needed..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors"
          >
            Submit Support Request (Demo Log)
          </button>
        </form>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">Logged Support Requests</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500">No support requests logged for {pid}.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r.emergencyId} className="p-4 rounded-xl border border-slate-200 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-rose-700">{r.category}</span>
                    <span className="font-mono-tabular text-slate-500">{r.status}</span>
                  </div>
                  <p className="text-sm text-slate-800">{r.description}</p>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    Coach {r.coachNumber} Berth {r.berthNumber} · {r.emergencyId}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 2. SAATHI AI FULL PAGE
export function SaathiAiPage() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<AssistantChatMessage[]>([
    {
      id: 'init',
      sender: 'assistant',
      text: 'Welcome to Saathi AI. Ask me about mutual seat swapping, Passenger ID verification, 3D Coach Navigator, Journey Circle, or Food on Track.',
      source: 'RULE_ENGINE',
      timestamp: new Date().toISOString(),
    },
  ]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || loading) return;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: 'user', text: q, source: 'RULE_ENGINE', timestamp: new Date().toISOString() },
    ]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, history: messages.map((m) => ({ sender: m.sender, text: m.text })) }),
      });
      const data = (await res.json()) as { reply?: string; source?: 'GEMINI' | 'RULE_ENGINE' };
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: 'assistant',
          text: data.reply ?? 'No reply available.',
          source: data.source ?? 'RULE_ENGINE',
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto w-full px-4 lg:px-8 py-8 space-y-6">
      <div>
        <p className="text-xs font-semibold text-sky-700">AI Passenger Companion · Strict Non-Fabrication Guardrails</p>
        <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1">SAATHI AI</h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2">
          {[
            'How can I swap my berth?',
            'Where is my coach?',
            'How do I verify my Passenger ID?',
            'How can I track my journey?',
            'How can I cancel a seat-swap request?',
          ].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => ask(q)}
              className="px-3 py-1.5 rounded-lg bg-sky-50 text-blue-800 text-xs font-medium hover:bg-sky-100"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="p-5 h-[420px] overflow-y-auto space-y-3 bg-slate-50">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                  m.sender === 'user'
                    ? 'bg-blue-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] opacity-75 mb-1">
                  {m.sender === 'assistant' && <Bot className="w-3.5 h-3.5" />}
                  <span>{m.sender === 'user' ? 'You' : `Saathi AI (${m.source === 'GEMINI' ? 'Gemini' : 'Demo Guide'})`}</span>
                </div>
                <p className="leading-relaxed">{m.text}</p>
              </div>
            </div>
          ))}
          {loading && <p className="text-xs text-slate-500">Saathi AI is composing a response...</p>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="p-4 bg-white border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Saathi AI anything about Rail Saathi..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 inline-flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}

// 3. NOTIFICATIONS PAGE
export function NotificationsPage() {
  const { notifications, markNotificationRead } = useApp();

  return (
    <div className="max-w-[1000px] mx-auto w-full px-4 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 flex items-center gap-2">
          <Bell className="w-7 h-7 text-blue-700" /> Notifications Center
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Real-time updates for journey verification, seat swap proposals, food orders, and support logs.
        </p>
      </div>

      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.notificationId}
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.readStatus ? 'bg-white border-slate-200' : 'bg-sky-50/70 border-sky-200'
              }`}
            >
              <div>
                <p className="text-xs font-mono-tabular text-slate-500">
                  {n.category} · {new Date(n.createdAt).toLocaleString()}
                </p>
                <h2 className="font-display font-bold text-slate-900 mt-0.5">{n.title}</h2>
                <p className="text-sm text-slate-700 mt-0.5">{n.message}</p>
              </div>
              {!n.readStatus ? (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.notificationId)}
                  className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap self-start sm:self-center"
                >
                  Mark Read
                </button>
              ) : (
                <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Read
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// 4. ADMIN DASHBOARD
export function AdminDashboardPage() {
  const { token, passenger, switchDemoPassenger, refreshPassengerData } = useApp();
  const [overview, setOverview] = useState<{
    counts: Record<string, number>;
    requests: SeatExchangeRequest[];
    transactions: ExchangeTransaction[];
    foodOrders: FoodOrder[];
    emergencyRequests: EmergencyRequest[];
    governanceNotice: string;
  } | null>(null);
  const [resetMsg, setResetMsg] = useState('');

  const loadAdmin = useCallback(async () => {
    const res = await fetch('/api/admin/overview', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (res.ok) {
      setOverview(await res.json());
    }
  }, [token]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleResetDemo = async () => {
    const res = await fetch('/api/admin/reset-demo', { method: 'POST' });
    if (res.ok) {
      setResetMsg('All 10 sample passengers, journeys, and swap records restored to initial demonstration seed.');
      await refreshPassengerData();
      await loadAdmin();
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-violet-700">
            Role-Aware Oversight · Current Role: {passenger?.role ?? 'DEMO_VIEWER'}
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1">
            ADMIN OVERSIGHT DASHBOARD
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {overview?.governanceNotice ?? 'Administrators review platform demonstration records only and cannot alter official railway reservations.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {passenger?.role !== 'ADMIN' && (
            <button
              type="button"
              onClick={() => switchDemoPassenger('RS-PASS-1010')}
              className="px-4 py-2 rounded-xl bg-violet-700 text-white text-xs font-semibold hover:bg-violet-800"
            >
              Switch to Admin (RS-PASS-1010)
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDemo}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset Sample Seed
          </button>
        </div>
      </div>

      {resetMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {resetMsg}
        </div>
      )}

      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
        <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>Governance Guardrail:</strong> Administrators cannot modify official railway reservations or force seat swaps without mutual passenger consent.
        </span>
      </div>

      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {[
              ['Passengers', overview.counts.registeredPassengers],
              ['Active Journeys', overview.counts.activeJourneys],
              ['Pending Swaps', overview.counts.pendingSeatSwaps],
              ['Completed Swaps', overview.counts.completedExchanges],
              ['Food Orders', overview.counts.foodOrders],
              ['Emergency Logs', overview.counts.emergencyRequests],
              ['Notifications', overview.counts.notifications],
            ].map(([label, val]) => (
              <div key={String(label)} className="bg-white border border-slate-200 rounded-2xl p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="font-display text-2xl font-extrabold text-slate-900 font-mono-tabular mt-1">{val}</p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-blue-700" /> Recent Seat-Swap Requests
              </h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {overview.requests.map((r) => (
                  <div key={r.requestId} className="p-3 rounded-xl border border-slate-100 bg-slate-50 text-xs">
                    <div className="flex justify-between font-mono-tabular">
                      <strong>{r.requestId}</strong>
                      <span>{r.requestStatus}</span>
                    </div>
                    <p className="mt-0.5 text-slate-700">
                      {r.requesterName} ({r.requesterId}) · {r.currentCoach} Berth {r.currentBerthNumber} → Prefers {r.preferredBerth}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-lg font-bold text-slate-900">Emergency &amp; Food Activity</h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {overview.emergencyRequests.map((e) => (
                  <div key={e.emergencyId} className="p-3 rounded-xl border border-rose-100 bg-rose-50/40 text-xs">
                    <strong>{e.category}</strong> · {e.passengerName} ({e.coachNumber} Berth {e.berthNumber})
                    <p className="text-slate-600 mt-0.5">{e.description}</p>
                  </div>
                ))}
                {overview.foodOrders.map((f) => (
                  <div key={f.orderId} className="p-3 rounded-xl border border-orange-100 bg-orange-50/40 text-xs">
                    <strong>{f.orderId}</strong> · {f.deliveryStation} · Rs. {f.amountInr} · {f.orderStatus}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
