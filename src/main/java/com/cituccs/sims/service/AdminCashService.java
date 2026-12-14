package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.policy.BookingExpirationPolicy;
import com.cituccs.sims.web.PlayerBookingModels.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.LocalDateTime;
import java.math.BigDecimal;

@Service
public class AdminCashService {
    private final PlayerBookingService engine;
    private final BookingRepository bookings;
    private final PaymentRepository payments;
    private final UserRepository users;
    private final BookingCancellationRepository cancellations;

    public AdminCashService(
            PlayerBookingService engine,
            BookingRepository bookings,
            PaymentRepository payments,
            UserRepository users,
            BookingCancellationRepository cancellations) {
        this.engine = engine;
        this.bookings = bookings;
        this.payments = payments;
        this.users = users;
        this.cancellations = cancellations;
    }

    public record Receipt(
            Long bookingId,
            String bookingReference,
            BigDecimal totalAmount,
            String guestAccessToken) {}

    @Transactional
    public Receipt walkIn(Long adminId, GuestBookingRequest request, BigDecimal expectedAmount) {
        User admin = admin(adminId);
        GuestBookingCreated created = engine.createGuestBooking(request);
        return settle(admin, created.bookingId(), expectedAmount, created.guestAccessToken());
    }

    @Transactional
    public Receipt cash(Long adminId, Long id, BigDecimal expectedAmount) {
        return settle(admin(adminId), id, expectedAmount, null);
    }

    private User admin(Long id) {
        return users.findById(id)
                .filter(u -> u.getRole() == Role.ADMIN)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.FORBIDDEN, "Administrator required."));
    }

    private Receipt settle(User admin, Long id, BigDecimal expected, String token) {
        Booking b =
                bookings.findByIdForUpdate(id)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Booking not found."));
        LocalDateTime now = LocalDateTime.now(BookingExpirationPolicy.ZONE);
        if (!"PENDING".equals(b.getBookingStatus()) || BookingExpirationPolicy.isExpired(b, now))
            throw conflict("Booking is no longer payable.");
        if (cancellations
                .findByBooking_BookingId(id)
                .filter(c -> "PENDING".equals(c.getCancellationStatus()))
                .isPresent()) throw conflict("Resolve the cancellation request first.");
        if (payments.findByBookingBookingIdOrderByPaymentIdDesc(id).stream()
                .anyMatch(p -> !"REJECTED".equals(p.getPaymentStatus())))
            throw conflict("Resolve existing payment first.");
        if (expected == null || b.getTotalAmount().compareTo(expected) != 0)
            throw conflict("Price changed. Review the current total before recording cash.");
        Payment p = new Payment();
        p.setBooking(b);
        p.setPaymentMethod("CASH");
        p.setPaymentStatus("PAID");
        p.setAmount(b.getTotalAmount());
        p.setVerifiedBy(admin);
        p.setVerifiedAt(now);
        p.setPaidAt(now);
        payments.save(p);
        b.setBookingStatus("CONFIRMED");
        b.setExpiresAt(null);
        bookings.save(b);
        return new Receipt(id, b.getBookingReference(), b.getTotalAmount(), token);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
