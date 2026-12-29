import { useEffect, useState } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CoachNavigatorCanvas } from '../three/CoachNavigatorCanvas';
import type { CoachBerthLayoutItem } from '../shared/types';

export function CoachNavigatorPage() {
  const { activeJourney } = useApp();
  const [coachNumber, setCoachNumber] = useState(activeJourney?.seat?.coachNumber ?? 'S3');
  const [berthNumber, setBerthNumber] = useState<number>(activeJourney?.seat?.berthNumber ?? 42);
  const [berths, setBerths] = useState<CoachBerthLayoutItem[]>([]);
  const [selectedBerth, setSelectedBerth] = useState<CoachBerthLayoutItem | null>(null);
  const [cameraPreset, setCameraPreset] = useState<'overview' | 'entrance' | 'focus'>('overview');

  useEffect(() => {
    let active = true;
    fetch(`/api/coach/${encodeURIComponent(coachNumber)}/layout?berth=${berthNumber}`)
      .then((r) => r.json())
      .then((data: { berths?: CoachBerthLayoutItem[]; targetBerth?: CoachBerthLayoutItem | null }) => {
        if (!active) return;
        setBerths(data.berths ?? []);
        setSelectedBerth(data.targetBerth ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [coachNumber, berthNumber]);

  const handleSelectBerth = (b: CoachBerthLayoutItem) => {
    setBerthNumber(b.berthNumber);
    setSelectedBerth(b);
  };

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-violet-700">
            Representative 72-Berth Sleeper Layout · Demonstration Mode
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1">
            RAIL SAATHI COACH NAVIGATOR
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Rotate, zoom, and click any berth to inspect details or follow the glowing aisle route from the coach entrance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-sm">
          <label htmlFor="cn-coach" className="sr-only">Coach</label>
          <select
            id="cn-coach"
            value={coachNumber}
            onChange={(e) => setCoachNumber(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
          >
            <option value="S3">Coach S3</option>
            <option value="S4">Coach S4</option>
            <option value="B2">Coach B2</option>
          </select>

          <label htmlFor="cn-berth" className="sr-only">Berth Number</label>
          <input
            id="cn-berth"
            type="number"
            min={1}
            max={72}
            value={berthNumber}
            onChange={(e) => setBerthNumber(Math.min(72, Math.max(1, Number(e.target.value) || 1)))}
            className="w-20 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono-tabular"
          />

          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
            {(['overview', 'entrance', 'focus'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setCameraPreset(preset)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  cameraPreset === preset ? 'bg-violet-700 text-white' : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {preset === 'overview' ? 'Overview' : preset === 'entrance' ? 'Entrance' : 'Focus Berth'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        {/* 3D Sleeper Coach Viewport */}
        <div className="lg:col-span-8 h-[480px] lg:h-[560px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-lg">
          {berths.length > 0 && (
            <CoachNavigatorCanvas
              coachNumber={coachNumber}
              berths={berths}
              selectedBerthNumber={berthNumber}
              onSelectBerth={handleSelectBerth}
              cameraPreset={cameraPreset}
            />
          )}
        </div>

        {/* Berth Inspector & Walking Route Card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-violet-700">
              <Compass className="w-5 h-5" />
              <h2 className="font-display text-lg font-bold text-slate-900">Selected Berth Info</h2>
            </div>

            {selectedBerth ? (
              <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 space-y-2 text-sm">
                <p className="font-mono-tabular text-xs text-violet-700 font-semibold">
                  Coach {coachNumber} · Bay {selectedBerth.bay} of 9
                </p>
                <p className="font-display text-2xl font-extrabold text-slate-900">
                  Berth {selectedBerth.berthNumber} · {selectedBerth.berthType}
                </p>
                <p className="text-xs text-slate-700">
                  Section: {selectedBerth.side === 'SIDE' ? 'Side Aisle Window' : selectedBerth.side === 'MAIN_LEFT' ? 'Main Bay (Entry Side)' : 'Main Bay (Exit Side)'} · Level: {selectedBerth.level}
                </p>
                {selectedBerth.occupantName && (
                  <p className="text-xs text-emerald-800 font-medium pt-1">
                    Demo Occupant: {selectedBerth.occupantName} ({selectedBerth.occupantPassengerId})
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Select a berth between 1 and 72 to view details.</p>
            )}

            <div className="space-y-2.5 pt-2">
              <h3 className="font-display text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Navigation className="w-4 h-4 text-emerald-600" />
                Route from Entrance to Berth {berthNumber}
              </h3>
              <ol className="text-xs text-slate-600 space-y-2 pl-4 list-decimal">
                <li>Enter through the green <strong>ENTRY Vestibule Door</strong> at Coach {coachNumber}.</li>
                <li>Walk straight down the illuminated blue central aisle to <strong>Bay {selectedBerth?.bay ?? Math.ceil(berthNumber / 8)}</strong>.</li>
                <li>
                  Turn {selectedBerth?.side === 'SIDE' ? 'right toward the side window' : 'left into the 6-berth compartment'} for{' '}
                  <strong>Berth {berthNumber} ({selectedBerth?.berthType ?? 'Lower'})</strong>.
                </li>
              </ol>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-blue-600" /> Quick Jump to Sample Berths
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[7, 15, 24, 38, 42, 55].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setBerthNumber(num);
                    setCameraPreset('focus');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-semibold ${
                    berthNumber === num
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  #{num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
