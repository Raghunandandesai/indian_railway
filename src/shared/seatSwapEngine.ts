import type {
  BerthType,
  CoachBerthLayoutItem,
  ExchangeTransaction,
  Journey,
  PassengerRecord,
  Seat,
  SeatExchangeRequest,
  SeatMatchCandidate,
  Train,
} from './types';

export const PASSENGER_ID_REGEX = /^RS-PASS-\d{4,}$/;

export function generateNextPassengerId(existingIds: string[]): string {
  let maxNum = 1000;
  for (const id of existingIds) {
    const match = /^RS-PASS-(\d+)$/.exec(id.trim());
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `RS-PASS-${maxNum + 1}`;
}

export function isValidPassengerIdFormat(passengerId: string): boolean {
  return PASSENGER_ID_REGEX.test(passengerId.trim());
}

export interface JourneyVerificationInput {
  passengerId: string;
  trainNumber: string;
  trainName?: string;
  journeyDate: string;
  pnrReference: string;
  boardingStation: string;
  destinationStation: string;
  coachNumber: string;
  berthNumber: number;
}

export interface JourneyVerificationResult {
  valid: boolean;
  error?: string;
  passenger?: Omit<PassengerRecord, 'passwordHash'>;
  journey?: Journey;
  seat?: Seat;
}

export function verifyPassengerJourneyRecord(
  input: JourneyVerificationInput,
  passengers: PassengerRecord[],
  journeys: Journey[],
  seats: Seat[],
): JourneyVerificationResult {
  const pid = input.passengerId.trim().toUpperCase();
  if (!isValidPassengerIdFormat(pid)) {
    return {
      valid: false,
      error: 'Invalid RailSaathi Passenger ID format. Expected format: RS-PASS-1001.',
    };
  }

  const passenger = passengers.find((p) => p.passengerId === pid);
  if (!passenger) {
    return {
      valid: false,
      error: `Passenger ID ${pid} was not found in RailSaathi demonstration records.`,
    };
  }

  const journey = journeys.find(
    (j) =>
      j.passengerId === pid &&
      j.trainNumber.trim() === input.trainNumber.trim() &&
      j.journeyDate.trim() === input.journeyDate.trim(),
  );

  if (!journey) {
    return {
      valid: false,
      error: `No demonstration journey found for ${pid} on Train ${input.trainNumber} (${input.journeyDate}).`,
    };
  }

  if (journey.verificationStatus === 'EXPIRED') {
    return { valid: false, error: 'This journey record has expired and cannot be used for seat swaps.' };
  }
  if (journey.verificationStatus === 'CANCELLED') {
    return { valid: false, error: 'This journey record is cancelled and ineligible for seat swapping.' };
  }
  if (journey.verificationStatus === 'COMPLETED') {
    return { valid: false, error: 'This journey has already been completed.' };
  }

  if (journey.pnrReference.toUpperCase() !== input.pnrReference.trim().toUpperCase()) {
    return { valid: false, error: 'Authorized journey reference (PNR) does not match this passenger record.' };
  }

  if (
    journey.boardingStation.trim().toLowerCase() !== input.boardingStation.trim().toLowerCase() ||
    journey.destinationStation.trim().toLowerCase() !== input.destinationStation.trim().toLowerCase()
  ) {
    return {
      valid: false,
      error: `Station mismatch. Record shows ${journey.boardingStation} to ${journey.destinationStation}.`,
    };
  }

  const seat = seats.find((s) => s.journeyId === journey.journeyId && s.passengerId === pid);
  if (!seat) {
    return { valid: false, error: 'Assigned coach and berth details are unavailable for this journey.' };
  }

  if (
    seat.coachNumber.trim().toUpperCase() !== input.coachNumber.trim().toUpperCase() ||
    seat.berthNumber !== Number(input.berthNumber)
  ) {
    return {
      valid: false,
      error: `Seat mismatch. Demonstration record assigns Coach ${seat.coachNumber}, Berth ${seat.berthNumber}.`,
    };
  }

  const { passwordHash: _omit, ...safePassenger } = passenger;
  return {
    valid: true,
    passenger: safePassenger,
    journey,
    seat,
  };
}

export function areJourneySegmentsCompatible(
  journeyA: Journey,
  journeyB: Journey,
  train?: Train,
): boolean {
  if (journeyA.trainNumber !== journeyB.trainNumber) return false;
  if (journeyA.journeyDate !== journeyB.journeyDate) return false;

  if (!train || train.stops.length === 0) {
    return (
      journeyA.boardingStation.toLowerCase() === journeyB.boardingStation.toLowerCase() &&
      journeyA.destinationStation.toLowerCase() === journeyB.destinationStation.toLowerCase()
    );
  }

  const idx = (station: string) =>
    train.stops.findIndex((s) => s.name.toLowerCase() === station.trim().toLowerCase());

  const aStart = idx(journeyA.boardingStation);
  const aEnd = idx(journeyA.destinationStation);
  const bStart = idx(journeyB.boardingStation);
  const bEnd = idx(journeyB.destinationStation);

  if (aStart === -1 || aEnd === -1 || bStart === -1 || bEnd === -1) {
    return (
      journeyA.boardingStation.toLowerCase() === journeyB.boardingStation.toLowerCase() &&
      journeyA.destinationStation.toLowerCase() === journeyB.destinationStation.toLowerCase()
    );
  }

  // Compatible if segments overlap substantially (shared stretch >= 1 hop)
  const overlapStart = Math.max(aStart, bStart);
  const overlapEnd = Math.min(aEnd, bEnd);
  return overlapEnd > overlapStart;
}

export function isCoachClassCompatible(coachA: string, coachB: string): boolean {
  const prefixA = coachA.trim().toUpperCase().replace(/\d+$/, '');
  const prefixB = coachB.trim().toUpperCase().replace(/\d+$/, '');
  return prefixA === prefixB;
}

export function isRequestExpired(request: SeatExchangeRequest, nowIso: string): boolean {
  return new Date(request.expiresAt).getTime() <= new Date(nowIso).getTime();
}

export function hasActiveDuplicateRequest(
  requesterId: string,
  journeyId: string,
  requests: SeatExchangeRequest[],
  nowIso: string,
): boolean {
  return requests.some(
    (r) =>
      r.requesterId === requesterId &&
      r.journeyId === journeyId &&
      (r.requestStatus === 'PENDING' || r.requestStatus === 'MATCHED_AWAITING_CONSENT') &&
      !isRequestExpired(r, nowIso),
  );
}

export function findCompatibleSwapMatches(
  sourceRequest: SeatExchangeRequest,
  allRequests: SeatExchangeRequest[],
  journeys: Journey[],
  seats: Seat[],
  trains: Train[],
  nowIso: string,
): SeatMatchCandidate[] {
  if (
    sourceRequest.requestStatus === 'CANCELLED' ||
    sourceRequest.requestStatus === 'REJECTED' ||
    sourceRequest.requestStatus === 'COMPLETED' ||
    isRequestExpired(sourceRequest, nowIso)
  ) {
    return [];
  }

  const sourceJourney = journeys.find((j) => j.journeyId === sourceRequest.journeyId);
  const sourceSeat = seats.find((s) => s.journeyId === sourceRequest.journeyId);
  if (!sourceJourney || !sourceSeat) return [];

  const train = trains.find((t) => t.trainNumber === sourceJourney.trainNumber);
  const candidates: SeatMatchCandidate[] = [];

  for (const candidateReq of allRequests) {
    if (candidateReq.requestId === sourceRequest.requestId) continue;
    if (candidateReq.requesterId === sourceRequest.requesterId) continue;
    if (candidateReq.requestStatus !== 'PENDING' && candidateReq.requestStatus !== 'MATCHED_AWAITING_CONSENT') {
      continue;
    }
    if (isRequestExpired(candidateReq, nowIso)) continue;

    const candidateJourney = journeys.find((j) => j.journeyId === candidateReq.journeyId);
    const candidateSeat = seats.find((s) => s.journeyId === candidateReq.journeyId);
    if (!candidateJourney || !candidateSeat) continue;
    if (
      candidateJourney.verificationStatus !== 'VERIFIED' ||
      sourceJourney.verificationStatus !== 'VERIFIED'
    ) {
      continue;
    }

    if (!areJourneySegmentsCompatible(sourceJourney, candidateJourney, train)) continue;
    if (!isCoachClassCompatible(sourceSeat.coachNumber, candidateSeat.coachNumber)) continue;

    // Mutual berth fit
    const sourceWantsCandidate =
      sourceRequest.preferredBerth === 'Any' ||
      sourceRequest.preferredBerth === candidateSeat.berthType;
    const candidateWantsSource =
      candidateReq.preferredBerth === 'Any' ||
      candidateReq.preferredBerth === sourceSeat.berthType;

    const coachMatch =
      sourceRequest.preferredCoach === 'Any' ||
      sourceRequest.preferredCoach.toUpperCase() === candidateSeat.coachNumber.toUpperCase();

    if (!sourceWantsCandidate || !candidateWantsSource || !coachMatch) continue;

    let score = 75;
    if (sourceSeat.coachNumber === candidateSeat.coachNumber) score += 15;
    if (sourceRequest.preferredBerth === candidateSeat.berthType) score += 5;
    if (candidateReq.preferredBerth === sourceSeat.berthType) score += 5;

    candidates.push({
      candidateRequestId: candidateReq.requestId,
      passengerId: candidateReq.requesterId,
      passengerName: candidateReq.requesterName,
      journeyId: candidateJourney.journeyId,
      trainNumber: candidateJourney.trainNumber,
      trainName: candidateJourney.trainName,
      journeyDate: candidateJourney.journeyDate,
      boardingStation: candidateJourney.boardingStation,
      destinationStation: candidateJourney.destinationStation,
      coachNumber: candidateSeat.coachNumber,
      berthNumber: candidateSeat.berthNumber,
      berthType: candidateSeat.berthType,
      preferredBerth: candidateReq.preferredBerth,
      reason: candidateReq.reason,
      compatibilityScore: Math.min(100, score),
      compatibilityNote: 'Eligible for mutual review — requires explicit consent from both passengers.',
    });
  }

  return candidates.sort((a, b) => b.compatibilityScore - a.compatibilityScore);
}

export interface ExecuteSwapResult {
  ok: boolean;
  error?: string;
  transaction?: ExchangeTransaction;
}

export function executeMutualSeatSwapAtomic(
  state: {
    requests: SeatExchangeRequest[];
    seats: Seat[];
    journeys: Journey[];
    transactions: ExchangeTransaction[];
  },
  requestId: string,
  approvingPassengerId: string,
  expectedRequestVersion: number,
  nowIso: string,
): ExecuteSwapResult {
  const reqIdx = state.requests.findIndex((r) => r.requestId === requestId);
  if (reqIdx === -1) {
    return { ok: false, error: 'Seat exchange request not found.' };
  }

  const req = state.requests[reqIdx];
  if (req.version !== expectedRequestVersion) {
    return {
      ok: false,
      error: 'Optimistic lock conflict: this seat swap request was updated concurrently. Please refresh.',
    };
  }

  if (isRequestExpired(req, nowIso)) {
    req.requestStatus = 'EXPIRED';
    req.updatedAt = nowIso;
    req.version += 1;
    return { ok: false, error: 'Seat exchange request has expired and can no longer be approved.' };
  }

  if (req.requestStatus === 'CANCELLED' || req.requestStatus === 'REJECTED' || req.requestStatus === 'COMPLETED') {
    return { ok: false, error: `Cannot approve request in status ${req.requestStatus}.` };
  }

  if (!req.targetPassengerId || !req.targetJourneyId) {
    return { ok: false, error: 'No matched target passenger is linked for mutual consent yet.' };
  }

  if (approvingPassengerId !== req.targetPassengerId && approvingPassengerId !== req.requesterId) {
    return { ok: false, error: 'Only participating passengers may provide swap consent.' };
  }

  // Record consent for the approving party
  if (approvingPassengerId === req.requesterId) {
    req.requesterConsented = true;
  }
  if (approvingPassengerId === req.targetPassengerId) {
    req.targetConsented = true;
  }

  if (!(req.requesterConsented && req.targetConsented)) {
    req.consentStatus = 'REQUESTER_ONLY';
    req.requestStatus = 'MATCHED_AWAITING_CONSENT';
    req.updatedAt = nowIso;
    req.version += 1;
    return {
      ok: false,
      error: 'Both passengers must provide explicit consent before the exchange can be finalized.',
    };
  }

  // Validate both journeys & seats again before committing swap
  const journeyA = state.journeys.find((j) => j.journeyId === req.journeyId);
  const journeyB = state.journeys.find((j) => j.journeyId === req.targetJourneyId);
  const seatA = state.seats.find((s) => s.journeyId === req.journeyId);
  const seatB = state.seats.find((s) => s.journeyId === req.targetJourneyId);

  if (!journeyA || !journeyB || !seatA || !seatB) {
    return { ok: false, error: 'Required journey or seat record is missing.' };
  }
  if (journeyA.verificationStatus !== 'VERIFIED' || journeyB.verificationStatus !== 'VERIFIED') {
    return { ok: false, error: 'Both passengers must have VERIFIED active journeys.' };
  }

  // Check if either seat was already swapped concurrently
  if (
    seatA.coachNumber !== req.currentCoach ||
    seatA.berthNumber !== req.currentBerthNumber ||
    (req.targetBerthNumber !== null && seatB.berthNumber !== req.targetBerthNumber)
  ) {
    return {
      ok: false,
      error: 'Concurrent seat modification detected. One of the berths has already been reassigned.',
    };
  }

  // Snapshot before mutating to guarantee clean rollback on failure
  const oldSeatACoach = seatA.coachNumber;
  const oldSeatABerth = seatA.berthNumber;
  const oldSeatAType = seatA.berthType;

  const oldSeatBCoach = seatB.coachNumber;
  const oldSeatBBerth = seatB.berthNumber;
  const oldSeatBType = seatB.berthType;

  seatA.coachNumber = oldSeatBCoach;
  seatA.berthNumber = oldSeatBBerth;
  seatA.berthType = oldSeatBType;
  seatA.version += 1;

  seatB.coachNumber = oldSeatACoach;
  seatB.berthNumber = oldSeatABerth;
  seatB.berthType = oldSeatAType;
  seatB.version += 1;

  req.consentStatus = 'MUTUAL_APPROVED';
  req.requestStatus = 'COMPLETED';
  req.updatedAt = nowIso;
  req.version += 1;

  // Cancel any other pending requests held by either passenger on these journeys to avoid double swaps
  for (const other of state.requests) {
    if (
      other.requestId !== req.requestId &&
      (other.journeyId === journeyA.journeyId || other.journeyId === journeyB.journeyId) &&
      (other.requestStatus === 'PENDING' || other.requestStatus === 'MATCHED_AWAITING_CONSENT')
    ) {
      other.requestStatus = 'CANCELLED';
      other.updatedAt = nowIso;
      other.version += 1;
    }
  }

  const tx: ExchangeTransaction = {
    transactionId: `TX-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    requestId: req.requestId,
    passengerA: req.requesterId,
    passengerAName: req.requesterName,
    passengerAOldSeat: `${oldSeatACoach} / Berth ${oldSeatABerth} (${oldSeatAType})`,
    passengerANewSeat: `${seatA.coachNumber} / Berth ${seatA.berthNumber} (${seatA.berthType})`,
    passengerB: req.targetPassengerId,
    passengerBName: req.targetPassengerName ?? 'Matched Passenger',
    passengerBOldSeat: `${oldSeatBCoach} / Berth ${oldSeatBBerth} (${oldSeatBType})`,
    passengerBNewSeat: `${seatB.coachNumber} / Berth ${seatB.berthNumber} (${seatB.berthType})`,
    trainNumber: req.trainNumber,
    trainName: req.trainName,
    journeyDate: req.journeyDate,
    approvalTimestamp: nowIso,
    transactionStatus: 'COMMITTED',
    disclaimer: 'Official berth reassignment is subject to applicable railway rules and authorization.',
  };

  state.transactions.unshift(tx);
  return { ok: true, transaction: tx };
}

/**
 * Generates a representative 72-berth 3D Sleeper Coach layout (9 bays x 8 berths)
 * Entrance vestibule at z = -15.5, Exit vestibule at z = +15.5, Aisle along x = 0.55
 */
export function buildCoachLayout72(
  coachNumber: string,
  seatsInCoach: Seat[],
  passengers: PassengerRecord[],
): CoachBerthLayoutItem[] {
  const items: CoachBerthLayoutItem[] = [];
  const mainOrder: Exclude<BerthType, 'Any'>[] = ['Lower', 'Middle', 'Upper'];
  const levelMap: Record<Exclude<BerthType, 'Any'>, 'LOWER' | 'MIDDLE' | 'UPPER'> = {
    Lower: 'LOWER',
    Middle: 'MIDDLE',
    Upper: 'UPPER',
    'Side Lower': 'LOWER',
    'Side Upper': 'UPPER',
  };

  for (let bay = 0; bay < 9; bay++) {
    const bayZ = -12 + bay * 3.0;
    const baseNum = bay * 8;

    // Main left 3 berths (1,2,3)
    for (let i = 0; i < 3; i++) {
      const berthNumber = baseNum + i + 1;
      const berthType = mainOrder[i];
      items.push({
        berthNumber,
        berthType,
        bay: bay + 1,
        side: 'MAIN_LEFT',
        level: levelMap[berthType],
        x: -1.15,
        y: 0.45 + i * 0.72,
        z: bayZ - 0.78,
      });
    }

    // Main right 3 berths (4,5,6)
    for (let i = 0; i < 3; i++) {
      const berthNumber = baseNum + 4 + i;
      const berthType = mainOrder[i];
      items.push({
        berthNumber,
        berthType,
        bay: bay + 1,
        side: 'MAIN_RIGHT',
        level: levelMap[berthType],
        x: -1.15,
        y: 0.45 + i * 0.72,
        z: bayZ + 0.78,
      });
    }

    // Side Lower (7) & Side Upper (8)
    items.push({
      berthNumber: baseNum + 7,
      berthType: 'Side Lower',
      bay: bay + 1,
      side: 'SIDE',
      level: 'LOWER',
      x: 1.45,
      y: 0.45,
      z: bayZ,
    });

    items.push({
      berthNumber: baseNum + 8,
      berthType: 'Side Upper',
      bay: bay + 1,
      side: 'SIDE',
      level: 'UPPER',
      x: 1.45,
      y: 1.65,
      z: bayZ,
    });
  }

  for (const item of items) {
    const matchSeat = seatsInCoach.find(
      (s) => s.coachNumber.toUpperCase() === coachNumber.toUpperCase() && s.berthNumber === item.berthNumber,
    );
    if (matchSeat) {
      item.occupantPassengerId = matchSeat.passengerId;
      const pax = passengers.find((p) => p.passengerId === matchSeat.passengerId);
      item.occupantName = pax?.fullName;
    }
  }

  return items;
}

export function computeAisleWaypointsToBerth(berth: CoachBerthLayoutItem): Array<[number, number, number]> {
  const aisleX = 0.5;
  const entranceZ = -15.0;
  return [
    [aisleX, 0.14, entranceZ],
    [aisleX, 0.14, berth.z],
    [berth.side === 'SIDE' ? 1.1 : -0.35, 0.14, berth.z],
    [berth.x, berth.y + 0.18, berth.z],
  ];
}
