package com.railsaathi.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "seat")
public class Seat {
    @Id
    @Column(name = "seat_id", length = 36)
    private String seatId;

    @Column(name = "journey_id", nullable = false, unique = true, length = 36)
    private String journeyId;

    @Column(name = "coach_number", nullable = false, length = 12)
    private String coachNumber;

    @Column(name = "berth_number", nullable = false)
    private int berthNumber;

    @Column(name = "berth_type", nullable = false, length = 24)
    private String berthType;

    @Version
    @Column(name = "version", nullable = false)
    private Long version;

    public String getSeatId() { return seatId; }
    public void setSeatId(String seatId) { this.seatId = seatId; }
    public String getJourneyId() { return journeyId; }
    public void setJourneyId(String journeyId) { this.journeyId = journeyId; }
    public String getCoachNumber() { return coachNumber; }
    public void setCoachNumber(String coachNumber) { this.coachNumber = coachNumber; }
    public int getBerthNumber() { return berthNumber; }
    public void setBerthNumber(int berthNumber) { this.berthNumber = berthNumber; }
    public String getBerthType() { return berthType; }
    public void setBerthType(String berthType) { this.berthType = berthType; }
    public Long getVersion() { return version; }
    public void setVersion(Long version) { this.version = version; }
}
