import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { SaathiAiWidget } from './components/SaathiAiWidget';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyJourneyPage } from './pages/MyJourneyPage';
import { SeatSwapPage } from './pages/SeatSwapPage';
import { CoachNavigatorPage } from './pages/CoachNavigatorPage';
import { JourneyCirclePage } from './pages/JourneyCirclePage';
import { FoodOnTrackPage } from './pages/FoodOnTrackPage';
import {
  AdminDashboardPage,
  AssistancePage,
  NotificationsPage,
  SaathiAiPage,
} from './pages/AssistanceAndSupportPages';

function PageView() {
  const { page, navigate } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F9FC]">
      <Navbar />
      <main className="flex-1">
        {page === 'home' && <LandingPage />}
        {page === 'login' && <AuthPage initialMode="login" />}
        {page === 'register' && <AuthPage initialMode="register" />}
        {page === 'dashboard' && <DashboardPage />}
        {page === 'my-journey' && <MyJourneyPage />}
        {page === 'verify-id' && <MyJourneyPage verificationOnly />}
        {page === 'seat-swap' && <SeatSwapPage />}
        {page === 'swap-history' && <SeatSwapPage initialTab="history" />}
        {page === 'coach-navigator' && <CoachNavigatorPage />}
        {page === 'journey-circle' && <JourneyCirclePage />}
        {page === 'food' && <FoodOnTrackPage />}
        {page === 'saathi-ai' && <SaathiAiPage />}
        {page === 'assistance' && <AssistancePage />}
        {page === 'notifications' && <NotificationsPage />}
        {page === 'admin' && <AdminDashboardPage />}
      </main>

      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-[1400px] mx-auto px-4 lg:px-8 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-600">
          <div>
            <p className="font-display font-bold text-slate-900">
              RAIL SAATHI – Smart Railway Passenger Companion
            </p>
            <p className="mt-0.5">
              Academic Demonstration Mode · Sample data only. Official berth reassignment is subject to applicable railway rules and authorization.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 font-medium md:pr-20">
            <button type="button" onClick={() => navigate('seat-swap')} className="hover:text-blue-700">
              Smart Seat Swap
            </button>
            <button type="button" onClick={() => navigate('coach-navigator')} className="hover:text-blue-700">
              Coach Navigator
            </button>
            <button type="button" onClick={() => navigate('assistance')} className="hover:text-blue-700">
              Emergency Support
            </button>
            <button type="button" onClick={() => navigate('admin')} className="hover:text-blue-700">
              Admin Oversight
            </button>
          </div>
        </div>
      </footer>

      <SaathiAiWidget />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <PageView />
    </AppProvider>
  );
}
