import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areJourneySegmentsCompatible,
  buildCoachLayout72,
  computeAisleWaypointsToBerth,
  executeMutualSeatSwapAtomic,
  findCompatibleSwapMatches,
  generateNextPassengerId,
  hasActiveDuplicateRequest,
  isRequestExpired,
  verifyPassengerJourneyRecord,
} from './seatSwapEngine';
import type { ExchangeTransaction, Journey, PassengerRecord, Seat, SeatExchangeRequest, Train } from './types';

const nowIso = '2026-12-11T10:00:00.000Z';
const futureIso = '2026-12-16T10:00:00.000Z';
const pastIso = '2026-12-01T10:00:00.000Z';

const sampleTrain: Train = {
  trainId: 'TR-12627',
  trainNumber: '12627',
  trainName: 'Sample Express',
  sourceStation: 'Bengaluru',
  destinationStation: 'Chennai',
  currentStationIndex: 1,
  delayMinutes: 5,
  statusLabel: 'On Schedule (Demo)',
  isDemoData: true,
  stops: [
    { code: 'SBC', name: 'Bengaluru', scheduledArrival: '06:00', scheduledDeparture: '06:10', distanceKm: 0, platform: '3' },
    { code: 'KPD', name: 'Katpadi', scheduledArrival: '09:15', scheduledDeparture: '09:18', distanceKm: 225, platform: '2' },
    { code: 'MAS', name: 'Chennai', scheduledArrival: '11:30', scheduledDeparture: '11:30', distanceKm: 360, platform: '5' },
  ],
};

const samplePassengers: PassengerRecord[] = [
  {
    passengerId: 'RS-PASS-1001',
    fullName: 'Aarav Sharma',
    email: 'aarav@demo.in',
    phone: '9876543210',
    role: 'PASSENGER',
    createdAt: nowIso,
    isDemoRecord: true,
    passwordHash: 'hashed',
  },
  {
    passengerId: 'RS-PASS-1002',
    fullName: 'Mohammed Suhaan',
    email: 'suhaan@demo.in',
    phone: '9876543211',
    role: 'PASSENGER',
    createdAt: nowIso,
    isDemoRecord: true,
    passwordHash: 'hashed',
  },
];

function createFixture() {
  const journeys: Journey[] = [
    {
      journeyId: 'JRN-1',
      passengerId: 'RS-PASS-1001',
      trainId: 'TR-12627',
      trainNumber: '12627',
      trainName: 'Sample Express',
      journeyDate: '15-12-2026',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      pnrReference: 'PNR-DEMO-1001',
      verificationStatus: 'VERIFIED',
      stageIndex: 2,
      isDemoRecord: true,
    },
    {
      journeyId: 'JRN-2',
      passengerId: 'RS-PASS-1002',
      trainId: 'TR-12627',
      trainNumber: '12627',
      trainName: 'Sample Express',
      journeyDate: '15-12-2026',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      pnrReference: 'PNR-DEMO-1002',
      verificationStatus: 'VERIFIED',
      stageIndex: 2,
      isDemoRecord: true,
    },
  ];

  const seats: Seat[] = [
    {
      seatId: 'SEAT-1',
      journeyId: 'JRN-1',
      passengerId: 'RS-PASS-1001',
      coachNumber: 'S3',
      berthNumber: 42,
      berthType: 'Middle',
      version: 1,
    },
    {
      seatId: 'SEAT-2',
      journeyId: 'JRN-2',
      passengerId: 'RS-PASS-1002',
      coachNumber: 'S3',
      berthNumber: 38,
      berthType: 'Lower',
      version: 1,
    },
  ];

  const requests: SeatExchangeRequest[] = [
    {
      requestId: 'REQ-1',
      journeyId: 'JRN-1',
      requesterId: 'RS-PASS-1001',
      requesterName: 'Aarav Sharma',
      trainId: 'TR-12627',
      trainNumber: '12627',
      trainName: 'Sample Express',
      journeyDate: '15-12-2026',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      targetPassengerId: 'RS-PASS-1002',
      targetPassengerName: 'Mohammed Suhaan',
      targetJourneyId: 'JRN-2',
      targetCoach: 'S3',
      targetBerthNumber: 38,
      targetBerthType: 'Lower',
      currentCoach: 'S3',
      currentBerthNumber: 42,
      currentBerthType: 'Middle',
      preferredCoach: 'S3',
      preferredBerth: 'Lower',
      reason: 'Medical convenience',
      consentStatus: 'REQUESTER_ONLY',
      requesterConsented: true,
      targetConsented: false,
      requestStatus: 'MATCHED_AWAITING_CONSENT',
      expiresAt: futureIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
    {
      requestId: 'REQ-2',
      journeyId: 'JRN-2',
      requesterId: 'RS-PASS-1002',
      requesterName: 'Mohammed Suhaan',
      trainId: 'TR-12627',
      trainNumber: '12627',
      trainName: 'Sample Express',
      journeyDate: '15-12-2026',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      targetPassengerId: null,
      targetPassengerName: null,
      targetJourneyId: null,
      targetCoach: null,
      targetBerthNumber: null,
      targetBerthType: null,
      currentCoach: 'S3',
      currentBerthNumber: 38,
      currentBerthType: 'Lower',
      preferredCoach: 'S3',
      preferredBerth: 'Middle',
      reason: 'Travelling with family',
      consentStatus: 'NONE',
      requesterConsented: true,
      targetConsented: false,
      requestStatus: 'PENDING',
      expiresAt: futureIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      version: 1,
    },
  ];

  const transactions: ExchangeTransaction[] = [];
  return { journeys, seats, requests, transactions };
}

test('1. Valid Passenger ID and ID generation work deterministically', () => {
  assert.equal(generateNextPassengerId(['RS-PASS-1001', 'RS-PASS-1009']), 'RS-PASS-1010');
  const f = createFixture();
  const res = verifyPassengerJourneyRecord(
    {
      passengerId: 'RS-PASS-1001',
      trainNumber: '12627',
      journeyDate: '15-12-2026',
      pnrReference: 'PNR-DEMO-1001',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      coachNumber: 'S3',
      berthNumber: 42,
    },
    samplePassengers,
    f.journeys,
    f.seats,
  );
  assert.equal(res.valid, true);
  assert.equal(res.seat?.berthNumber, 42);
});

test('2. Invalid Passenger ID is rejected cleanly', () => {
  const f = createFixture();
  const badFormat = verifyPassengerJourneyRecord(
    {
      passengerId: 'BAD-ID',
      trainNumber: '12627',
      journeyDate: '15-12-2026',
      pnrReference: 'PNR-DEMO-1001',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      coachNumber: 'S3',
      berthNumber: 42,
    },
    samplePassengers,
    f.journeys,
    f.seats,
  );
  assert.equal(badFormat.valid, false);
  assert.match(badFormat.error ?? '', /Invalid RailSaathi Passenger ID/);

  const notFound = verifyPassengerJourneyRecord(
    {
      passengerId: 'RS-PASS-9999',
      trainNumber: '12627',
      journeyDate: '15-12-2026',
      pnrReference: 'PNR-DEMO-1001',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      coachNumber: 'S3',
      berthNumber: 42,
    },
    samplePassengers,
    f.journeys,
    f.seats,
  );
  assert.equal(notFound.valid, false);
});

test('3 & 4. Valid and Invalid Journey details verification', () => {
  const f = createFixture();
  const wrongPnr = verifyPassengerJourneyRecord(
    {
      passengerId: 'RS-PASS-1001',
      trainNumber: '12627',
      journeyDate: '15-12-2026',
      pnrReference: 'PNR-WRONG',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      coachNumber: 'S3',
      berthNumber: 42,
    },
    samplePassengers,
    f.journeys,
    f.seats,
  );
  assert.equal(wrongPnr.valid, false);

  f.journeys[0].verificationStatus = 'CANCELLED';
  const cancelled = verifyPassengerJourneyRecord(
    {
      passengerId: 'RS-PASS-1001',
      trainNumber: '12627',
      journeyDate: '15-12-2026',
      pnrReference: 'PNR-DEMO-1001',
      boardingStation: 'Bengaluru',
      destinationStation: 'Chennai',
      coachNumber: 'S3',
      berthNumber: 42,
    },
    samplePassengers,
    f.journeys,
    f.seats,
  );
  assert.equal(cancelled.valid, false);
  assert.match(cancelled.error ?? '', /cancelled/);
});

test('5 & 6. Compatible vs Incompatible seat-swap matching', () => {
  const f = createFixture();
  const matches = findCompatibleSwapMatches(f.requests[0], f.requests, f.journeys, f.seats, [sampleTrain], nowIso);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].passengerId, 'RS-PASS-1002');
  assert.equal(matches[0].berthNumber, 38);

  // Make coach class incompatible (B2 AC vs S3 Sleeper)
  f.seats[1].coachNumber = 'B2';
  const incompatibleMatches = findCompatibleSwapMatches(
    f.requests[0],
    f.requests,
    f.journeys,
    f.seats,
    [sampleTrain],
    nowIso,
  );
  assert.equal(incompatibleMatches.length, 0);
});

test('7. Passenger rejection prevents swap', () => {
  const f = createFixture();
  f.requests[0].requestStatus = 'REJECTED';
  f.requests[0].consentStatus = 'DECLINED';
  const res = executeMutualSeatSwapAtomic(f, 'REQ-1', 'RS-PASS-1002', 1, nowIso);
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /REJECTED/);
  assert.equal(f.seats[0].berthNumber, 42);
});

test('8. Mutual consent atomically swaps berths and records transaction', () => {
  const f = createFixture();
  const res = executeMutualSeatSwapAtomic(f, 'REQ-1', 'RS-PASS-1002', 1, nowIso);
  assert.equal(res.ok, true);
  assert.equal(f.seats[0].berthNumber, 38);
  assert.equal(f.seats[1].berthNumber, 42);
  assert.equal(f.requests[0].requestStatus, 'COMPLETED');
  assert.equal(f.transactions.length, 1);
});

test('9 & 10. Duplicate request prevention & expired request handling', () => {
  const f = createFixture();
  assert.equal(hasActiveDuplicateRequest('RS-PASS-1001', 'JRN-1', f.requests, nowIso), true);

  f.requests[0].expiresAt = pastIso;
  assert.equal(isRequestExpired(f.requests[0], nowIso), true);
  const expiredRes = executeMutualSeatSwapAtomic(f, 'REQ-1', 'RS-PASS-1002', 1, nowIso);
  assert.equal(expiredRes.ok, false);
  assert.equal(f.requests[0].requestStatus, 'EXPIRED');
});

test('11. Concurrent exchange attempts blocked by optimistic locking', () => {
  const f = createFixture();
  const first = executeMutualSeatSwapAtomic(f, 'REQ-1', 'RS-PASS-1002', 1, nowIso);
  assert.equal(first.ok, true);

  // Stale version attempt (version 1 after version incremented to 2)
  const stale = executeMutualSeatSwapAtomic(f, 'REQ-1', 'RS-PASS-1002', 1, nowIso);
  assert.equal(stale.ok, false);
  assert.match(stale.error ?? '', /Optimistic lock conflict/);
});

test('12. Coach 72-berth layout and segment compatibility math', () => {
  const f = createFixture();
  assert.equal(areJourneySegmentsCompatible(f.journeys[0], f.journeys[1], sampleTrain), true);
  const layout = buildCoachLayout72('S3', f.seats, samplePassengers);
  assert.equal(layout.length, 72);
  const berth42 = layout.find((b) => b.berthNumber === 42);
  assert.ok(berth42);
  assert.equal(berth42.occupantPassengerId, 'RS-PASS-1001');
  const waypoints = computeAisleWaypointsToBerth(berth42);
  assert.equal(waypoints.length, 4);
});
