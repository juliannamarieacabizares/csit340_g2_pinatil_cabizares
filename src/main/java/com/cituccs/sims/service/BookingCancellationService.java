package com.cituccs.sims.service;

import com.cituccs.sims.policy.BookingExpirationPolicy;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

@Service
public class BookingCancellationService {

    private final BookingCancellationRepository bookingCancellationRepository;
    private final BookingRepository bookingRepository;
    private final UserRepository userRepository;
    private final CancellationPolicyRepository cancellationPolicyRepository;
    private final PaymentRepository paymentRepository;

    private static final ZoneId PHILIPPINES_ZONE = BookingExpirationPolicy.ZONE;

    // Same rule the My Bookings page shows: a player can ask to cancel
    // until this many hours before the start time.
    private static final int CANCEL_CUTOFF_HOURS = 24;

    // A payment in one of these statuses means money has actually changed
    // (or is being checked), so a refund estimate makes sense. If
    // nothing was submitted yet, or the only payment was rejected, there is
    // nothing to refund.
    private static final List<String> PAID_OR_PENDING_VERIFICATION = List.of("SUBMITTED", "PAID");

    public BookingCancellationService(
            BookingCancellationRepository bookingCancellationRepository,
            BookingRepository bookingRepository,
            UserRepository userRepository,
            CancellationPolicyRepository cancellationPolicyRepository,
            PaymentRepository paymentRepository) {

        this.bookingCancellationRepository = bookingCancellationRepository;
        this.bookingRepository = bookingRepository;
        this.userRepository = userRepository;
        this.cancellationPolicyRepository = cancellationPolicyRepository;
        this.paymentRepository = paymentRepository;
    }

    // Read-only preview; approval still recalculates under the booking lock.
    public record RefundPreview(boolean paymentVerificationPending, BigDecimal amount) {}

    public RefundPreview getRefundPreview(BookingCancellation cancellation) {
        if (!"PENDING".equals(cancellation.getCancellationStatus())) {
            return new RefundPreview(false, cancellation.getRefundAmount());
        }
        var booking = cancellation.getBooking();
        var payments =
                paymentRepository.findByBookingBookingIdOrderByPaymentIdDesc(
                        booking.getBookingId());
        boolean pending = payments.stream().anyMatch(p -> "SUBMITTED".equals(p.getPaymentStatus()));
        BigDecimal amount =
                payments.stream()
                        .filter(p -> PAID_OR_PENDING_VERIFICATION.contains(p.getPaymentStatus()))
                        .map(Payment::getAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new RefundPreview(
                pending,
                amount.multiply(booking.getRefundPercentage())
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
    }

    public List<BookingCancellation> getAllCancellations() {
        return bookingCancellationRepository.findAll();
    }

    public BookingCancellation getCancellationById(Long id) {
        return bookingCancellationRepository
                .findById(id)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Cancellation request not found."));
    }

    public List<BookingCancellation> getPendingCancellations() {
        return bookingCancellationRepository.findByCancellationStatusOrderByRequestedAtAsc(
                "PENDING");
    }

    public List<BookingCancellation> getCancellationsByUser(Long userId) {
        return bookingCancellationRepository.findByBooking_User_IdOrderByRequestedAtDesc(userId);
    }

    public BookingCancellation saveCancellation(BookingCancellation cancellation) {
        return bookingCancellationRepository.save(cancellation);
    }

    public void deleteCancellation(Long id) {
        bookingCancellationRepository.deleteById(id);
    }

    @Transactional
    public BookingCancellation requestCancellation(Long userId, Long bookingId, String reason) {

        User user =
                userRepository
                        .findById(userId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "User account not found."));

        Booking booking =
                bookingRepository
                        .findByIdForUpdate(bookingId)
                        .filter(b -> b.getUser() != null && userId.equals(b.getUser().getId()))
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Booking not found."));

        return requestForBooking(booking, user, reason);
    }

    @Transactional
    public BookingCancellation requestGuestCancellation(
            Long bookingId, String token, String reason) {
        Booking booking =
                bookingRepository
                        .findByIdForUpdate(bookingId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Booking not found."));
        PlayerPaymentService.requireGuestAccess(booking, token);
        return requestForBooking(booking, null, reason);
    }

    @Transactional(readOnly = true)
    public BookingCancellation getGuestCancellation(Long bookingId, String token) {
        Booking booking =
                bookingRepository
                        .findById(bookingId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Booking not found."));
        PlayerPaymentService.requireGuestAccess(booking, token);
        return bookingCancellationRepository.findByBooking_BookingId(bookingId).orElse(null);
    }

    private BookingCancellation requestForBooking(Booking booking, User user, String reason) {
        Long bookingId = booking.getBookingId();
        if (!List.of("PENDING", "CONFIRMED").contains(booking.getBookingStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "This booking cannot be cancelled.");
        }

        if (bookingCancellationRepository.existsByBooking_BookingId(bookingId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "A cancellation request already exists for this booking.");
        }

        if (reason == null || reason.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Please provide a cancellation reason.");
        }

        LocalDateTime now = LocalDateTime.now(PHILIPPINES_ZONE);

        // Older bookings only have a single time slot. Newer (1-3 hour)
        // bookings store their own start time, which is the one to use.
        LocalTime startTime =
                booking.getStartTime() != null
                        ? booking.getStartTime()
                        : booking.getTimeSlot().getStartTime();

        LocalDateTime bookingStart = LocalDateTime.of(booking.getBookingDate(), startTime);

        if (!bookingStart.isAfter(now)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A booking that has already started cannot be cancelled.");
        }

        // An unpaid hold that already ran out has nothing left to cancel.
        if (BookingExpirationPolicy.isExpired(booking, now)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "The hold on this booking has already expired.");
        }

        // Enforce the cutoff on the server too (the button is only hidden in the UI).
        if (!now.isBefore(bookingStart.minusHours(CANCEL_CUTOFF_HOURS))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Cancellations must be requested at least "
                            + CANCEL_CUTOFF_HOURS
                            + " hours before the start time.");
        }

        long hoursBeforeBooking = Duration.between(now, bookingStart).toHours();

        CancellationPolicy policy =
                cancellationPolicyRepository
                        .findFirstByActiveTrueAndHoursBeforeBookingLessThanEqualOrderByHoursBeforeBookingDesc(
                                Math.toIntExact(hoursBeforeBooking))
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.INTERNAL_SERVER_ERROR,
                                                "No applicable cancellation policy was found."));

        // A refund only makes sense if money was actually sent (or is being
        // checked) via GCash. If the player never paid, or their only
        // payment was rejected, there is nothing to refund.
        boolean hasPaidOrPendingPayment =
                paymentRepository.findByBookingBookingIdOrderByPaymentIdDesc(bookingId).stream()
                        .anyMatch(
                                payment ->
                                        PAID_OR_PENDING_VERIFICATION.contains(
                                                payment.getPaymentStatus()));

        BigDecimal refundAmount =
                hasPaidOrPendingPayment
                        ? booking.getTotalAmount()
                                .multiply(policy.getRefundPercentage())
                                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP)
                        : BigDecimal.ZERO;

        booking.setCancellationPolicy(policy);
        booking.setRefundPercentage(policy.getRefundPercentage());
        booking.setCancellationDeadline(bookingStart.minusHours(CANCEL_CUTOFF_HOURS));

        bookingRepository.save(booking);

        BookingCancellation cancellation = new BookingCancellation();

        cancellation.setBooking(booking);
        cancellation.setRequestedBy(user);
        cancellation.setReason(reason.trim());
        cancellation.setCancellationStatus("PENDING");
        cancellation.setRefundAmount(refundAmount);

        return bookingCancellationRepository.save(cancellation);
    }

    @Transactional
    public BookingCancellation approveCancellation(Long cancellationId, Long adminId) {

        BookingCancellation cancellation = lockBookingAndGetCancellation(cancellationId);

        if (!"PENDING".equals(cancellation.getCancellationStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This cancellation request has already been processed.");
        }

        User admin =
                userRepository
                        .findById(adminId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "Admin account not found."));

        return approveLocked(cancellation, admin);
    }

    @Transactional
    // DEMO 2: Facility cancellation. Ang transaction mag-keep sa related database changes together.
    public BookingCancellation cancelByFacility(Long bookingId, Long adminId, String reason) {
        // Required ang reason para naa tay record nganong gi-cancel.
        if (reason == null || reason.isBlank() || reason.length() > 2000)
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Provide a cancellation reason (max 2000 characters).");
        // Admin ra ang allowed ani nga action.
        User admin =
                userRepository
                        .findById(adminId)
                        .filter(u -> u.getRole() == Role.ADMIN)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.FORBIDDEN, "Admins only."));
        // I-lock ang booking para dili mag-conflict ang updates.
        Booking booking =
                bookingRepository
                        .findByIdForUpdate(bookingId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Booking not found."));
        LocalDateTime now = LocalDateTime.now(PHILIPPINES_ZONE);
        LocalTime start =
                booking.getStartTime() != null
                        ? booking.getStartTime()
                        : booking.getTimeSlot().getStartTime();
        // Dili pwede kung nagsugod na ang booking or expired na ang hold.
        if (!LocalDateTime.of(booking.getBookingDate(), start).isAfter(now)
                || BookingExpirationPolicy.isExpired(booking, now))
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Booking has started or expired.");
        // Pangitaon ang existing cancellation record; kung wala, mag-create ug bag-o.
        BookingCancellation cancellation =
                bookingCancellationRepository
                        .findByBooking_BookingId(bookingId)
                        .orElseGet(
                                () -> {
                                    BookingCancellation c = new BookingCancellation();
                                    c.setBooking(booking);
                                    c.setRequestedBy(admin);
                                    c.setReason(reason.trim());
                                    return c;
                                });
        if ("APPROVED".equals(cancellation.getCancellationStatus()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Already cancelled.");
        cancellation.setFacilityReason(reason.trim());
        booking.setCancellationPolicy(null);
        // Facility ang nag-cancel, so 100% sa verified payment ang refund rate.
        booking.setRefundPercentage(BigDecimal.valueOf(100));
        return approveLocked(cancellation, admin);
    }

    // Diri i-process ang refund ug i-update ang related records.
    private BookingCancellation approveLocked(BookingCancellation cancellation, User admin) {
        Booking booking = cancellation.getBooking();

        if (!List.of("PENDING", "CONFIRMED").contains(booking.getBookingStatus())) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This booking can no longer be cancelled.");
        }

        var payments =
                paymentRepository.findByBookingBookingIdOrderByPaymentIdDesc(
                        booking.getBookingId());
        // Kung SUBMITTED pa ang payment, verify or reject usa before cancellation.
        if (payments.stream().anyMatch(p -> "SUBMITTED".equals(p.getPaymentStatus()))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Verify or reject the submitted payment before approving cancellation.");
        }
        // I-total ang PAID payments ra. Kung wala nabayran, zero ang refund.
        BigDecimal verifiedAmount =
                payments.stream()
                        .filter(p -> "PAID".equals(p.getPaymentStatus()))
                        .map(Payment::getAmount)
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
        // I-calculate ang refund gamit ang verified amount ug refund percentage.
        BigDecimal refund =
                verifiedAmount
                        .multiply(booking.getRefundPercentage())
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        cancellation.setRefundAmount(refund);
        // Kung naay refund, mark as REFUND_NEEDED. Dili automatic mag-send ug money.
        if (refund.signum() > 0) {
            payments.stream()
                    .filter(p -> "PAID".equals(p.getPaymentStatus()))
                    .forEach(
                            p -> {
                                p.setPaymentStatus("REFUND_NEEDED");
                                paymentRepository.save(p);
                            });
        }
        // I-update ang booking to CANCELLED, dili i-delete para naa pay history.
        booking.setBookingStatus("CANCELLED");

        bookingRepository.save(booking);

        // I-save ang approved cancellation, kinsa nag-process ug kanus-a.
        cancellation.setCancellationStatus("APPROVED");
        cancellation.setProcessedBy(admin);
        cancellation.setProcessedAt(LocalDateTime.now(PHILIPPINES_ZONE));

        return bookingCancellationRepository.save(cancellation);
    }

    @Transactional
    public BookingCancellation rejectCancellation(Long cancellationId, Long adminId) {

        BookingCancellation cancellation = lockBookingAndGetCancellation(cancellationId);

        if (!"PENDING".equals(cancellation.getCancellationStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This cancellation request has already been processed.");
        }

        User admin =
                userRepository
                        .findById(adminId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.UNAUTHORIZED,
                                                "Admin account not found."));

        Booking booking = cancellation.getBooking();

        booking.setCancellationPolicy(null);
        booking.setRefundPercentage(null);
        booking.setCancellationDeadline(null);

        bookingRepository.save(booking);

        cancellation.setCancellationStatus("REJECTED");
        cancellation.setProcessedBy(admin);
        cancellation.setProcessedAt(LocalDateTime.now(PHILIPPINES_ZONE));

        return bookingCancellationRepository.save(cancellation);
    }

    private BookingCancellation lockBookingAndGetCancellation(Long cancellationId) {
        Long bookingId =
                bookingCancellationRepository
                        .findBookingId(cancellationId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Cancellation request not found."));
        bookingRepository
                .findByIdForUpdate(bookingId)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Booking not found."));
        return getCancellationById(cancellationId);
    }
}
