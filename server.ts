import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import {
  buildCoachLayout72,
  computeAisleWaypointsToBerth,
  executeMutualSeatSwapAtomic,
  findCompatibleSwapMatches,
  generateNextPassengerId,
  hasActiveDuplicateRequest,
  isRequestExpired,
  verifyPassengerJourneyRecord,
} from './src/shared/seatSwapEngine.ts';
import type {
  BerthType,
  EmergencyCategory,
  FoodOrderStatus,
  PassengerPublic,
  PassengerRecord,
  SeatExchangeRequest,
} from './src/shared/types.ts';
import { store } from './server/store.ts';
import { hashPassword, verifyPassword } from './server/seedData.ts';
import { generateAssistantReply } from './server/ai.ts';

dotenv.config();

const PORT = Number(process.env.PORT ?? 3000);
const SESSION_SECRET = process.env.SESSION_SECRET ?? 'railsaathi-academic-demo-session-key';

function toPublicPassenger(p: PassengerRecord): PassengerPublic {
  const { passwordHash: _omit, ...rest } = p;
  return rest;
}

function signSessionToken(passenger: PassengerPublic): string {
  const payload = Buffer.from(
    JSON.stringify({
      passengerId: passenger.passengerId,
      role: passenger.role,
      iat: Date.now(),
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): { passengerId: string; role: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      passengerId: string;
      role: string;
    };
  } catch {
    return null;
  }
}

function getAuthFromReq(req: Request): { passengerId: string; role: string } | null {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    return verifySessionToken(auth.slice(7));
  }
  return null;
}

function pushNotification(
  passengerId: string,
  category: 'VERIFICATION' | 'SEAT_SWAP' | 'FOOD' | 'JOURNEY' | 'EMERGENCY',
  title: string,
  message: string,
  journeyId?: string,
) {
  const db = store.getSnapshot();
  const notif = {
    notificationId: `NOTIF-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    passengerId,
    journeyId,
    category,
    title,
    message,
    createdAt: new Date().toISOString(),
    readStatus: false,
  };
  db.notifications.unshift(notif);
  store.emitNotification(passengerId, notif);
  return notif;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'RAIL SAATHI API', mode: 'DEMONSTRATION' });
  });

  // 1. Register Passenger
  app.post('/api/passengers/register', (req, res) => {
    const { fullName, email, phone, password, confirmPassword } = req.body ?? {};
    if (!fullName || typeof fullName !== 'string' || fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    }
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (!phone || typeof phone !== 'string' || phone.trim().length < 8) {
      return res.status(400).json({ error: 'Valid mobile number is required.' });
    }
    if (!password || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
    }

    try {
      const created = store.runTransaction((db) => {
        const exists = db.passengers.some((p) => p.email.toLowerCase() === email.trim().toLowerCase());
        if (exists) {
          throw new Error('EMAIL_EXISTS');
        }
        const passengerId = generateNextPassengerId(db.passengers.map((p) => p.passengerId));
        const nowIso = new Date().toISOString();
        const record: PassengerRecord = {
          passengerId,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          passwordHash: hashPassword(password),
          role: 'PASSENGER',
          createdAt: nowIso,
          isDemoRecord: true,
        };
        db.passengers.push(record);

        // Assign a demonstration sample journey & seat so new users can immediately test Coach Navigator & Seat Swap
        const journeyId = `JRN-${Date.now()}`;
        const seatNum = 20 + ((db.passengers.length * 3) % 45);
        const berthTypes: Array<'Lower' | 'Middle' | 'Upper' | 'Side Lower' | 'Side Upper'> = [
          'Lower',
          'Middle',
          'Upper',
          'Side Lower',
          'Side Upper',
        ];
        const berthType = berthTypes[seatNum % berthTypes.length];

        db.journeys.push({
          journeyId,
          passengerId,
          trainId: 'TR-12627',
          trainNumber: '12627',
          trainName: 'Sample Express',
          journeyDate: '15-12-2026',
          boardingStation: 'Bengaluru',
          destinationStation: 'Chennai',
          pnrReference: `PNR-DEMO-${passengerId.slice(-4)}`,
          verificationStatus: 'VERIFIED',
          stageIndex: 1,
          isDemoRecord: true,
        });

        db.seats.push({
          seatId: `SEAT-${Date.now()}`,
          journeyId,
          passengerId,
          coachNumber: 'S3',
          berthNumber: seatNum,
          berthType,
          version: 1,
        });

        db.notifications.unshift({
          notificationId: `NOTIF-${Date.now()}`,
          passengerId,
          journeyId,
          category: 'VERIFICATION',
          title: `Welcome to RailSaathi · ${passengerId}`,
          message: `Unique Passenger ID ${passengerId} created with sample journey on Sample Express (12627) Coach S3 Berth ${seatNum}.`,
          createdAt: nowIso,
          readStatus: false,
        });

        return toPublicPassenger(record);
      });

      const token = signSessionToken(created);
      res.status(201).json({
        passenger: created,
        token,
        notice: 'RailSaathi Passenger ID is an application identifier and does not replace official government ID.',
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
        return res.status(409).json({ error: 'An account with this email address already exists.' });
      }
      return res.status(500).json({ error: 'Registration failed.' });
    }
  });

  // 2. Login
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Passenger ID or Email and Password are required.' });
    }

    const db = store.getSnapshot();
    const idNorm = String(identifier).trim().toLowerCase();
    const passenger = db.passengers.find(
      (p) => p.passengerId.toLowerCase() === idNorm || p.email.toLowerCase() === idNorm,
    );

    if (!passenger || !verifyPassword(String(password), passenger.passwordHash)) {
      return res.status(401).json({ error: 'Invalid credentials. Check Passenger ID/Email and password.' });
    }

    const safe = toPublicPassenger(passenger);
    const token = signSessionToken(safe);
    res.json({ passenger: safe, token });
  });

  // Demo quick-login (for academic demo convenience without exposing password hashes)
  app.post('/api/auth/demo-switch', (req, res) => {
    const { passengerId } = req.body ?? {};
    const db = store.getSnapshot();
    const passenger = db.passengers.find((p) => p.passengerId === passengerId);
    if (!passenger) {
      return res.status(404).json({ error: 'Sample passenger not found.' });
    }
    const safe = toPublicPassenger(passenger);
    const token = signSessionToken(safe);
    res.json({ passenger: safe, token });
  });

  // 3. List Passengers (safe public projection only)
  app.get('/api/passengers', (_req, res) => {
    const db = store.getSnapshot();
    res.json({ passengers: db.passengers.map(toPublicPassenger) });
  });

  // 4. Get Passenger by ID
  app.get('/api/passengers/:id', (req, res) => {
    const db = store.getSnapshot();
    const p = db.passengers.find((x) => x.passengerId === req.params.id.toUpperCase());
    if (!p) return res.status(404).json({ error: 'Passenger not found.' });
    res.json({ passenger: toPublicPassenger(p) });
  });

  // 5. Verify Journey
  app.post('/api/journeys/verify', (req, res) => {
    const {
      passengerId,
      trainNumber,
      trainName,
      journeyDate,
      pnrReference,
      boardingStation,
      destinationStation,
      coachNumber,
      berthNumber,
    } = req.body ?? {};

    if (!passengerId || !trainNumber || !journeyDate || !pnrReference || !boardingStation || !destinationStation || !coachNumber || !berthNumber) {
      return res.status(400).json({ error: 'All journey verification fields are required.' });
    }

    const db = store.getSnapshot();
    const result = verifyPassengerJourneyRecord(
      {
        passengerId: String(passengerId),
        trainNumber: String(trainNumber),
        trainName: trainName ? String(trainName) : undefined,
        journeyDate: String(journeyDate),
        pnrReference: String(pnrReference),
        boardingStation: String(boardingStation),
        destinationStation: String(destinationStation),
        coachNumber: String(coachNumber),
        berthNumber: Number(berthNumber),
      },
      db.passengers,
      db.journeys,
      db.seats,
    );

    if (!result.valid) {
      return res.status(400).json({ valid: false, error: result.error });
    }

    res.json({
      valid: true,
      passenger: result.passenger,
      journey: result.journey,
      seat: result.seat,
      notice: 'Fictional sample demonstration verification passed. Official PNR status is not queried.',
    });
  });

  // 6. Get Journeys for Passenger
  app.get('/api/journeys/passenger/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    const journeys = db.journeys
      .filter((j) => j.passengerId === pid)
      .map((j) => {
        const seat = db.seats.find((s) => s.journeyId === j.journeyId);
        const train = db.trains.find((t) => t.trainNumber === j.trainNumber);
        return { journey: j, seat, train };
      });
    res.json({ journeys });
  });

  // 7. Get Journey by ID
  app.get('/api/journeys/:id', (req, res) => {
    const db = store.getSnapshot();
    const journey = db.journeys.find((j) => j.journeyId === req.params.id);
    if (!journey) return res.status(404).json({ error: 'Journey not found.' });
    const seat = db.seats.find((s) => s.journeyId === journey.journeyId);
    const train = db.trains.find((t) => t.trainNumber === journey.trainNumber);
    res.json({ journey, seat, train });
  });

  // 8. Trains list
  app.get('/api/trains', (_req, res) => {
    const db = store.getSnapshot();
    res.json({ trains: db.trains });
  });

  // 9. Create Seat Swap Request
  app.post('/api/seat-exchange/request', (req, res) => {
    const {
      passengerId,
      journeyId,
      preferredCoach = 'Any',
      preferredBerth = 'Any',
      reason = 'Personal convenience',
    } = req.body ?? {};

    if (!passengerId || !journeyId) {
      return res.status(400).json({ error: 'passengerId and journeyId are required.' });
    }

    try {
      const outcome = store.runTransaction((db) => {
        const nowIso = new Date().toISOString();
        const pid = String(passengerId).toUpperCase();
        const passenger = db.passengers.find((p) => p.passengerId === pid);
        const journey = db.journeys.find((j) => j.journeyId === journeyId && j.passengerId === pid);
        const seat = db.seats.find((s) => s.journeyId === journeyId && s.passengerId === pid);

        if (!passenger || !journey || !seat) {
          throw new Error('NOT_FOUND:Verified passenger, journey, or seat record not found.');
        }
        if (journey.verificationStatus !== 'VERIFIED') {
          throw new Error(`INVALID_STATE:Journey status is ${journey.verificationStatus} and ineligible for seat swap.`);
        }
        if (hasActiveDuplicateRequest(pid, journeyId, db.requests, nowIso)) {
          throw new Error('DUPLICATE:You already have an active seat-swap request for this journey.');
        }

        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
        const newReq: SeatExchangeRequest = {
          requestId: `REQ-${Date.now()}`,
          journeyId: journey.journeyId,
          requesterId: passenger.passengerId,
          requesterName: passenger.fullName,
          trainId: journey.trainId,
          trainNumber: journey.trainNumber,
          trainName: journey.trainName,
          journeyDate: journey.journeyDate,
          boardingStation: journey.boardingStation,
          destinationStation: journey.destinationStation,
          targetPassengerId: null,
          targetPassengerName: null,
          targetJourneyId: null,
          targetCoach: null,
          targetBerthNumber: null,
          targetBerthType: null,
          currentCoach: seat.coachNumber,
          currentBerthNumber: seat.berthNumber,
          currentBerthType: seat.berthType,
          preferredCoach: String(preferredCoach),
          preferredBerth: preferredBerth as BerthType,
          reason: String(reason).trim() || 'Personal preference',
          consentStatus: 'REQUESTER_ONLY',
          requesterConsented: true,
          targetConsented: false,
          requestStatus: 'PENDING',
          expiresAt,
          createdAt: nowIso,
          updatedAt: nowIso,
          version: 1,
        };

        db.requests.unshift(newReq);
        const matches = findCompatibleSwapMatches(newReq, db.requests, db.journeys, db.seats, db.trains, nowIso);
        pushNotification(
          pid,
          'SEAT_SWAP',
          'Seat Swap Request Submitted',
          `Request ${newReq.requestId} created for ${seat.coachNumber} Berth ${seat.berthNumber} -> Preferred: ${preferredBerth}. Found ${matches.length} compatible match(es).`,
          journey.journeyId,
        );

        return { request: newReq, matches };
      });

      res.status(201).json(outcome);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Request creation failed.';
      if (msg.startsWith('DUPLICATE:')) return res.status(409).json({ error: msg.slice(10) });
      if (msg.startsWith('INVALID_STATE:')) return res.status(400).json({ error: msg.slice(14) });
      if (msg.startsWith('NOT_FOUND:')) return res.status(404).json({ error: msg.slice(10) });
      return res.status(500).json({ error: msg });
    }
  });

  // 10. Find Matches for a Request
  app.get('/api/seat-exchange/matches/:requestId', (req, res) => {
    const db = store.getSnapshot();
    const request = db.requests.find((r) => r.requestId === req.params.requestId);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    const nowIso = new Date().toISOString();
    const matches = findCompatibleSwapMatches(request, db.requests, db.journeys, db.seats, db.trains, nowIso);
    res.json({ request, matches });
  });

  // 11. Propose Match (Passenger A invites Matched Passenger B for mutual consent)
  app.post('/api/seat-exchange/propose/:requestId', (req, res) => {
    const { candidateRequestId, expectedVersion } = req.body ?? {};
    if (!candidateRequestId) {
      return res.status(400).json({ error: 'candidateRequestId is required.' });
    }

    try {
      const updated = store.runTransaction((db) => {
        const nowIso = new Date().toISOString();
        const request = db.requests.find((r) => r.requestId === req.params.requestId);
        const candidate = db.requests.find((r) => r.requestId === candidateRequestId);
        if (!request || !candidate) throw new Error('NOT_FOUND:Swap request or candidate not found.');
        if (expectedVersion !== undefined && request.version !== Number(expectedVersion)) {
          throw new Error('CONFLICT:Request version changed concurrently. Please refresh.');
        }
        if (isRequestExpired(request, nowIso) || isRequestExpired(candidate, nowIso)) {
          throw new Error('INVALID:One of the requests has expired.');
        }

        const candidateSeat = db.seats.find((s) => s.journeyId === candidate.journeyId);
        if (!candidateSeat) throw new Error('NOT_FOUND:Candidate seat missing.');

        request.targetPassengerId = candidate.requesterId;
        request.targetPassengerName = candidate.requesterName;
        request.targetJourneyId = candidate.journeyId;
        request.targetCoach = candidateSeat.coachNumber;
        request.targetBerthNumber = candidateSeat.berthNumber;
        request.targetBerthType = candidateSeat.berthType;
        request.consentStatus = 'REQUESTER_ONLY';
        request.requesterConsented = true;
        request.targetConsented = false;
        request.requestStatus = 'MATCHED_AWAITING_CONSENT';
        request.updatedAt = nowIso;
        request.version += 1;

        pushNotification(
          candidate.requesterId,
          'SEAT_SWAP',
          'Incoming Seat Swap Proposal',
          `${request.requesterName} (${request.requesterId}) proposed swapping ${request.currentCoach} Berth ${request.currentBerthNumber} with your ${candidateSeat.coachNumber} Berth ${candidateSeat.berthNumber}. Review & accept/reject in Seat Swap.`,
          candidate.journeyId,
        );

        return request;
      });

      res.json({ request: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Proposal failed.';
      if (msg.startsWith('CONFLICT:')) return res.status(409).json({ error: msg.slice(9) });
      if (msg.startsWith('INVALID:')) return res.status(400).json({ error: msg.slice(8) });
      if (msg.startsWith('NOT_FOUND:')) return res.status(404).json({ error: msg.slice(10) });
      return res.status(500).json({ error: msg });
    }
  });

  // 12. Accept Swap Request (Mutual Consent + @Transactional + Optimistic Lock)
  app.post('/api/seat-exchange/accept/:requestId', (req, res) => {
    const { approvingPassengerId, expectedVersion } = req.body ?? {};
    if (!approvingPassengerId) {
      return res.status(400).json({ error: 'approvingPassengerId is required.' });
    }

    try {
      const result = store.runTransaction((db) => {
        const reqRecord = db.requests.find((r) => r.requestId === req.params.requestId);
        if (!reqRecord) {
          throw new Error('NOT_FOUND:Seat exchange request not found.');
        }
        const versionToUse = expectedVersion !== undefined ? Number(expectedVersion) : reqRecord.version;
        const swapRes = executeMutualSeatSwapAtomic(
          db,
          reqRecord.requestId,
          String(approvingPassengerId).toUpperCase(),
          versionToUse,
          new Date().toISOString(),
        );
        if (!swapRes.ok) {
          throw new Error(`SWAP_ERROR:${swapRes.error}`);
        }

        const tx = swapRes.transaction!;
        pushNotification(
          tx.passengerA,
          'SEAT_SWAP',
          'Seat Exchange Approved!',
          `Mutual consent completed with ${tx.passengerBName}. Application seat updated to ${tx.passengerANewSeat}.`,
          reqRecord.journeyId,
        );
        pushNotification(
          tx.passengerB,
          'SEAT_SWAP',
          'Seat Exchange Approved!',
          `Mutual consent completed with ${tx.passengerAName}. Application seat updated to ${tx.passengerBNewSeat}.`,
          reqRecord.targetJourneyId ?? undefined,
        );

        return { request: reqRecord, transaction: tx };
      });

      res.json({
        approved: true,
        ...result,
        banner: 'SEAT EXCHANGE REQUEST APPROVED!',
        disclaimer: 'Official berth reassignment is subject to applicable railway rules and authorization.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Approval failed.';
      if (msg.startsWith('NOT_FOUND:')) return res.status(404).json({ error: msg.slice(10) });
      if (msg.startsWith('SWAP_ERROR:')) return res.status(409).json({ error: msg.slice(11) });
      return res.status(500).json({ error: msg });
    }
  });

  // 13. Reject Swap Request
  app.post('/api/seat-exchange/reject/:requestId', (req, res) => {
    const { passengerId } = req.body ?? {};
    try {
      const updated = store.runTransaction((db) => {
        const reqRecord = db.requests.find((r) => r.requestId === req.params.requestId);
        if (!reqRecord) throw new Error('NOT_FOUND:Request not found.');
        if (reqRecord.requestStatus === 'COMPLETED') {
          throw new Error('CONFLICT:Completed swaps cannot be rejected.');
        }
        reqRecord.requestStatus = 'REJECTED';
        reqRecord.consentStatus = 'DECLINED';
        reqRecord.updatedAt = new Date().toISOString();
        reqRecord.version += 1;

        pushNotification(
          reqRecord.requesterId,
          'SEAT_SWAP',
          'Seat Swap Request Declined',
          `Request ${reqRecord.requestId} was declined by ${passengerId || reqRecord.targetPassengerId || 'the matched passenger'}.`,
          reqRecord.journeyId,
        );
        return reqRecord;
      });
      res.json({ request: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reject failed.';
      if (msg.startsWith('NOT_FOUND:')) return res.status(404).json({ error: msg.slice(10) });
      if (msg.startsWith('CONFLICT:')) return res.status(409).json({ error: msg.slice(9) });
      return res.status(500).json({ error: msg });
    }
  });

  // 14. Cancel Swap Request
  app.post('/api/seat-exchange/cancel/:requestId', (req, res) => {
    try {
      const updated = store.runTransaction((db) => {
        const reqRecord = db.requests.find((r) => r.requestId === req.params.requestId);
        if (!reqRecord) throw new Error('NOT_FOUND:Request not found.');
        if (reqRecord.requestStatus === 'COMPLETED') {
          throw new Error('CONFLICT:Completed swaps cannot be cancelled.');
        }
        reqRecord.requestStatus = 'CANCELLED';
        reqRecord.updatedAt = new Date().toISOString();
        reqRecord.version += 1;
        return reqRecord;
      });
      res.json({ request: updated });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cancel failed.';
      if (msg.startsWith('NOT_FOUND:')) return res.status(404).json({ error: msg.slice(10) });
      if (msg.startsWith('CONFLICT:')) return res.status(409).json({ error: msg.slice(9) });
      return res.status(500).json({ error: msg });
    }
  });

  // 15. Seat Swap Dashboard & History
  app.get('/api/seat-exchange/dashboard/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    const nowIso = new Date().toISOString();

    const myRequests = db.requests.filter((r) => r.requesterId === pid);
    const incomingRequests = db.requests.filter(
      (r) =>
        r.targetPassengerId === pid &&
        (r.requestStatus === 'MATCHED_AWAITING_CONSENT' || r.requestStatus === 'PENDING'),
    );

    const activeMyReq = myRequests.find(
      (r) => (r.requestStatus === 'PENDING' || r.requestStatus === 'MATCHED_AWAITING_CONSENT') && !isRequestExpired(r, nowIso),
    );
    const matchingPassengers = activeMyReq
      ? findCompatibleSwapMatches(activeMyReq, db.requests, db.journeys, db.seats, db.trains, nowIso)
      : [];

    const acceptedRequests = db.requests.filter(
      (r) => (r.requesterId === pid || r.targetPassengerId === pid) && (r.requestStatus === 'ACCEPTED' || r.requestStatus === 'COMPLETED'),
    );
    const rejectedRequests = db.requests.filter(
      (r) => (r.requesterId === pid || r.targetPassengerId === pid) && r.requestStatus === 'REJECTED',
    );
    const cancelledRequests = db.requests.filter(
      (r) => (r.requesterId === pid || r.targetPassengerId === pid) && r.requestStatus === 'CANCELLED',
    );
    const history = db.transactions.filter((t) => t.passengerA === pid || t.passengerB === pid);

    res.json({
      myRequests,
      incomingRequests,
      matchingPassengers,
      acceptedRequests,
      rejectedRequests,
      cancelledRequests,
      history,
    });
  });

  app.get('/api/seat-exchange/history/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    const transactions = db.transactions.filter((t) => t.passengerA === pid || t.passengerB === pid);
    const requests = db.requests.filter((r) => r.requesterId === pid || r.targetPassengerId === pid);
    res.json({ transactions, requests });
  });

  // 16. Coach Navigator Layout
  app.get('/api/coach/:coachId/layout', (req, res) => {
    const db = store.getSnapshot();
    const coachId = req.params.coachId.toUpperCase();
    const berthNum = req.query.berth ? Number(req.query.berth) : undefined;
    const layout = buildCoachLayout72(coachId, db.seats, db.passengers);
    const targetBerth = berthNum ? layout.find((b) => b.berthNumber === berthNum) : undefined;
    const waypoints = targetBerth ? computeAisleWaypointsToBerth(targetBerth) : [];
    res.json({
      coachId,
      modelLabel: 'Representative 72-Berth Sleeper Coach Layout (Demonstration)',
      berths: layout,
      targetBerth: targetBerth ?? null,
      routeWaypoints: waypoints,
    });
  });

  // 17. Journey Circle
  app.get('/api/journey-circle/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    const contacts = db.trustedContacts.filter((c) => c.passengerId === pid);
    const shares = db.journeyShares.filter((s) => s.passengerId === pid);
    res.json({ contacts, shares });
  });

  app.post('/api/journey-circle/contacts', (req, res) => {
    const { passengerId, contactName, contactPhone, relation = 'Family' } = req.body ?? {};
    if (!passengerId || !contactName || !contactPhone) {
      return res.status(400).json({ error: 'passengerId, contactName, and contactPhone are required.' });
    }
    const contact = store.runTransaction((db) => {
      const c = {
        contactId: `CNT-${Date.now()}`,
        passengerId: String(passengerId).toUpperCase(),
        contactName: String(contactName).trim(),
        contactPhone: String(contactPhone).trim(),
        relation: String(relation).trim(),
        sharingPermission: true,
      };
      db.trustedContacts.push(c);
      return c;
    });
    res.status(201).json({ contact });
  });

  app.post('/api/journey-circle/share', (req, res) => {
    const { passengerId, journeyId, contactId } = req.body ?? {};
    if (!passengerId || !journeyId || !contactId) {
      return res.status(400).json({ error: 'passengerId, journeyId, and contactId are required.' });
    }
    try {
      const share = store.runTransaction((db) => {
        const pid = String(passengerId).toUpperCase();
        const contact = db.trustedContacts.find((c) => c.contactId === contactId && c.passengerId === pid);
        if (!contact) throw new Error('Trusted contact not found.');
        contact.sharingPermission = true;
        const shareObj = {
          shareId: `SHR-${Date.now()}`,
          journeyId,
          passengerId: pid,
          contactId,
          contactName: contact.contactName,
          shareToken: `CIRCLE-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          permissionStatus: 'ACTIVE' as const,
          expiryTime: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
        };
        db.journeyShares.unshift(shareObj);
        pushNotification(
          pid,
          'JOURNEY',
          'Journey Circle Sharing Activated',
          `Live demonstration timeline shared securely with ${contact.contactName}.`,
          journeyId,
        );
        return shareObj;
      });
      res.status(201).json({ share });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Unable to share journey.' });
    }
  });

  app.post('/api/journey-circle/revoke/:shareId', (req, res) => {
    const updated = store.runTransaction((db) => {
      const s = db.journeyShares.find((x) => x.shareId === req.params.shareId);
      if (!s) return null;
      s.permissionStatus = 'REVOKED';
      const c = db.trustedContacts.find((x) => x.contactId === s.contactId);
      if (c) c.sharingPermission = false;
      return s;
    });
    if (!updated) return res.status(404).json({ error: 'Share record not found.' });
    res.json({ share: updated });
  });

  app.post('/api/journey-circle/advance/:journeyId', (req, res) => {
    const journey = store.runTransaction((db) => {
      const j = db.journeys.find((x) => x.journeyId === req.params.journeyId);
      if (!j) return null;
      j.stageIndex = (j.stageIndex + 1) % 7;
      return j;
    });
    if (!journey) return res.status(404).json({ error: 'Journey not found.' });
    res.json({ journey });
  });

  // 18. Food on Track
  app.get('/api/food/menu', (_req, res) => {
    const db = store.getSnapshot();
    res.json({ items: db.foodItems });
  });

  app.get('/api/food/orders/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    res.json({ orders: db.foodOrders.filter((o) => o.passengerId === pid) });
  });

  app.post('/api/food/orders', (req, res) => {
    const { passengerId, journeyId, coachNumber, berthNumber, deliveryStation, items } = req.body ?? {};
    if (!passengerId || !journeyId || !deliveryStation || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Passenger, verified journey, delivery station, and cart items are required.' });
    }

    try {
      const order = store.runTransaction((db) => {
        const pid = String(passengerId).toUpperCase();
        const journey = db.journeys.find((j) => j.journeyId === journeyId && j.passengerId === pid);
        if (!journey || journey.verificationStatus !== 'VERIFIED') {
          throw new Error('Food orders must be linked to an active VERIFIED journey.');
        }

        let amountInr = 0;
        let vendorName = 'RailSaathi Partner Kitchen';
        const resolvedItems = items.map((entry: { itemId: string; quantity: number }) => {
          const menuItem = db.foodItems.find((f) => f.itemId === entry.itemId);
          if (!menuItem) throw new Error(`Menu item ${entry.itemId} not found.`);
          const qty = Math.max(1, Number(entry.quantity || 1));
          amountInr += menuItem.priceInr * qty;
          vendorName = menuItem.vendorName;
          return {
            itemId: menuItem.itemId,
            name: menuItem.name,
            quantity: qty,
            priceInr: menuItem.priceInr,
          };
        });

        const newOrder = {
          orderId: `ORD-${Date.now()}`,
          journeyId: journey.journeyId,
          passengerId: pid,
          trainNumber: journey.trainNumber,
          coachNumber: String(coachNumber || 'S3'),
          berthNumber: Number(berthNumber || 42),
          deliveryStation: String(deliveryStation),
          vendorName,
          items: resolvedItems,
          amountInr,
          paymentStatus: 'SANDBOX_PAID' as const,
          orderStatus: 'Order Placed' as FoodOrderStatus,
          createdAt: new Date().toISOString(),
        };

        db.foodOrders.unshift(newOrder);
        pushNotification(
          pid,
          'FOOD',
          `Food Order Confirmed · ${newOrder.orderId}`,
          `Sandbox payment Rs. ${amountInr} successful for delivery at ${deliveryStation} (Coach ${newOrder.coachNumber}, Berth ${newOrder.berthNumber}).`,
          journey.journeyId,
        );
        return newOrder;
      });
      res.status(201).json({ order });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to place order.' });
    }
  });

  app.post('/api/food/orders/:orderId/advance', (req, res) => {
    const stages: FoodOrderStatus[] = [
      'Order Placed',
      'Restaurant Accepted',
      'Preparing',
      'Ready for Delivery',
      'Delivered',
    ];
    const order = store.runTransaction((db) => {
      const o = db.foodOrders.find((x) => x.orderId === req.params.orderId);
      if (!o) return null;
      const idx = stages.indexOf(o.orderStatus);
      if (idx < stages.length - 1) {
        o.orderStatus = stages[idx + 1];
        pushNotification(
          o.passengerId,
          'FOOD',
          `Food Order Update · ${o.orderId}`,
          `Status changed to "${o.orderStatus}" for delivery at ${o.deliveryStation}.`,
          o.journeyId,
        );
      }
      return o;
    });
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    res.json({ order });
  });

  // 19. Notifications & Real-Time SSE stream
  app.get('/api/notifications/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    res.json({ notifications: db.notifications.filter((n) => n.passengerId === pid) });
  });

  app.post('/api/notifications/:notificationId/read', (req, res) => {
    const notif = store.runTransaction((db) => {
      const n = db.notifications.find((x) => x.notificationId === req.params.notificationId);
      if (n) n.readStatus = true;
      return n ?? null;
    });
    if (!notif) return res.status(404).json({ error: 'Notification not found.' });
    res.json({ notification: notif });
  });

  app.get('/api/notifications/stream/:passengerId', (req, res) => {
    const pid = req.params.passengerId.toUpperCase();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ passengerId: pid })}\n\n`);

    const unsubscribe = store.subscribeNotifications(pid, (payload) => {
      res.write(`event: notification\ndata: ${JSON.stringify(payload)}\n\n`);
    });
    const ping = setInterval(() => {
      res.write(`: ping\n\n`);
    }, 25000);

    req.on('close', () => {
      clearInterval(ping);
      unsubscribe();
    });
  });

  // 20. Emergency Support
  app.get('/api/emergency/:passengerId', (req, res) => {
    const db = store.getSnapshot();
    const pid = req.params.passengerId.toUpperCase();
    res.json({ requests: db.emergencyRequests.filter((e) => e.passengerId === pid) });
  });

  app.post('/api/emergency/request', (req, res) => {
    const { passengerId, journeyId, trainNumber, coachNumber, berthNumber, category, description } = req.body ?? {};
    if (!passengerId || !coachNumber || !berthNumber || !category || !description) {
      return res.status(400).json({ error: 'All emergency assistance fields are required.' });
    }
    const created = store.runTransaction((db) => {
      const pid = String(passengerId).toUpperCase();
      const pax = db.passengers.find((p) => p.passengerId === pid);
      const record = {
        emergencyId: `EMG-${Date.now()}`,
        passengerId: pid,
        passengerName: pax?.fullName ?? 'Registered Passenger',
        journeyId,
        trainNumber,
        coachNumber: String(coachNumber),
        berthNumber: Number(berthNumber),
        category: category as EmergencyCategory,
        description: String(description).trim(),
        status: 'LOGGED_DEMO' as const,
        disclaimer:
          'Logged in RailSaathi demonstration support queue. This app does NOT contact official railway emergency services automatically. Call 139 or 112 in a real emergency.',
        createdAt: new Date().toISOString(),
      };
      db.emergencyRequests.unshift(record);
      pushNotification(
        pid,
        'EMERGENCY',
        `Support Request Logged · ${record.emergencyId}`,
        `${category} logged for Coach ${coachNumber}, Berth ${berthNumber}. For urgent real-world help, call 139 or 112.`,
        journeyId,
      );
      return record;
    });
    res.status(201).json({ request: created });
  });

  // 21. Saathi AI Assistant
  app.post('/api/assistant/chat', async (req, res) => {
    const { message, history = [] } = req.body ?? {};
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message text is required.' });
    }
    const result = await generateAssistantReply(message, Array.isArray(history) ? history : []);
    res.json(result);
  });

  // 22. Admin Overview & Demonstration Test Suite
  app.get('/api/admin/overview', (req, res) => {
    const auth = getAuthFromReq(req);
    const db = store.getSnapshot();
    // Allow viewing in academic demonstration mode while clearly labelling admin role
    const pendingSwaps = db.requests.filter(
      (r) => r.requestStatus === 'PENDING' || r.requestStatus === 'MATCHED_AWAITING_CONSENT',
    );
    res.json({
      callerRole: auth?.role ?? 'DEMO_VIEWER',
      counts: {
        registeredPassengers: db.passengers.length,
        activeJourneys: db.journeys.filter((j) => j.verificationStatus === 'VERIFIED').length,
        pendingSeatSwaps: pendingSwaps.length,
        completedExchanges: db.transactions.length,
        foodOrders: db.foodOrders.length,
        emergencyRequests: db.emergencyRequests.length,
        notifications: db.notifications.length,
      },
      requests: db.requests,
      transactions: db.transactions,
      foodOrders: db.foodOrders,
      emergencyRequests: db.emergencyRequests,
      recentNotifications: db.notifications.slice(0, 15),
      governanceNotice:
        'Administrators may review platform demonstration records only and cannot modify official railway reservations.',
    });
  });

  app.post('/api/admin/reset-demo', (_req, res) => {
    const fresh = store.resetToSeed();
    res.json({
      ok: true,
      passengerCount: fresh.passengers.length,
      message: 'Demonstration records reset cleanly.',
    });
  });

  // Error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAIL SAATHI full-stack server running at http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start RAIL SAATHI server:', err);
  process.exit(1);
});
