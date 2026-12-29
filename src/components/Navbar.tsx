import { useState } from 'react';
import { Bell, Menu, TrainFront, X } from 'lucide-react';
import { useApp, type PageId } from '../context/AppContext';

const NAV_ITEMS: Array<{ id: PageId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'my-journey', label: 'My Journey' },
  { id: 'seat-swap', label: 'Seat Swap' },
  { id: 'coach-navigator', label: 'Coach Navigator' },
  { id: 'journey-circle', label: 'Journey Circle' },
  { id: 'food', label: 'Food' },
  { id: 'assistance', label: 'Assistance' },
];

export function Navbar() {
  const { page, navigate, passenger, unreadCount } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id: PageId) => {
    navigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-md"
        >
          <span className="w-9 h-9 rounded-lg bg-gradient-to-br from-blue-700 to-sky-500 text-white flex items-center justify-center shadow-sm">
            <TrainFront className="w-5 h-5" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            RAIL SAATHI
          </span>
        </button>

        {/* Zone 2: Primary Single-Line Navigation Links */}
        <nav aria-label="Main Navigation" className="hidden lg:flex items-center gap-5">
          {NAV_ITEMS.map((item) => {
            const active =
              page === item.id ||
              (item.id === 'seat-swap' && (page === 'swap-history' || page === 'verify-id'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-blue-700 border-blue-700'
                    : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action / Account */}
        <div className="flex items-center gap-3 shrink-0">
          {passenger ? (
            <>
              <button
                type="button"
                onClick={() => handleNav('notifications')}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-orange-500 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                Dashboard
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('login')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                page === item.id ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
          <div className="pt-2 border-t border-slate-100 flex gap-2">
            <button
              type="button"
              onClick={() => handleNav(passenger ? 'dashboard' : 'login')}
              className="flex-1 px-3 py-2.5 rounded-lg text-sm font-semibold bg-blue-700 text-white"
            >
              {passenger ? 'Passenger Dashboard' : 'Login / Register'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
