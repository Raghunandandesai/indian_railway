import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  Compass,
  ShieldCheck,
  Users,
  Utensils,
  Bot,
  LifeBuoy,
  ArrowRight,
} from 'lucide-react';
import { RailwayHeroCanvas } from '../three/RailwayHeroCanvas';
import { useApp, type PageId } from '../context/AppContext';

const CAPABILITIES: Array<{
  id: PageId;
  title: string;
  subtitle: string;
  accent: string;
  icon: typeof ArrowLeftRight;
}> = [
  {
    id: 'seat-swap',
    title: 'Smart Mutual Seat Swap',
    subtitle: 'Verify your journey, match with compatible co-passengers, and confirm berth exchanges with explicit mutual consent.',
    accent: 'from-blue-600 to-sky-500',
    icon: ArrowLeftRight,
  },
  {
    id: 'coach-navigator',
    title: '3D Coach Navigator',
    subtitle: 'Explore a 72-berth sleeper coach in interactive 3D and follow an animated aisle route from entrance to your berth.',
    accent: 'from-violet-600 to-indigo-500',
    icon: Compass,
  },
  {
    id: 'journey-circle',
    title: 'My Journey Circle',
    subtitle: 'Share curated journey milestones with trusted family members using revocable permissions and a live stage timeline.',
    accent: 'from-emerald-600 to-teal-500',
    icon: Users,
  },
  {
    id: 'food',
    title: 'Food on Track',
    subtitle: 'Browse Veg and Non-Veg meals, schedule station-linked delivery to your berth, and track preparation stages.',
    accent: 'from-orange-500 to-amber-500',
    icon: Utensils,
  },
  {
    id: 'saathi-ai',
    title: 'Saathi AI Companion',
    subtitle: 'Ask questions about seat exchange steps, Passenger ID validation, coach layout, or emergency assistance.',
    accent: 'from-sky-600 to-cyan-500',
    icon: Bot,
  },
  {
    id: 'assistance',
    title: 'Emergency & Support',
    subtitle: 'Log categorized assistance requests linked to your coach and berth alongside official railway helpline channels.',
    accent: 'from-rose-600 to-orange-600',
    icon: LifeBuoy,
  },
];

export function LandingPage() {
  const { navigate, passenger, reducedMotion } = useApp();

  return (
    <div className="flex flex-col">
      {/* Full-Viewport 3D Railway Hero */}
      <section className="relative w-full h-[640px] lg:h-[700px] bg-sky-100 overflow-hidden">
        <RailwayHeroCanvas reducedMotion={reducedMotion} />

        {/* Crisp Hero Card Overlay positioned top-left so center 3D moving train remains unobstructed */}
        <div className="pointer-events-none absolute inset-0 max-w-[1400px] mx-auto px-4 lg:px-8 pt-8 lg:pt-12 flex flex-col justify-start">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-auto max-w-md bg-white/95 border border-slate-200 rounded-2xl p-5 lg:p-6 shadow-xl"
          >
            <p className="text-xs font-semibold text-blue-700 tracking-wide">
              Smart Railway Passenger Companion · Academic Demonstration Platform
            </p>
            <h1 className="mt-2 font-display text-3xl lg:text-5xl font-extrabold tracking-tight text-slate-900 text-balance">
              RAIL SAATHI
            </h1>
            <p className="mt-2 text-lg lg:text-xl font-semibold text-blue-800">
              Your Journey, Your Comfort, Your Companion.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              One Platform. Every Railway Journey.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(passenger ? 'dashboard' : 'seat-swap')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-700 to-sky-600 text-white text-sm font-semibold shadow-sm hover:from-blue-800 hover:to-sky-700 transition-all whitespace-nowrap"
              >
                Explore RailSaathi
              </button>
              <button
                type="button"
                onClick={() => navigate('my-journey')}
                className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-semibold shadow-sm hover:bg-orange-600 transition-all whitespace-nowrap"
              >
                Find My Journey
              </button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Primary Spotlight: Mutual Seat Swapping System */}
      <section className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-14">
        <div className="bg-gradient-to-br from-blue-900 via-blue-800 to-sky-700 rounded-3xl p-8 lg:p-10 text-white grid lg:grid-cols-12 gap-8 items-center shadow-lg">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-xs font-semibold text-sky-200">
              Primary Module · Mutual Consent &amp; Optimistic Locking
            </p>
            <h2 className="font-display text-2xl lg:text-4xl font-bold text-balance">
              SMART SEAT SWAP
            </h2>
            <p className="text-sky-100 text-base max-w-2xl">
              Find a compatible passenger. Request a swap. Exchange with mutual consent. Every swap validates Passenger IDs, journey segments, and explicit approval from both travellers.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('seat-swap')}
                className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                Launch Smart Seat Swap <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('login')}
                className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Try Demo Accounts
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 text-sm">
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4">
              <p className="font-mono-tabular text-xs text-sky-200">Step 01</p>
              <p className="font-display font-semibold mt-1">Verify Journey</p>
              <p className="text-xs text-sky-100 mt-1">Check RS-PASS ID, train, PNR ref, coach &amp; berth.</p>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4">
              <p className="font-mono-tabular text-xs text-sky-200">Step 02</p>
              <p className="font-display font-semibold mt-1">Smart Match</p>
              <p className="text-xs text-sky-100 mt-1">Match compatible segments &amp; berth preferences.</p>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4">
              <p className="font-mono-tabular text-xs text-sky-200">Step 03</p>
              <p className="font-display font-semibold mt-1">Mutual Consent</p>
              <p className="text-xs text-sky-100 mt-1">Both passengers review and explicitly approve.</p>
            </div>
            <div className="bg-white/10 border border-white/15 rounded-2xl p-4">
              <p className="font-mono-tabular text-xs text-sky-200">Step 04</p>
              <p className="font-display font-semibold mt-1">3D Swap Visual</p>
              <p className="text-xs text-sky-100 mt-1">Atomic record update with 3D berth exchange view.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Services Grid */}
      <section className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 pb-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl lg:text-3xl font-bold text-slate-900">
              Complete Passenger Companion Suite
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explore every interactive service built into Rail Saathi.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Clearly labelled demonstration data · No fabricated official railway connections</span>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.id}
                type="button"
                onClick={() => navigate(cap.id)}
                className="text-left bg-white border border-slate-200 rounded-2xl p-6 hover:shadow-lg hover:-translate-y-0.5 transition-all group flex flex-col justify-between"
              >
                <div>
                  <div
                    className={`w-11 h-11 rounded-xl bg-gradient-to-br ${cap.accent} text-white flex items-center justify-center shadow-sm`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                    {cap.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{cap.subtitle}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                  Open Module <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
