import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  Journey,
  NotificationItem,
  PassengerPublic,
  Seat,
  Train,
} from '../shared/types';

export type PageId =
  | 'home'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'my-journey'
  | 'verify-id'
  | 'seat-swap'
  | 'swap-history'
  | 'coach-navigator'
  | 'journey-circle'
  | 'food'
  | 'saathi-ai'
  | 'assistance'
  | 'notifications'
  | 'admin';

export interface JourneyBundle {
  journey: Journey;
  seat?: Seat;
  train?: Train;
}

interface AppContextValue {
  page: PageId;
  navigate: (p: PageId) => void;
  passenger: PassengerPublic | null;
  token: string | null;
  journeys: JourneyBundle[];
  activeJourney: JourneyBundle | null;
  notifications: NotificationItem[];
  unreadCount: number;
  reducedMotion: boolean;
  setReducedMotion: (val: boolean) => void;
  loginSuccess: (passenger: PassengerPublic, token: string) => void;
  switchDemoPassenger: (passengerId: string) => Promise<void>;
  logout: () => void;
  refreshPassengerData: () => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_KEY = 'railsaathi_auth_v1';

const VALID_PAGES: PageId[] = [
  'home',
  'login',
  'register',
  'dashboard',
  'my-journey',
  'verify-id',
  'seat-swap',
  'swap-history',
  'coach-navigator',
  'journey-circle',
  'food',
  'saathi-ai',
  'assistance',
  'notifications',
  'admin',
];

function getInitialPage(): PageId {
  const params = new URLSearchParams(window.location.search);
  const hash = window.location.hash.replace(/^#\/?/, '') as PageId;
  if (VALID_PAGES.includes(hash)) return hash;
  if (params.get('autostart') === '1') return 'dashboard';
  return 'home';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<PageId>(getInitialPage);
  const [passenger, setPassenger] = useState<PassengerPublic | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return (JSON.parse(saved) as { passenger: PassengerPublic }).passenger;
    } catch {
      // ignore
    }
    return null;
  });
  const [token, setToken] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return (JSON.parse(saved) as { token: string }).token;
    } catch {
      // ignore
    }
    return null;
  });
  const [journeys, setJourneys] = useState<JourneyBundle[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });

  const navigate = useCallback((nextPage: PageId) => {
    setPage(nextPage);
    window.location.hash = `#/${nextPage}`;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace(/^#\/?/, '') as PageId;
      if (VALID_PAGES.includes(hash)) {
        setPage(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshPassengerData = useCallback(async () => {
    const targetId = passenger?.passengerId;
    if (!targetId) {
      setJourneys([]);
      setNotifications([]);
      return;
    }
    try {
      const [jRes, nRes] = await Promise.all([
        fetch(`/api/journeys/passenger/${encodeURIComponent(targetId)}`),
        fetch(`/api/notifications/${encodeURIComponent(targetId)}`),
      ]);
      if (jRes.ok) {
        const jData = (await jRes.json()) as { journeys: JourneyBundle[] };
        setJourneys(jData.journeys ?? []);
      }
      if (nRes.ok) {
        const nData = (await nRes.json()) as { notifications: NotificationItem[] };
        setNotifications(nData.notifications ?? []);
      }
    } catch {
      // ignore transient network errors
    }
  }, [passenger?.passengerId]);

  useEffect(() => {
    refreshPassengerData();
  }, [refreshPassengerData]);

  // Real-time SSE notifications listener
  useEffect(() => {
    if (!passenger?.passengerId) return;
    const evtSource = new EventSource(`/api/notifications/stream/${encodeURIComponent(passenger.passengerId)}`);
    evtSource.addEventListener('notification', (event) => {
      try {
        const notif = JSON.parse((event as MessageEvent).data) as NotificationItem;
        setNotifications((prev) => {
          if (prev.some((x) => x.notificationId === notif.notificationId)) return prev;
          return [notif, ...prev];
        });
      } catch {
        // ignore malformed event
      }
    });
    return () => {
      evtSource.close();
    };
  }, [passenger?.passengerId]);

  const loginSuccess = useCallback((pax: PassengerPublic, tok: string) => {
    setPassenger(pax);
    setToken(tok);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ passenger: pax, token: tok }));
  }, []);

  const switchDemoPassenger = useCallback(
    async (passengerId: string) => {
      const res = await fetch('/api/auth/demo-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passengerId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { passenger: PassengerPublic; token: string };
        loginSuccess(data.passenger, data.token);
      }
    },
    [loginSuccess],
  );

  const logout = useCallback(() => {
    setPassenger(null);
    setToken(null);
    setJourneys([]);
    setNotifications([]);
    localStorage.removeItem(STORAGE_KEY);
    navigate('home');
  }, [navigate]);

  const markNotificationRead = useCallback(async (notificationId: string) => {
    await fetch(`/api/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'POST' });
    setNotifications((prev) =>
      prev.map((n) => (n.notificationId === notificationId ? { ...n, readStatus: true } : n)),
    );
  }, []);

  // Auto-load RS-PASS-1001 if user opens with ?autostart=1 and has no session yet
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !passenger) {
      switchDemoPassenger('RS-PASS-1001');
    }
  }, [passenger, switchDemoPassenger]);

  const activeJourney = journeys[0] ?? null;
  const unreadCount = notifications.filter((n) => !n.readStatus).length;

  return (
    <AppContext.Provider
      value={{
        page,
        navigate,
        passenger,
        token,
        journeys,
        activeJourney,
        notifications,
        unreadCount,
        reducedMotion,
        setReducedMotion,
        loginSuccess,
        switchDemoPassenger,
        logout,
        refreshPassengerData,
        markNotificationRead,
      }}
    >
      <div className={reducedMotion ? 'reduced-motion min-h-screen flex flex-col' : 'min-h-screen flex flex-col'}>
        {children}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
