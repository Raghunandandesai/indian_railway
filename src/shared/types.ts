export type UserRole = 'PASSENGER' | 'ADMIN';

export type BerthType =
  | 'Lower'
  | 'Middle'
  | 'Upper'
  | 'Side Lower'
  | 'Side Upper'
  | 'Any';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'EXPIRED' | 'CANCELLED' | 'COMPLETED';

export type SwapRequestStatus =
  | 'PENDING'
  | 'MATCHED_AWAITING_CONSENT'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'EXPIRED';

export type ConsentStatus = 'NONE' | 'REQUESTER_ONLY' | 'MUTUAL_APPROVED' | 'DECLINED';

export type JourneyStage =
  | 'Ticket Added'
  | 'Journey Verified'
  | 'Boarding Reminder'
  | 'Train Departed'
  | 'Journey In Progress'
  | 'Destination Approaching'
  | 'Journey Completed';

export type FoodOrderStatus =
  | 'Order Placed'
  | 'Restaurant Accepted'
  | 'Preparing'
  | 'Ready for Delivery'
  | 'Delivered';

export type EmergencyCategory =
  | 'Medical assistance'
  | 'Security concern'
  | 'Passenger assistance'
  | 'Lost belongings'
  | 'Other emergency';

export interface PassengerPublic {
  passengerId: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: string;
  isDemoRecord: boolean;
}

export interface PassengerRecord extends PassengerPublic {
  passwordHash: string;
}

export interface TrainStationStop {
  code: string;
  name: string;
  scheduledArrival: string;
  scheduledDeparture: string;
  distanceKm: number;
  platform: string;
}

export interface Train {
  trainId: string;
  trainNumber: string;
  trainName: string;
  sourceStation: string;
  destinationStation: string;
  currentStationIndex: number;
  delayMinutes: number;
  statusLabel: string;
  stops: TrainStationStop[];
  isDemoData: boolean;
}

export interface Journey {
  journeyId: string;
  passengerId: string;
  trainId: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string; // DD-MM-YYYY
  boardingStation: string;
  destinationStation: string;
  pnrReference: string;
  verificationStatus: VerificationStatus;
  stageIndex: number; // 0..6 for JourneyStage
  isDemoRecord: boolean;
}

export interface Seat {
  seatId: string;
  journeyId: string;
  passengerId: string;
  coachNumber: string;
  berthNumber: number;
  berthType: Exclude<BerthType, 'Any'>;
  version: number; // Optimistic locking version
}

export interface SeatExchangeRequest {
  requestId: string;
  journeyId: string;
  requesterId: string;
  requesterName: string;
  trainId: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  boardingStation: string;
  destinationStation: string;
  targetPassengerId: string | null;
  targetPassengerName: string | null;
  targetJourneyId: string | null;
  targetCoach: string | null;
  targetBerthNumber: number | null;
  targetBerthType: Exclude<BerthType, 'Any'> | null;
  currentCoach: string;
  currentBerthNumber: number;
  currentBerthType: Exclude<BerthType, 'Any'>;
  preferredCoach: string;
  preferredBerth: BerthType;
  reason: string;
  consentStatus: ConsentStatus;
  requesterConsented: boolean;
  targetConsented: boolean;
  requestStatus: SwapRequestStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  version: number; // Optimistic locking
}

export interface ExchangeTransaction {
  transactionId: string;
  requestId: string;
  passengerA: string;
  passengerAName: string;
  passengerAOldSeat: string;
  passengerANewSeat: string;
  passengerB: string;
  passengerBName: string;
  passengerBOldSeat: string;
  passengerBNewSeat: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  approvalTimestamp: string;
  transactionStatus: 'COMMITTED' | 'ROLLED_BACK';
  disclaimer: string;
}

export interface SeatMatchCandidate {
  candidateRequestId: string;
  passengerId: string;
  passengerName: string;
  journeyId: string;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  boardingStation: string;
  destinationStation: string;
  coachNumber: string;
  berthNumber: number;
  berthType: Exclude<BerthType, 'Any'>;
  preferredBerth: BerthType;
  reason: string;
  compatibilityScore: number;
  compatibilityNote: string;
}

export interface FoodItem {
  itemId: string;
  name: string;
  category: 'Veg' | 'Non-Veg';
  cuisine: string;
  priceInr: number;
  prepMinutes: number;
  vendorName: string;
  imageUrl?: string;
  description: string;
  availableStations: string[];
}

export interface FoodOrder {
  orderId: string;
  journeyId: string;
  passengerId: string;
  trainNumber: string;
  coachNumber: string;
  berthNumber: number;
  deliveryStation: string;
  vendorName: string;
  items: { itemId: string; name: string; quantity: number; priceInr: number }[];
  amountInr: number;
  paymentStatus: 'SANDBOX_PAID' | 'PENDING';
  orderStatus: FoodOrderStatus;
  createdAt: string;
}

export interface NotificationItem {
  notificationId: string;
  passengerId: string;
  journeyId?: string;
  category: 'VERIFICATION' | 'SEAT_SWAP' | 'FOOD' | 'JOURNEY' | 'EMERGENCY';
  title: string;
  message: string;
  createdAt: string;
  readStatus: boolean;
}

export interface TrustedContact {
  contactId: string;
  passengerId: string;
  contactName: string;
  contactPhone: string;
  relation: string;
  sharingPermission: boolean;
}

export interface JourneyShare {
  shareId: string;
  journeyId: string;
  passengerId: string;
  contactId: string;
  contactName: string;
  shareToken: string;
  permissionStatus: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  expiryTime: string;
  createdAt: string;
}

export interface EmergencyRequest {
  emergencyId: string;
  passengerId: string;
  passengerName: string;
  journeyId?: string;
  trainNumber?: string;
  coachNumber: string;
  berthNumber: number;
  category: EmergencyCategory;
  description: string;
  status: 'LOGGED_DEMO' | 'ACKNOWLEDGED_DEMO' | 'RESOLVED_DEMO';
  disclaimer: string;
  createdAt: string;
}

export interface CoachBerthLayoutItem {
  berthNumber: number;
  berthType: Exclude<BerthType, 'Any'>;
  bay: number;
  side: 'MAIN_LEFT' | 'MAIN_RIGHT' | 'SIDE';
  level: 'LOWER' | 'MIDDLE' | 'UPPER';
  x: number;
  y: number;
  z: number;
  occupantPassengerId?: string;
  occupantName?: string;
}

export interface AssistantChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  source: 'GEMINI' | 'RULE_ENGINE';
  timestamp: string;
}
