import { useState, type FormEvent } from 'react';
import { CheckCircle2, AlertCircle, TrainFront, Clock, MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function MyJourneyPage({ verificationOnly = false }: { verificationOnly?: boolean }) {
  const { passenger, activeJourney, navigate } = useApp();

  const [passengerId, setPassengerId] = useState(passenger?.passengerId ?? 'RS-PASS-1001');
  const [trainNumber, setTrainNumber] = useState(activeJourney?.journey.trainNumber ?? '12627');
  const [trainName, setTrainName] = useState(activeJourney?.journey.trainName ?? 'Sample Express');
  const [journeyDate, setJourneyDate] = useState(activeJourney?.journey.journeyDate ?? '15-12-2026');
  const [pnrReference, setPnrReference] = useState(activeJourney?.journey.pnrReference ?? 'PNR-DEMO-8841');
  const [boardingStation, setBoardingStation] = useState(activeJourney?.journey.boardingStation ?? 'Bengaluru');
  const [destinationStation, setDestinationStation] = useState(activeJourney?.journey.destinationStation ?? 'Chennai');
  const [coachNumber, setCoachNumber] = useState(activeJourney?.seat?.coachNumber ?? 'S3');
  const [berthNumber, setBerthNumber] = useState(String(activeJourney?.seat?.berthNumber ?? '42'));

  const [verifyState, setVerifyState] = useState<{
    status: 'idle' | 'verified' | 'error';
    message?: string;
    details?: {
      passengerName: string;
      passengerId: string;
      trainNumber: string;
      trainName: string;
      journeyDate: string;
      boardingStation: string;
      destinationStation: string;
      coachNumber: string;
      berthNumber: number;
      berthType: string;
    };
  }>({ status: 'idle' });

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setVerifyState({ status: 'idle' });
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
        journey?: { trainNumber: string; trainName: string; journeyDate: string; boardingStation: string; destinationStation: string };
        seat?: { coachNumber: string; berthNumber: number; berthType: string };
      };
      if (!res.ok || !data.valid || !data.passenger || !data.journey || !data.seat) {
        setVerifyState({ status: 'error', message: data.error ?? 'Verification failed.' });
        return;
      }
      setVerifyState({
        status: 'verified',
        details: {
          passengerName: data.passenger.fullName,
          passengerId: data.passenger.passengerId,
          trainNumber: data.journey.trainNumber,
          trainName: data.journey.trainName,
          journeyDate: data.journey.journeyDate,
          boardingStation: data.journey.boardingStation,
          destinationStation: data.journey.destinationStation,
          coachNumber: data.seat.coachNumber,
          berthNumber: data.seat.berthNumber,
          berthType: data.seat.berthType,
        },
      });
    } catch {
      setVerifyState({ status: 'error', message: 'Network error verifying journey.' });
    }
  };

  const train = activeJourney?.train;
  const stops = train?.stops ?? [
    { code: 'SBC', name: 'Bengaluru', scheduledArrival: '06:00', scheduledDeparture: '06:10', distanceKm: 0, platform: '3' },
    { code: 'BWT', name: 'Bangarapet', scheduledArrival: '07:12', scheduledDeparture: '07:15', distanceKm: 71, platform: '1' },
    { code: 'JTJ', name: 'Jolarpettai', scheduledArrival: '08:25', scheduledDeparture: '08:28', distanceKm: 148, platform: '2' },
    { code: 'KPD', name: 'Katpadi', scheduledArrival: '09:30', scheduledDeparture: '09:33', distanceKm: 229, platform: '2' },
    { code: 'MAS', name: 'Chennai', scheduledArrival: '11:35', scheduledDeparture: '11:35', distanceKm: 362, platform: '6' },
  ];
  const currentIdx = train?.currentStationIndex ?? 2;
  const progressPct = Math.round((currentIdx / Math.max(1, stops.length - 1)) * 100);

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-700">
            Demonstration Journey &amp; Identity Validation
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-slate-900 mt-1">
            {verificationOnly ? 'Passenger ID & Journey Verification' : 'My Journey & Live Route Tracker'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Fictional demonstration records are used here. Live railway APIs are not connected.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigate('seat-swap')}
            className="px-4 py-2 rounded-xl bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 whitespace-nowrap"
          >
            Go to Smart Seat Swap
          </button>
          <button
            type="button"
            onClick={() => navigate('coach-navigator')}
            className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
          >
            Open 3D Coach Navigator
          </button>
        </div>
      </div>

      {/* Live-Looking Demonstration Route Progress */}
      {!verificationOnly && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Demonstration Tracking Mode · {train?.statusLabel ?? 'On Schedule · Demo Mode'}
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                {train?.trainNumber ?? '12627'} · {train?.trainName ?? 'Sample Express'}
              </h2>
              <p className="text-sm text-slate-600">
                {train?.sourceStation ?? 'Bengaluru'} → {train?.destinationStation ?? 'Chennai'} · Expected Arrival: 11:39 · Delay: {train?.delayMinutes ?? 4} min (Demo)
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-100">
                <span className="text-slate-500 block">Boarding Reminder</span>
                <strong className="text-blue-800 inline-flex items-center gap-1 mt-0.5">
                  <Clock className="w-3.5 h-3.5" /> Coach {activeJourney?.seat?.coachNumber ?? 'S3'} · Berth {activeJourney?.seat?.berthNumber ?? 42}
                </strong>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-100">
                <span className="text-slate-500 block">Journey Progress</span>
                <strong className="text-emerald-800 font-mono-tabular mt-0.5 block">{progressPct}% Completed</strong>
              </div>
            </div>
          </div>

          {/* Animated Route Line */}
          <div className="relative pt-8 pb-4">
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <div
              className="absolute top-0 -translate-x-1/2 transition-all duration-500 flex flex-col items-center"
              style={{ left: `${progressPct}%` }}
            >
              <span className="w-8 h-8 rounded-full bg-orange-500 text-white shadow-md flex items-center justify-center">
                <TrainFront className="w-4 h-4" />
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5">
              {stops.map((stop, idx) => {
                const passed = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                return (
                  <div
                    key={stop.code}
                    className={`p-3 rounded-xl border text-xs ${
                      isCurrent
                        ? 'bg-blue-50 border-blue-300'
                        : passed
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono-tabular">
                      <strong className="text-slate-900">{stop.code}</strong>
                      <span className="text-slate-500">Plat {stop.platform}</span>
                    </div>
                    <p className="font-semibold text-slate-800 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-blue-600" /> {stop.name}
                    </p>
                    <p className="text-slate-500 font-mono-tabular mt-0.5">
                      {stop.scheduledArrival} · {stop.distanceKm} km
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Journey & Passenger ID Verification Form */}
      <section className="grid lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleVerify}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="font-display text-xl font-bold text-slate-900">Verify Passenger &amp; Journey Record</h2>
          <p className="text-xs text-slate-600">
            Validates Passenger ID, sample PNR reference, station route, coach, and berth against RailSaathi demonstration records.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="vj-pid" className="block text-xs font-semibold text-slate-700 mb-1">
                RailSaathi Passenger ID
              </label>
              <input
                id="vj-pid"
                type="text"
                value={passengerId}
                onChange={(e) => setPassengerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="vj-pnr" className="block text-xs font-semibold text-slate-700 mb-1">
                PNR / Authorized Reference
              </label>
              <input
                id="vj-pnr"
                type="text"
                value={pnrReference}
                onChange={(e) => setPnrReference(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="vj-tnum" className="block text-xs font-semibold text-slate-700 mb-1">
                Train Number
              </label>
              <input
                id="vj-tnum"
                type="text"
                value={trainNumber}
                onChange={(e) => setTrainNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="vj-tname" className="block text-xs font-semibold text-slate-700 mb-1">
                Train Name
              </label>
              <input
                id="vj-tname"
                type="text"
                value={trainName}
                onChange={(e) => setTrainName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vj-date" className="block text-xs font-semibold text-slate-700 mb-1">
                Journey Date (DD-MM-YYYY)
              </label>
              <input
                id="vj-date"
                type="text"
                value={journeyDate}
                onChange={(e) => setJourneyDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="vj-coach" className="block text-xs font-semibold text-slate-700 mb-1">
                  Coach
                </label>
                <input
                  id="vj-coach"
                  type="text"
                  value={coachNumber}
                  onChange={(e) => setCoachNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
              <div>
                <label htmlFor="vj-berth" className="block text-xs font-semibold text-slate-700 mb-1">
                  Berth
                </label>
                <input
                  id="vj-berth"
                  type="number"
                  value={berthNumber}
                  onChange={(e) => setBerthNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono-tabular"
                />
              </div>
            </div>
            <div>
              <label htmlFor="vj-board" className="block text-xs font-semibold text-slate-700 mb-1">
                Boarding Station
              </label>
              <input
                id="vj-board"
                type="text"
                value={boardingStation}
                onChange={(e) => setBoardingStation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label htmlFor="vj-dest" className="block text-xs font-semibold text-slate-700 mb-1">
                Destination Station
              </label>
              <input
                id="vj-dest"
                type="text"
                value={destinationStation}
                onChange={(e) => setDestinationStation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
          >
            VERIFY MY JOURNEY
          </button>
        </form>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h2 className="font-display text-lg font-bold text-slate-900">Verification Result</h2>
          {verifyState.status === 'idle' && (
            <p className="text-sm text-slate-500 mt-3">
              Submit the verification form to inspect passenger and journey validation status.
            </p>
          )}
          {verifyState.status === 'error' && (
            <div role="alert" className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-2.5 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{verifyState.message}</span>
            </div>
          )}
          {verifyState.status === 'verified' && verifyState.details && (
            <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-sm text-emerald-950">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                <span>Demonstration Journey Verified</span>
              </div>
              <p><strong>Passenger:</strong> {verifyState.details.passengerName} ({verifyState.details.passengerId})</p>
              <p><strong>Train:</strong> {verifyState.details.trainNumber} · {verifyState.details.trainName}</p>
              <p><strong>Date:</strong> {verifyState.details.journeyDate}</p>
              <p><strong>Route:</strong> {verifyState.details.boardingStation} → {verifyState.details.destinationStation}</p>
              <p><strong>Seat:</strong> Coach {verifyState.details.coachNumber} · Berth {verifyState.details.berthNumber} ({verifyState.details.berthType})</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
