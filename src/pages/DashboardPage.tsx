import {
  ArrowLeftRight,
  Bell,
  Bot,
  Compass,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  TrainFront,
  Users,
  Utensils,
  Settings,
} from 'lucide-react';
import { useApp, type PageId } from '../context/AppContext';

export function DashboardPage() {
  const {
    passenger,
    activeJourney,
    unreadCount,
    navigate,
    logout,
    reducedMotion,
    setReducedMotion,
  } = useApp();

  if (!passenger) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
          <h1 className="font-display text-2xl font-bold text-slate-900">Sign in to view your Dashboard</h1>
          <p className="text-sm text-slate-600 mt-2">
            Log in with a registered or demonstration Passenger ID to manage journeys, seat swaps, and notifications.
          </p>
          <button
            type="button"
            onClick={() => navigate('login')}
            className="mt-5 px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  const cards: Array<{
    id: PageId;
    title: string;
    desc: string;
    accent: string;
    icon: typeof TrainFront;
    meta: string;
  }> = [
    {
      id: 'my-journey',
      title: 'My Journey',
      desc: 'Live demonstration route, station schedule, ETA, and boarding reminder.',
      accent: 'from-blue-600 to-sky-500',
      icon: TrainFront,
      meta: activeJourney ? `${activeJourney.journey.trainNumber} · ${activeJourney.journey.trainName}` : 'No active journey',
    },
    {
      id: 'seat-swap',
      title: 'Smart Seat Swap',
      desc: 'Verify journey, match compatible passengers, and swap berths with mutual consent.',
      accent: 'from-orange-500 to-amber-500',
      icon: ArrowLeftRight,
      meta: activeJourney?.seat ? `Coach ${activeJourney.seat.coachNumber} · Berth ${activeJourney.seat.berthNumber}` : 'Ready',
    },
    {
      id: 'coach-navigator',
      title: 'Coach Navigator',
      desc: 'Interactive 3D sleeper coach with entrance-to-berth glowing route guide.',
      accent: 'from-violet-600 to-indigo-500',
      icon: Compass,
      meta: activeJourney?.seat ? `Locate Berth ${activeJourney.seat.berthNumber}` : '3D Explorer',
    },
    {
      id: 'journey-circle',
      title: 'Journey Circle',
      desc: 'Share selected journey milestones securely with trusted family contacts.',
      accent: 'from-emerald-600 to-teal-500',
      icon: Users,
      meta: 'Permission-controlled',
    },
    {
      id: 'food',
      title: 'Food on Track',
      desc: 'Order Veg & Non-Veg meals delivered at stations along your verified route.',
      accent: 'from-amber-500 to-orange-600',
      icon: Utensils,
      meta: 'Sandbox Checkout',
    },
    {
      id: 'saathi-ai',
      title: 'Saathi AI',
      desc: 'Ask companion questions about seat swapping, navigation, or Passenger ID.',
      accent: 'from-sky-600 to-cyan-500',
      icon: Bot,
      meta: 'Smart Assistant',
    },
    {
      id: 'assistance',
      title: 'Emergency Support',
      desc: 'Log medical, security, or passenger assistance linked to your coach and berth.',
      accent: 'from-rose-600 to-red-500',
      icon: LifeBuoy,
      meta: 'Official Help: 139 / 112',
    },
    {
      id: 'notifications',
      title: 'Notifications',
      desc: 'Real-time updates for verification, seat swaps, food orders, and boarding.',
      accent: 'from-indigo-600 to-blue-600',
      icon: Bell,
      meta: `${unreadCount} unread`,
    },
  ];

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      {/* Welcome & Compact Journey Overview */}
      <div className="bg-gradient-to-r from-blue-800 via-blue-700 to-sky-600 text-white rounded-3xl p-6 lg:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-sky-100 font-mono-tabular">
              Passenger ID: {passenger.passengerId} · Role: {passenger.role} · Demonstration Record
            </p>
            <h1 className="mt-1 font-display text-2xl lg:text-3xl font-bold">
              Welcome to RailSaathi, {passenger.fullName}!
            </h1>
            {activeJourney ? (
              <p className="mt-2 text-sm text-sky-100">
                Active Journey: <strong className="text-white">{activeJourney.journey.trainNumber} {activeJourney.journey.trainName}</strong> ·{' '}
                {activeJourney.journey.boardingStation} → {activeJourney.journey.destinationStation} ·{' '}
                <span className="font-mono-tabular">
                  {activeJourney.journey.journeyDate} · Coach {activeJourney.seat?.coachNumber} · Berth {activeJourney.seat?.berthNumber} ({activeJourney.seat?.berthType})
                </span>
              </p>
            ) : (
              <p className="mt-2 text-sm text-sky-100">Verify a demonstration journey to unlock all companion tools.</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setReducedMotion(!reducedMotion)}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              {reducedMotion ? 'Motion: Reduced' : 'Motion: Standard'}
            </button>
            <button
              type="button"
              onClick={() => navigate('admin')}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5" /> Admin Oversight
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 rounded-xl bg-slate-900/40 hover:bg-slate-900/60 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Verification Quick Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-sm text-slate-700">
            <strong>Identity Notice:</strong> Application Passenger IDs are strictly for RailSaathi demonstration workflows and do not prove official government identity.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('verify-id')}
            className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
          >
            Passenger ID Check
          </button>
          <button
            type="button"
            onClick={() => navigate('swap-history')}
            className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
          >
            Swap History
          </button>
        </div>
      </div>

      {/* 8 Dashboard Service Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => navigate(c.id)}
              className="text-left bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.accent} text-white flex items-center justify-center`}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-mono-tabular text-slate-500 truncate max-w-[140px]">
                    {c.meta}
                  </span>
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700">
                  {c.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{c.desc}</p>
              </div>
              <span className="mt-4 text-xs font-semibold text-blue-700">Open →</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
