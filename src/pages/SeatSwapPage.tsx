import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SeatSwap3DCanvas } from '../three/SeatSwap3DCanvas';
import type {
  BerthType,
  ExchangeTransaction,
  Journey,
  Seat,
  SeatExchangeRequest,
  SeatMatchCandidate,
  SwapRequestStatus,
} from '../shared/types';

type DashboardTab =
  | 'my'
  | 'incoming'
  | 'matching'
  | 'accepted'
  | 'rejected'
  | 'cancelled'
  | 'history';

const STATUS_BADGE: Record<SwapRequestStatus, string> = {
  PENDING: 'bg-orange-100 text-orange-800 border-orange-300',
  MATCHED_AWAITING_CONSENT: 'bg-orange-100 text-orange-800 border-orange-300',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  REJECTED: 'bg-red-100 text-red-800 border-red-300',
  CANCELLED: 'bg-slate-200 text-slate-700 border-slate-300',
  COMPLETED: 'bg-blue-100 text-blue-800 border-blue-300',
  EXPIRED: 'bg-slate-200 text-slate-600 border-slate-300',
};

export function SeatSwapPage({ initialTab = 'my' }: { initialTab?: DashboardTab }) {
  const { passenger, activeJourney, switchDemoPassenger, refreshPassengerData, navigate } = useApp();

  // Step A: Verification state
  const [passengerId, setPassengerId] = useState(passenger?.passengerId ?? 'RS-PASS-1001');
  const [trainNumber, setTrainNumber] = useState(activeJourney?.journey.trainNumber ?? '12627');
  const [trainName, setTrainName] = useState(activeJourney?.journey.trainName ?? 'Sample Express');
  const [journeyDate, setJourneyDate] = useState(activeJourney?.journey.journeyDate ?? '15-12-2026');
  const [pnrReference, setPnrReference] = useState(activeJourney?.journey.pnrReference ?? 'PNR-DEMO-8841');
  const [boardingStation, setBoardingStation] = useState(activeJourney?.journey.boardingStation ?? 'Bengaluru');
  const [destinationStation, setDestinationStation] = useState(activeJourney?.journey.destinationStation ?? 'Chennai');
  const [coachNumber, setCoachNumber] = useState(activeJourney?.seat?.coachNumber ?? 'S3');
  const [berthNumber, setBerthNumber] = useState(String(activeJourney?.seat?.berthNumber ?? '42'));
  const [preferredBerth, setPreferredBerth] = useState<BerthType>('Lower');
  const [preferredCoach, setPreferredCoach] = useState('S3');
  const [reason, setReason] = useState('Medical convenience');

  const [verifiedData, setVerifiedData] = useState<{
    passengerName: string;
    passengerId: string;
    journey: Journey;
    seat: Seat;
  } | null>(null);
  const [verifyError, setVerifyError] = useState('');

  // Step B & C: Request + Matches
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [approvedTx, setApprovedTx] = useState<ExchangeTransaction | null>(null);

  // Dashboard lists
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [dashData, setDashData] = useState<{
    myRequests: SeatExchangeRequest[];
    incomingRequests: SeatExchangeRequest[];
    matchingPassengers: SeatMatchCandidate[];
    acceptedRequests: SeatExchangeRequest[];
    rejectedRequests: SeatExchangeRequest[];
    cancelledRequests: SeatExchangeRequest[];
    history: ExchangeTransaction[];
  }>({
    myRequests: [],
    incomingRequests: [],
    matchingPassengers: [],
    acceptedRequests: [],
    rejectedRequests: [],
    cancelledRequests: [],
    history: [],
  });

  useEffect(() => {
    if (passenger && activeJourney) {
      setPassengerId(passenger.passengerId);
      setTrainNumber(activeJourney.journey.trainNumber);
      setTrainName(activeJourney.journey.trainName);
      setJourneyDate(activeJourney.journey.journeyDate);
      setPnrReference(activeJourney.journey.pnrReference);
      setBoardingStation(activeJourney.journey.boardingStation);
      setDestinationStation(activeJourney.journey.destinationStation);
      if (activeJourney.seat) {
        setCoachNumber(activeJourney.seat.coachNumber);
        setBerthNumber(String(activeJourney.seat.berthNumber));
        setPreferredCoach(activeJourney.seat.coachNumber);
      }
    }
  }, [passenger, activeJourney]);

  const loadDashboard = useCallback(async () => {
    const pid = passenger?.passengerId ?? passengerId;
    if (!pid) return;
    try {
      const res = await fetch(`/api/seat-exchange/dashboard/${encodeURIComponent(pid)}`);
      if (res.ok) {
        const data = await res.json();
        setDashData(data);
      }
    } catch {
      // ignore
    }
  }, [passenger?.passengerId, passengerId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleVerifyJourney = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    setVerifiedData(null);
    setActionBanner(null);

    try {
      const res = await fetch('/api/journeys/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passengerId,
          trainNumber,
          trainName,
          journeyDate,
          pnrReference,
          boardingStation,
          destinationStation,
          coachNumber,
          berthNumber: Number(berthNumber),
        }),
      });
      const data = (await res.json()) as {
        valid?: boolean;
        error?: string;
        passenger?: { fullName: string; passengerId: string };
        journey?: Journey;
        seat?: Seat;
      };
      if (!res.ok || !data.valid || !data.passenger || !data.journey || !data.seat) {
        setVerifyError(data.error ?? 'Verification failed.');
        return;
      }
      setVerifiedData({
        passengerName: data.passenger.fullName,
        passengerId: data.passenger.passengerId,
        journey: data.journey,
        seat: data.seat,
      });
    } catch {
      setVerifyError('Network error during verification.');
    }
  };

  const handleSubmitSwapRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (!verifiedData) {
      setActionBanner({ type: 'error', text: 'Please click VERIFY MY JOURNEY before submitting a swap request.' });
      return;
    }
    setActionBanner(null);
    try {
      const res = await fetch('/api/seat-exchange/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          passengerId: verifiedData.passengerId,
          journeyId: verifiedData.journey.journeyId,
          preferredCoach,
          preferredBerth,
          reason,
        }),
      });
      const data = (await res.json()) as {
        request?: SeatExchangeRequest;
        matches?: SeatMatchCandidate[];
        error?: string;
      };
      if (!res.ok || !data.request) {
        setActionBanner({ type: 'error', text: data.error ?? 'Could not submit seat swap request.' });
        return;
      }
      setActionBanner({
        type: 'success',
        text: `Swap request ${data.request.requestId} submitted. Found ${data.matches?.length ?? 0} compatible passenger(s) for mutual review.`,
      });
      setActiveTab('matching');
      await loadDashboard();
    } catch {
      setActionBanner({ type: 'error', text: 'Network error submitting request.' });
    }
  };

  const handleProposeMatch = async (myReq: SeatExchangeRequest, candidate: SeatMatchCandidate) => {
    setActionBanner(null);
    const res = await fetch(`/api/seat-exchange/propose/${encodeURIComponent(myReq.requestId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateRequestId: candidate.candidateRequestId,
        expectedVersion: myReq.version,
      }),
    });
    const data = (await res.json()) as { request?: SeatExchangeRequest; error?: string };
    if (!res.ok) {
      setActionBanner({ type: 'error', text: data.error ?? 'Failed to propose swap.' });
      return;
    }
    setActionBanner({
      type: 'success',
      text: `Swap proposal sent to ${candidate.passengerName} (${candidate.passengerId}). Explicit mutual consent from ${candidate.passengerName} is required before confirmation.`,
    });
    setActiveTab('my');
    await loadDashboard();
  };

  const handleAcceptSwap = async (req: SeatExchangeRequest) => {
    setActionBanner(null);
    const pid = passenger?.passengerId ?? req.targetPassengerId ?? '';
    const res = await fetch(`/api/seat-exchange/accept/${encodeURIComponent(req.requestId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        approvingPassengerId: pid,
        expectedVersion: req.version,
      }),
    });
    const data = (await res.json()) as {
      approved?: boolean;
      transaction?: ExchangeTransaction;
      banner?: string;
      error?: string;
    };
    if (!res.ok || !data.approved) {
      setActionBanner({ type: 'error', text: data.error ?? 'Could not approve swap.' });
      return;
    }
    setApprovedTx(data.transaction ?? null);
    setActionBanner({
      type: 'success',
      text: data.banner ?? 'SEAT EXCHANGE REQUEST APPROVED!',
    });
    await refreshPassengerData();
    await loadDashboard();
  };

  const handleRejectSwap = async (req: SeatExchangeRequest) => {
    await fetch(`/api/seat-exchange/reject/${encodeURIComponent(req.requestId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passengerId: passenger?.passengerId }),
    });
    setActionBanner({ type: 'success', text: `Request ${req.requestId} declined.` });
    await loadDashboard();
  };

  const handleCancelSwap = async (req: SeatExchangeRequest) => {
    await fetch(`/api/seat-exchange/cancel/${encodeURIComponent(req.requestId)}`, {
      method: 'POST',
    });
    setActionBanner({ type: 'success', text: `Request ${req.requestId} cancelled.` });
    await loadDashboard();
  };

  const activeMyRequest = dashData.myRequests.find(
    (r) => r.requestStatus === 'PENDING' || r.requestStatus === 'MATCHED_AWAITING_CONSENT',
  );

  // Determine 3D visualizer participants
  const visualPair = approvedTx
    ? {
        aName: approvedTx.passengerAName,
        aSeat: approvedTx.passengerAOldSeat.split(' (')[0].replace(' / Berth ', ' · '),
        bName: approvedTx.passengerBName,
        bSeat: approvedTx.passengerBOldSeat.split(' (')[0].replace(' / Berth ', ' · '),
        approved: true,
      }
    : activeMyRequest && activeMyRequest.targetPassengerName
      ? {
          aName: activeMyRequest.requesterName,
          aSeat: `${activeMyRequest.currentCoach} · ${activeMyRequest.currentBerthNumber}`,
          bName: activeMyRequest.targetPassengerName,
          bSeat: `${activeMyRequest.targetCoach ?? 'S3'} · ${activeMyRequest.targetBerthNumber ?? 38}`,
          approved: false,
        }
      : dashData.incomingRequests[0]
        ? {
            aName: dashData.incomingRequests[0].requesterName,
            aSeat: `${dashData.incomingRequests[0].currentCoach} · ${dashData.incomingRequests[0].currentBerthNumber}`,
            bName: dashData.incomingRequests[0].targetPassengerName ?? 'You',
            bSeat: `${dashData.incomingRequests[0].targetCoach ?? 'S3'} · ${dashData.incomingRequests[0].targetBerthNumber ?? 38}`,
            approved: false,
          }
        : {
            aName: 'Aarav Sharma',
            aSeat: 'S3 · 42',
            bName: 'Mohammed Suhaan',
            bSeat: 'S3 · 38',
            approved: false,
          };

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-600">
            Primary Module · Fictional Sample Demonstration Records
          </p>
          <h1 className="font-display text-3xl lg:text-4xl font-extrabold text-slate-900 mt-1">
            SMART SEAT SWAP
          </h1>
          <p className="text-sm lg:text-base text-slate-600 mt-1">
            Find a compatible passenger. Request a swap. Exchange with mutual consent.
          </p>
        </div>

        {/* Demo Account Quick Switcher for Mutual Consent Testing */}
        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2">
          <span className="text-xs font-medium text-slate-600">
            Demo Perspective ({passenger?.passengerId ?? 'Guest'}):
          </span>
          <button
            type="button"
            onClick={() => switchDemoPassenger('RS-PASS-1001')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
              passenger?.passengerId === 'RS-PASS-1001'
                ? 'bg-blue-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Aarav (RS-PASS-1001)
          </button>
          <button
            type="button"
            onClick={() => switchDemoPassenger('RS-PASS-1002')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-lg ${
              passenger?.passengerId === 'RS-PASS-1002'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Suhaan (RS-PASS-1002)
          </button>
        </div>
      </div>

      {actionBanner && (
        <div
          role={actionBanner.type === 'error' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl border flex items-center gap-3 text-sm font-medium ${
            actionBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {actionBanner.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
          )}
          <span>{actionBanner.text}</span>
        </div>
      )}

      {/* Approved Swap Celebration Card + Official Disclaimer */}
      {approvedTx && (
        <div className="bg-gradient-to-r from-emerald-700 to-teal-600 text-white rounded-2xl p-6 shadow-lg space-y-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-amber-300" />
            <h2 className="font-display text-xl font-extrabold">SEAT EXCHANGE REQUEST APPROVED!</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 text-sm bg-white/10 rounded-xl p-4">
            <div>
              <p className="text-emerald-100 text-xs">{approvedTx.passengerAName} ({approvedTx.passengerA})</p>
              <p className="font-mono-tabular font-semibold mt-0.5">
                {approvedTx.passengerAOldSeat} → {approvedTx.passengerANewSeat}
              </p>
            </div>
            <div>
              <p className="text-emerald-100 text-xs">{approvedTx.passengerBName} ({approvedTx.passengerB})</p>
              <p className="font-mono-tabular font-semibold mt-0.5">
                {approvedTx.passengerBOldSeat} → {approvedTx.passengerBNewSeat}
              </p>
            </div>
          </div>
          <p className="text-xs text-emerald-100">
            <strong>Notice:</strong> Official berth reassignment is subject to applicable railway rules and authorization.
          </p>
        </div>
      )}

      {/* Step A & Step B Grid */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* A. Passenger Journey Verification */}
        <form
          onSubmit={handleVerifyJourney}
          className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900">A. Verify My Journey</h2>
            <span className="text-xs text-slate-500">Fictional sample data</span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ss-pid" className="block text-xs font-semibold text-slate-700 mb-1">
                RailSaathi Passenger ID
              </label>
              <input
                id="ss-pid"
                type="text"
                value={passengerId}
                onChange={(e) => setPassengerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="ss-pnr" className="block text-xs font-semibold text-slate-700 mb-1">
                PNR / Journey Reference
              </label>
              <input
                id="ss-pnr"
                type="text"
                value={pnrReference}
                onChange={(e) => setPnrReference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="ss-tnum" className="block text-xs font-semibold text-slate-700 mb-1">
                Train Number
              </label>
              <input
                id="ss-tnum"
                type="text"
                value={trainNumber}
                onChange={(e) => setTrainNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="ss-tname" className="block text-xs font-semibold text-slate-700 mb-1">
                Train Name
              </label>
              <input
                id="ss-tname"
                type="text"
                value={trainName}
                onChange={(e) => setTrainName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ss-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Journey Date
              </label>
              <input
                id="ss-date"
                type="text"
                value={journeyDate}
                onChange={(e) => setJourneyDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="ss-coach" className="block text-xs font-semibold text-slate-700 mb-1">
                  Coach
                </label>
                <input
                  id="ss-coach"
                  type="text"
                  value={coachNumber}
                  onChange={(e) => setCoachNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="ss-berth" className="block text-xs font-semibold text-slate-700 mb-1">
                  Berth
                </label>
                <input
                  id="ss-berth"
                  type="number"
                  value={berthNumber}
                  onChange={(e) => setBerthNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ss-board" className="block text-xs font-semibold text-slate-700 mb-1">
                Boarding Station
              </label>
              <input
                id="ss-board"
                type="text"
                value={boardingStation}
                onChange={(e) => setBoardingStation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ss-dest" className="block text-xs font-semibold text-slate-700 mb-1">
                Destination Station
              </label>
              <input
                id="ss-dest"
                type="text"
                value={destinationStation}
                onChange={(e) => setDestinationStation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
          >
            VERIFY MY JOURNEY
          </button>

          {verifyError && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{verifyError}</span>
            </div>
          )}

          {verifiedData && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Verified: {verifiedData.passengerName} ({verifiedData.passengerId})</span>
              </div>
              <p className="font-mono-tabular">
                Train {verifiedData.journey.trainNumber} · {verifiedData.journey.trainName} · {verifiedData.journey.journeyDate}
              </p>
              <p>
                {verifiedData.journey.boardingStation} → {verifiedData.journey.destinationStation} · Coach{' '}
                {verifiedData.seat.coachNumber} · Berth {verifiedData.seat.berthNumber} ({verifiedData.seat.berthType})
              </p>
            </div>
          )}
        </form>

        {/* B. Seat Swap Request + Interactive 3D Exchange Preview */}
        <div className="lg:col-span-6 space-y-6">
          <form
            onSubmit={handleSubmitSwapRequest}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900">B. Submit Seat Swap Request</h2>
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="ss-pref-coach" className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Coach
                </label>
                <select
                  id="ss-pref-coach"
                  value={preferredCoach}
                  onChange={(e) => setPreferredCoach(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="S3">Coach S3</option>
                  <option value="S4">Coach S4</option>
                  <option value="B2">Coach B2</option>
                  <option value="Any">Any Compatible Coach</option>
                </select>
              </div>
              <div>
                <label htmlFor="ss-pref-berth" className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Berth Type
                </label>
                <select
                  id="ss-pref-berth"
                  value={preferredBerth}
                  onChange={(e) => setPreferredBerth(e.target.value as BerthType)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="Lower">Lower berth</option>
                  <option value="Middle">Middle berth</option>
                  <option value="Upper">Upper berth</option>
                  <option value="Side Lower">Side lower</option>
                  <option value="Side Upper">Side upper</option>
                  <option value="Any">Any available compatible berth</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="ss-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                Reason for requesting a seat exchange (optional)
              </label>
              <select
                id="ss-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="Medical convenience">Medical convenience</option>
                <option value="Travelling with family">Travelling with family</option>
                <option value="Travelling with children">Travelling with children</option>
                <option value="Personal preference">Personal preference</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={!verifiedData}
              className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
            >
              {verifiedData ? 'Submit Seat Swap Request & Find Matches' : 'Verify Journey First to Submit'}
            </button>
          </form>

          {/* 3D Seat Exchange Animation */}
          <SeatSwap3DCanvas
            passengerAName={visualPair.aName}
            berthALabel={visualPair.aSeat}
            passengerBName={visualPair.bName}
            berthBLabel={visualPair.bSeat}
            swapApproved={visualPair.approved}
          />
        </div>
      </div>

      {/* Seat Swap Dashboard Tabs */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Seat Swap Dashboard</h2>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                ['my', `My Requests (${dashData.myRequests.length})`],
                ['incoming', `Incoming (${dashData.incomingRequests.length})`],
                ['matching', `Matches (${dashData.matchingPassengers.length})`],
                ['accepted', `Accepted (${dashData.acceptedRequests.length})`],
                ['rejected', `Rejected (${dashData.rejectedRequests.length})`],
                ['cancelled', `Cancelled (${dashData.cancelledRequests.length})`],
                ['history', `History (${dashData.history.length})`],
              ] as Array<[DashboardTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  activeTab === key ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Matching Passengers Tab */}
        {activeTab === 'matching' && (
          <div className="space-y-3">
            {dashData.matchingPassengers.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No active matches yet. Verify your journey and submit a swap request above to run the matching algorithm.
              </p>
            ) : (
              dashData.matchingPassengers.map((m) => (
                <div
                  key={m.candidateRequestId}
                  className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-emerald-700 text-xs font-bold">
                      <UserCheck className="w-4 h-4" />
                      <span>MATCH FOUND · {m.compatibilityScore}% Compatibility</span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {m.passengerName} ({m.passengerId})
                    </p>
                    <p className="text-xs text-slate-600 font-mono-tabular">
                      Train {m.trainNumber} {m.trainName} · {m.journeyDate} · Coach {m.coachNumber} · Berth {m.berthNumber} ({m.berthType})
                    </p>
                    <p className="text-xs text-slate-600">
                      Preferred Berth: {m.preferredBerth} · Reason: {m.reason} · {m.compatibilityNote}
                    </p>
                  </div>

                  {activeMyRequest && (
                    <button
                      type="button"
                      onClick={() => handleProposeMatch(activeMyRequest, m)}
                      className="px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <ArrowLeftRight className="w-4 h-4" /> Request Mutual Swap
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Incoming Requests Tab */}
        {activeTab === 'incoming' && (
          <div className="space-y-3">
            {dashData.incomingRequests.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No incoming mutual consent requests for {passenger?.passengerId ?? passengerId}. (Tip: Switch to Mohammed Suhaan RS-PASS-1002 after sending a proposal from Aarav RS-PASS-1001 to test mutual consent!)
              </p>
            ) : (
              dashData.incomingRequests.map((r) => (
                <div
                  key={r.requestId}
                  className="p-4 rounded-2xl border border-orange-200 bg-orange-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-md border ${STATUS_BADGE[r.requestStatus]}`}>
                      Pending Mutual Consent
                    </span>
                    <p className="font-display text-base font-bold text-slate-900">
                      Swap Proposal from {r.requesterName} ({r.requesterId})
                    </p>
                    <p className="text-xs text-slate-600 font-mono-tabular">
                      Offering Coach {r.currentCoach} Berth {r.currentBerthNumber} ({r.currentBerthType}) ↔ Your Coach {r.targetCoach} Berth {r.targetBerthNumber} ({r.targetBerthType})
                    </p>
                    <p className="text-xs text-slate-600">Reason: {r.reason}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAcceptSwap(r)}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      Accept &amp; Consent
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRejectSwap(r)}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* My / Accepted / Rejected / Cancelled Request Lists */}
        {(activeTab === 'my' || activeTab === 'accepted' || activeTab === 'rejected' || activeTab === 'cancelled') && (
          <div className="space-y-3">
            {(activeTab === 'my'
              ? dashData.myRequests
              : activeTab === 'accepted'
                ? dashData.acceptedRequests
                : activeTab === 'rejected'
                  ? dashData.rejectedRequests
                  : dashData.cancelledRequests
            ).length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No requests in this category.</p>
            ) : (
              (activeTab === 'my'
                ? dashData.myRequests
                : activeTab === 'accepted'
                  ? dashData.acceptedRequests
                  : activeTab === 'rejected'
                    ? dashData.rejectedRequests
                    : dashData.cancelledRequests
              ).map((r) => (
                <div
                  key={r.requestId}
                  className="p-4 rounded-2xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-md border ${STATUS_BADGE[r.requestStatus]}`}>
                        {r.requestStatus}
                      </span>
                      <span className="text-xs font-mono-tabular text-slate-500">{r.requestId}</span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-900">
                      {r.trainNumber} {r.trainName} · Coach {r.currentCoach} Berth {r.currentBerthNumber} ({r.currentBerthType}) → Preferred: {r.preferredBerth}
                    </p>
                    <p className="text-xs text-slate-600">
                      {r.targetPassengerName
                        ? `Matched with ${r.targetPassengerName} (${r.targetPassengerId}) · Consent: ${r.consentStatus}`
                        : 'Awaiting match proposal'}
                    </p>
                  </div>

                  {(r.requestStatus === 'PENDING' || r.requestStatus === 'MATCHED_AWAITING_CONSENT') && (
                    <div className="flex items-center gap-2 shrink-0">
                      {r.requestStatus === 'PENDING' && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('matching')}
                          className="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                        >
                          View Matches
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancelSwap(r)}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50"
                      >
                        Cancel Request
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Exchange History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-3">
            {dashData.history.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No completed seat exchange transactions recorded yet.</p>
            ) : (
              dashData.history.map((tx) => (
                <div key={tx.transactionId} className="p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 text-xs font-semibold rounded-md bg-blue-100 text-blue-800 border border-blue-300">
                      Completed · {tx.transactionStatus}
                    </span>
                    <span className="text-xs font-mono-tabular text-slate-500 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {new Date(tx.approvalTimestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-display font-bold text-slate-900">
                    {tx.trainNumber} {tx.trainName} ({tx.journeyDate})
                  </p>
                  <p className="text-xs text-slate-700 font-mono-tabular">
                    {tx.passengerAName}: {tx.passengerAOldSeat} → {tx.passengerANewSeat}
                  </p>
                  <p className="text-xs text-slate-700 font-mono-tabular">
                    {tx.passengerBName}: {tx.passengerBOldSeat} → {tx.passengerBNewSeat}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Official berth reassignment is subject to applicable railway rules and authorization.</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('coach-navigator')}
            className="text-blue-700 font-semibold hover:underline whitespace-nowrap"
          >
            Locate Berth in 3D Coach →
          </button>
        </div>
      </section>
    </div>
  );
}
