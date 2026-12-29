package com.railsaathi.service;

import com.railsaathi.entity.Seat;
import com.railsaathi.entity.SeatExchangeRequest;
import com.railsaathi.repository.SeatExchangeRequestRepository;
import com.railsaathi.repository.SeatRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/**
 * Handles atomic mutual-consent berth swaps using Spring @Transactional and JPA @Version optimistic locking.
 * Application-level records only; official berth reassignment remains subject to applicable railway rules.
 */
@Service
public class SeatExchangeService {

    private final SeatExchangeRequestRepository requestRepository;
    private final SeatRepository seatRepository;
    private final NotificationService notificationService;

    public SeatExchangeService(
            SeatExchangeRequestRepository requestRepository,
            SeatRepository seatRepository,
            NotificationService notificationService) {
        this.requestRepository = requestRepository;
        this.seatRepository = seatRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public SeatExchangeRequest acceptWithMutualConsent(String requestId, String approvingPassengerId, String targetJourneyId) {
        SeatExchangeRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Seat exchange request not found: " + requestId));

        if (req.getExpiresAt().isBefore(Instant.now())) {
            req.setRequestStatus("EXPIRED");
            requestRepository.save(req);
            throw new IllegalStateException("Seat exchange request has expired.");
        }

        if (!approvingPassengerId.equals(req.getTargetPassengerId())) {
            throw new SecurityException("Only the matched target passenger can finalize mutual consent.");
        }

        Seat seatA = seatRepository.findByJourneyId(req.getJourneyId())
                .orElseThrow(() -> new IllegalStateException("Requester seat record unavailable."));
        Seat seatB = seatRepository.findByJourneyId(targetJourneyId)
                .orElseThrow(() -> new IllegalStateException("Target passenger seat record unavailable."));

        String coachA = seatA.getCoachNumber();
        int berthA = seatA.getBerthNumber();
        String typeA = seatA.getBerthType();

        seatA.setCoachNumber(seatB.getCoachNumber());
        seatA.setBerthNumber(seatB.getBerthNumber());
        seatA.setBerthType(seatB.getBerthType());

        seatB.setCoachNumber(coachA);
        seatB.setBerthNumber(berthA);
        seatB.setBerthType(typeA);

        seatRepository.save(seatA);
        seatRepository.save(seatB);

        req.setConsentStatus("MUTUAL_APPROVED");
        req.setRequestStatus("COMPLETED");
        SeatExchangeRequest saved = requestRepository.save(req);

        notificationService.notify(req.getRequesterId(), req.getJourneyId(),
                "SEAT EXCHANGE REQUEST APPROVED! Subject to applicable railway authorization.");
        notificationService.notify(req.getTargetPassengerId(), targetJourneyId,
                "SEAT EXCHANGE REQUEST APPROVED! Subject to applicable railway authorization.");

        return saved;
    }
}
