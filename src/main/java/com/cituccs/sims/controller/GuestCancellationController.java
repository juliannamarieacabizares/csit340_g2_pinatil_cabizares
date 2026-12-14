package com.cituccs.sims.controller;

import com.cituccs.sims.entity.BookingCancellation;
import com.cituccs.sims.service.BookingCancellationService;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/guest/bookings/{bookingId}/cancellation")
public class GuestCancellationController {
    private final BookingCancellationService service;

    public GuestCancellationController(BookingCancellationService service) {
        this.service = service;
    }

    public record Reason(String reason) {}

    public record Result(String status, BigDecimal refundAmount, String reason) {}

    private Result result(BookingCancellation c) {
        return c == null
                ? new Result("NONE", null, null)
                : new Result(
                        c.getCancellationStatus(),
                        service.getRefundPreview(c).amount(),
                        c.getFacilityReason() == null ? c.getReason() : c.getFacilityReason());
    }

    private String token(String header) {
        if (header == null
                || !header.regionMatches(true, 0, "Bearer ", 0, 7)
                || header.substring(7).isBlank())
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Guest access token required.");
        return header.substring(7).trim();
    }

    @GetMapping
    public Result get(
            @PathVariable Long bookingId,
            @RequestHeader(value = "Authorization", required = false) String auth) {
        return result(service.getGuestCancellation(bookingId, token(auth)));
    }

    @PostMapping
    public Result request(
            @PathVariable Long bookingId,
            @RequestHeader(value = "Authorization", required = false) String auth,
            @RequestBody Reason body) {
        return result(service.requestGuestCancellation(bookingId, token(auth), body.reason()));
    }
}
