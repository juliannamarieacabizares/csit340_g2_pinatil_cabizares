package com.cituccs.sims.service;

import com.cituccs.sims.policy.BookingExpirationPolicy;

import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.entity.BookingCancellation;
import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.entity.User;
import com.cituccs.sims.repository.BookingCancellationRepository;
import com.cituccs.sims.repository.BookingRepository;
import com.cituccs.sims.repository.PaymentRepository;
import com.cituccs.sims.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

// Lets an admin confirm or reject a player's submitted GCash reference.
// This is the step that was missing: without it, a paid booking could
// never move past "Submitted" to "Paid" / "Confirmed".
@Service
public class AdminPaymentService {

    private static final ZoneId ZONE = BookingExpirationPolicy.ZONE;

    // Same length as the original 30-minute hold in PlayerBookingService,
    // given back to the player if their payment is rejected so they can
    // try again before the court is released to someone else.
    private static final int RETRY_HOLD_MINUTES = BookingExpirationPolicy.RETRY_HOLD_MINUTES;

    private final PaymentRepository paymentRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final BookingCancellationRepository bookingCancellationRepository;

    public AdminPaymentService(
            PaymentRepository paymentRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository,
            BookingCancellationRepository bookingCancellationRepository) {

        this.paymentRepository = paymentRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.bookingCancellationRepository = bookingCancellationRepository;
    }

    public List<Payment> getPendingPayments() {
        // Skip payments whose booking was already cancelled: they can no
        // longer be confirmed, so they would stay in the list forever.
        return paymentRepository.findByPaymentStatusOrderByCreatedAtAsc("SUBMITTED").stream()
                .filter(payment -> "PENDING".equals(payment.getBooking().getBookingStatus()))
                .toList();
    }

    @Transactional
    public Payment confirmPayment(Long paymentId, Long adminId) {
        Payment payment = getSubmittedPayment(paymentId);
        User admin = getAdmin(adminId);
        Booking booking = requirePendingBooking(payment);

        LocalDateTime now = LocalDateTime.now(ZONE);

        payment.setPaymentStatus("PAID");
        payment.setVerifiedBy(admin);
        payment.setVerifiedAt(now);
        payment.setPaidAt(now);
        paymentRepository.save(payment);

        booking.setBookingStatus("CONFIRMED");
        bookingRepository.save(booking);

        return payment;
    }

    @Transactional
    public Payment rejectPayment(Long paymentId, Long adminId) {
        Payment payment = getSubmittedPayment(paymentId);
        User admin = getAdmin(adminId);
        Booking booking = requirePendingBooking(payment);

        LocalDateTime now = LocalDateTime.now(ZONE);

        payment.setPaymentStatus("REJECTED");
        payment.setVerifiedBy(admin);
        payment.setVerifiedAt(now);
        paymentRepository.save(payment);

        // Give the player a fresh hold so they can submit another
        // reference instead of losing the court immediately.
        booking.setExpiresAt(now.plusMinutes(RETRY_HOLD_MINUTES));
        bookingRepository.save(booking);

        return payment;
    }

    public org.springframework.data.domain.Page<Payment> getRefundHistory(int page) {
        if (page < 0 || page > 100000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid page.");
        }
        return paymentRepository.findRefundHistory(
                org.springframework.data.domain.PageRequest.of(page, 10));
    }

    public List<Payment> getPendingRefunds() {
        return paymentRepository.findByPaymentStatusOrderByCreatedAtAsc("REFUND_NEEDED");
    }

    // Looked up per payment so the controller never has to reach into the
    // cancellation module's repository itself. A booking can have at most
    // one cancellation request (requestCancellation enforces that), so
    // this is always the one tied to this payment's booking, or zero if
    // none exists yet.
    public BigDecimal getRefundAmountForBooking(Long bookingId) {
        return bookingCancellationRepository
                .findByBooking_BookingId(bookingId)
                .map(BookingCancellation::getRefundAmount)
                .orElse(BigDecimal.ZERO);
    }

    @Transactional
    public Payment completeRefund(Long paymentId, Long adminId) {
        User admin = getAdmin(adminId);

        Long bookingId =
                paymentRepository
                        .findBookingId(paymentId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Payment not found."));

        bookingRepository
                .findByIdForUpdate(bookingId)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Booking not found."));

        Payment payment =
                paymentRepository
                        .findById(paymentId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Payment not found."));

        if (!"REFUND_NEEDED".equals(payment.getPaymentStatus())
                || !"CANCELLED".equals(payment.getBooking().getBookingStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Refund is not pending.");
        }

        payment.setPaymentStatus("REFUNDED");
        payment.setRefundedAt(LocalDateTime.now(ZONE));
        payment.setRefundedBy(admin);
        return paymentRepository.save(payment);
    }

    private Payment getSubmittedPayment(Long paymentId) {
        Long bookingId =
                paymentRepository
                        .findBookingId(paymentId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Payment not found."));
        bookingRepository
                .findByIdForUpdate(bookingId)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Booking not found."));
        Payment payment =
                paymentRepository
                        .findById(paymentId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Payment not found."));

        if (!"SUBMITTED".equals(payment.getPaymentStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This payment was already " + payment.getPaymentStatus().toLowerCase() + ".");
        }

        return payment;
    }

    private Booking requirePendingBooking(Payment payment) {
        Booking booking = payment.getBooking();

        if (!"PENDING".equals(booking.getBookingStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This booking is "
                            + booking.getBookingStatus().toLowerCase()
                            + ", so its payment can no longer be verified.");
        }

        return booking;
    }

    private User getAdmin(Long adminId) {
        return userRepository
                .findById(adminId)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.UNAUTHORIZED, "Admin account not found."));
    }
}
