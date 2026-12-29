package com.railsaathi.controller;

import com.railsaathi.entity.SeatExchangeRequest;
import com.railsaathi.service.SeatExchangeService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/seat-exchange")
public class SeatExchangeController {

    private final SeatExchangeService seatExchangeService;

    public SeatExchangeController(SeatExchangeService seatExchangeService) {
        this.seatExchangeService = seatExchangeService;
    }

    @PostMapping("/accept/{requestId}")
    public ResponseEntity<Map<String, Object>> acceptSwap(
            @PathVariable String requestId,
            @RequestBody Map<String, String> payload) {
        SeatExchangeRequest updated = seatExchangeService.acceptWithMutualConsent(
                requestId,
                payload.get("approvingPassengerId"),
                payload.get("targetJourneyId"));
        return ResponseEntity.ok(Map.of(
                "approved", true,
                "request", updated,
                "banner", "SEAT EXCHANGE REQUEST APPROVED!",
                "disclaimer", "Official berth reassignment is subject to applicable railway rules and authorization."
        ));
    }
}
