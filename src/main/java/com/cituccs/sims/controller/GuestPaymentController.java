
package com.cituccs.sims.controller;

import com.cituccs.sims.service.PlayerPaymentService;
import com.cituccs.sims.web.PlayerBookingModels.BookingDetails;
import com.cituccs.sims.web.PlayerBookingModels.PaymentRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/guest/bookings")
public class GuestPaymentController {

    private final PlayerPaymentService paymentService;

    public GuestPaymentController(PlayerPaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @GetMapping("/{bookingId}")
    public BookingDetails details(
            @PathVariable Long bookingId,
            @RequestHeader(value = "Authorization", required = false) String authorization) {

        String token = extractToken(authorization);

        return paymentService.getGuestDetails(bookingId, token);
    }

    @PostMapping("/{bookingId}/payment")
    public BookingDetails submitPayment(
            @PathVariable Long bookingId,
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) PaymentRequest request) {

        String token = extractToken(authorization);

        return paymentService.submitGuestReference(
                bookingId,
                token,
                request == null ? null : request.referenceNumber()
        );
    }

    private String extractToken(String authorization) {
        if (authorization == null
                || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Guest access token is required."
            );
        }

        String token = authorization.substring(7).trim();

        if (token.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Guest access token is required."
            );
        }

        return token;
    }
}
