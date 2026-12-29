package com.railsaathi.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "seat_exchange_request")
public class SeatExchangeRequest {
    @Id
    @Column(name = "request_id", length = 36)
    private String requestId;

    @Column(name = "journey_id", nullable = false, length = 36)
    private String journeyId;

    @Column(name = "requester_id", nullable = false, length = 32)
    private String requesterId;

    @Column(name = "target_passenger_id", length = 32)
    private String targetPassengerId;

    @Column(name = "requested_berth", nullable = false, length = 32)
    private String requestedBerth;

    @Column(name = "current_berth", nullable = false, length = 32)
    private String currentBerth;

    @Column(name = "consent_status", nullable = false, length = 32)
    private String consentStatus;

    @Column(name = "request_status", nullable = false, length = 32)
    private String requestStatus;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getJourneyId() { return journeyId; }
    public void setJourneyId(String journeyId) { this.journeyId = journeyId; }
    public String getRequesterId() { return requesterId; }
    public void setRequesterId(String requesterId) { this.requesterId = requesterId; }
    public String getTargetPassengerId() { return targetPassengerId; }
    public void setTargetPassengerId(String targetPassengerId) { this.targetPassengerId = targetPassengerId; }
    public String getRequestedBerth() { return requestedBerth; }
    public void setRequestedBerth(String requestedBerth) { this.requestedBerth = requestedBerth; }
    public String getCurrentBerth() { return currentBerth; }
    public void setCurrentBerth(String currentBerth) { this.currentBerth = currentBerth; }
    public String getConsentStatus() { return consentStatus; }
    public void setConsentStatus(String consentStatus) { this.consentStatus = consentStatus; }
    public String getRequestStatus() { return requestStatus; }
    public void setRequestStatus(String requestStatus) { this.requestStatus = requestStatus; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
