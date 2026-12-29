import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Lock, Share2, ShieldCheck, TrainFront, UserPlus, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { JourneyShare, JourneyStage, TrustedContact } from '../shared/types';

const STAGES: JourneyStage[] = [
  'Ticket Added',
  'Journey Verified',
  'Boarding Reminder',
  'Train Departed',
  'Journey In Progress',
  'Destination Approaching',
  'Journey Completed',
];

export function JourneyCirclePage() {
  const { passenger, activeJourney, refreshPassengerData } = useApp();
  const pid = passenger?.passengerId ?? 'RS-PASS-1001';

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [shares, setShares] = useState<JourneyShare[]>([]);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [relation, setRelation] = useState('Family');
  const [feedback, setFeedback] = useState('');

  const loadCircle = useCallback(async () => {
    const res = await fetch(`/api/journey-circle/${encodeURIComponent(pid)}`);
    if (res.ok) {
      const data = (await res.json()) as { contacts: TrustedContact[]; shares: JourneyShare[] };
      setContacts(data.contacts ?? []);
      setShares(data.shares ?? []);
    }
  }, [pid]);

  useEffect(() => {
    loadCircle();
  }, [loadCircle]);

  const handleAddContact = async (e: FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) return;
    const res = await fetch('/api/journey-circle/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passengerId: pid, contactName, contactPhone, relation }),
    });
    if (res.ok) {
      setContactName('');
      setContactPhone('');
      setFeedback('Trusted contact added.');
      await loadCircle();
    }
  };

  const handleShare = async (contactId: string) => {
    const journeyId = activeJourney?.journey.journeyId ?? 'JRN-1001';
    const res = await fetch('/api/journey-circle/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passengerId: pid, journeyId, contactId }),
    });
    if (res.ok) {
      setFeedback('Secure demonstration sharing link activated.');
      await loadCircle();
    }
  };

  const handleRevoke = async (shareId: string) => {
    const res = await fetch(`/api/journey-circle/revoke/${encodeURIComponent(shareId)}`, { method: 'POST' });
    if (res.ok) {
      setFeedback('Sharing permission revoked immediately.');
      await loadCircle();
    }
  };

  const handleAdvanceTimeline = async () => {
    const journeyId = activeJourney?.journey.journeyId ?? 'JRN-1001';
    await fetch(`/api/journey-circle/advance/${encodeURIComponent(journeyId)}`, { method: 'POST' });
    await refreshPassengerData();
  };

  const stageIdx = activeJourney?.journey.stageIndex ?? 4;
  const pct = Math.round((stageIdx / (STAGES.length - 1)) * 100);

  return (
    <div className="max-w-[1400px] mx-auto w-full px-4 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Privacy-First Sharing · Mock Demonstration Tracking
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-extrabold text-slate-900 mt-1">
            MY JOURNEY CIRCLE
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Share selected journey milestones with trusted family members or friends. You can stop sharing at any time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAdvanceTimeline}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap self-start lg:self-auto"
        >
          Simulate Next Journey Stage
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Animated Live Journey Timeline */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">Live Journey Timeline (Demo Mode)</h2>
            <p className="text-xs text-slate-500">
              {activeJourney?.journey.trainNumber ?? '12627'} {activeJourney?.journey.trainName ?? 'Sample Express'} ·{' '}
              {activeJourney?.journey.boardingStation ?? 'Bengaluru'} → {activeJourney?.journey.destinationStation ?? 'Chennai'} · Estimated Arrival: 11:39
            </p>
          </div>
          <span className="text-xs text-slate-600 inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-600" /> Explicit passenger permission required
          </span>
        </div>

        <div className="relative pt-9 pb-2">
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-blue-600 to-emerald-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div
            className="absolute top-0 -translate-x-1/2 transition-all duration-500"
            style={{ left: `${pct}%` }}
          >
            <span className="w-8 h-8 rounded-full bg-blue-700 text-white shadow flex items-center justify-center">
              <TrainFront className="w-4 h-4" />
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 mt-5">
            {STAGES.map((stage, i) => {
              const reached = i <= stageIdx;
              const current = i === stageIdx;
              return (
                <div
                  key={stage}
                  className={`p-3 rounded-xl border text-xs ${
                    current
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                      : reached
                        ? 'bg-sky-50 border-sky-200 text-slate-800'
                        : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <span className="font-mono-tabular block text-[11px] opacity-75">0{i + 1}</span>
                  <span className="mt-1 block">{stage}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contacts & Active Share Permissions */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddContact}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-blue-700" /> Add Trusted Contact
          </h2>
          <div>
            <label htmlFor="jc-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Contact Name
            </label>
            <input
              id="jc-name"
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Rajesh Sharma"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="jc-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Phone / Email
            </label>
            <input
              id="jc-phone"
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91-9810099115"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label htmlFor="jc-rel" className="block text-xs font-semibold text-slate-700 mb-1">
              Relationship
            </label>
            <select
              id="jc-rel"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="Family">Family</option>
              <option value="Friend">Friend</option>
              <option value="Colleague">Colleague</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
          >
            Add to Journey Circle
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Who Can View My Journey
          </h2>

          <div className="space-y-3">
            {contacts.map((c) => {
              const activeShare = shares.find((s) => s.contactId === c.contactId && s.permissionStatus === 'ACTIVE');
              return (
                <div
                  key={c.contactId}
                  className="p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-display font-bold text-slate-900 text-sm">{c.contactName}</p>
                    <p className="text-xs text-slate-500">
                      {c.relation} · {c.contactPhone}
                    </p>
                    {activeShare && (
                      <p className="text-xs font-mono-tabular text-emerald-700 mt-1">
                        Active Share Token: {activeShare.shareToken}
                      </p>
                    )}
                  </div>
                  {activeShare ? (
                    <button
                      type="button"
                      onClick={() => handleRevoke(activeShare.shareId)}
                      className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Stop Sharing
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleShare(c.contactId)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share Journey
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
