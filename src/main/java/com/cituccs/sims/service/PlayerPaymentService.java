package com.cituccs.sims.service;

import com.cituccs.sims.policy.BookingExpirationPolicy;

import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.entity.BookingEquipment;
import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.repository.BookingRepository;
import com.cituccs.sims.repository.PaymentRepository;
import com.cituccs.sims.web.PlayerBookingModels.BookingDetails;
import com.cituccs.sims.web.PlayerBookingModels.GcashInfo;
import com.cituccs.sims.web.PlayerBookingModels.GearLine;
import com.cituccs.sims.web.PlayerBookingModels.PaymentInfo;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

@Service
public class PlayerPaymentService {

    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");

    @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager entityManager;

    private final BookingRepository bookingRepository;
    private final BookingEquipmentService bookingEquipmentService;
    private final PaymentRepository paymentRepository;
    private final PaymentService paymentService;
    private final String gcashAccountName;
    private final String gcashNumber;

    public PlayerPaymentService(
            BookingRepository bookingRepository,
            BookingEquipmentService bookingEquipmentService,
            PaymentRepository paymentRepository,
            PaymentService paymentService,
            @Value("${app.gcash.account-name:Smash Point Pickleball Center}")
                    String gcashAccountName,
            @Value("${app.gcash.number:0917 123 4567}") String gcashNumber) {
        this.bookingRepository = bookingRepository;
        this.bookingEquipmentService = bookingEquipmentService;
        this.paymentRepository = paymentRepository;
        this.paymentService = paymentService;
        this.gcashAccountName = gcashAccountName;
        this.gcashNumber = gcashNumber;
    }

    // Registered-player booking details

    @Transactional(readOnly = true)
    public BookingDetails getDetails(Long userId, Long bookingId) {
        Booking booking =
                bookingRepository.findById(bookingId).orElseThrow(PlayerPaymentService::notFound);

        requireOwner(booking, userId);

        return toDetails(booking);
    }

    // Registered-player payment submission

    @Transactional
    public BookingDetails submitReference(Long userId, Long bookingId, String referenceText) {
        Booking booking =
                bookingRepository
                        .findByIdForUpdate(bookingId)
                        .orElseThrow(PlayerPaymentService::notFound);

        requireOwner(booking, userId);

        return processReference(booking, referenceText);
    }

    // Guest booking details

    @Transactional(readOnly = true)
    public BookingDetails getGuestDetails(Long bookingId, String guestAccessToken) {
        Booking booking =
                bookingRepository.findById(bookingId).orElseThrow(PlayerPaymentService::notFound);

        requireGuestAccess(booking, guestAccessToken);

        return toDetails(booking);
    }

    // Guest payment submission

    @Transactional
    public BookingDetails submitGuestReference(
            Long bookingId, String guestAccessToken, String referenceText) {
        Booking booking =
                bookingRepository
                        .findByIdForUpdate(bookingId)
                        .orElseThrow(PlayerPaymentService::notFound);

        requireGuestAccess(booking, guestAccessToken);

        return processReference(booking, referenceText);
    }

    // Shared payment processing for registered players and guests

    private BookingDetails processReference(Booking booking, String referenceText) {
        if (!"PENDING".equals(booking.getBookingStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This booking is "
                            + booking.getBookingStatus().toLowerCase()
                            + ", so it cannot take a payment.");
        }

        LocalDateTime now = LocalDateTime.now(BookingExpirationPolicy.ZONE);

        if (BookingExpirationPolicy.isExpired(booking, now)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The 30-minute hold ran out. Please book the court again.");
        }

        Payment latest = paymentService.getLatestPayment(booking.getBookingId());

        if (latest != null && !"REJECTED".equals(latest.getPaymentStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "A payment reference was already sent for this booking.");
        }

        String reference = cleanReference(referenceText);

        // Serialize identical references across bookings and application instances.
        entityManager
                .createNativeQuery(
                        "select 1 from pg_advisory_xact_lock(hashtextextended(cast(:reference as"
                                + " text), 340))")
                .setParameter("reference", reference)
                .getSingleResult();
        if (paymentRepository.existsByTransactionReferenceAndPaymentStatusNot(
                reference, "REJECTED")) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This GCash reference was already used. Please check the number.");
        }

        Payment payment = new Payment();
        payment.setBooking(booking);
        payment.setPaymentMethod("GCASH");
        payment.setPaymentStatus("SUBMITTED");
        payment.setAmount(booking.getTotalAmount());
        payment.setTransactionReference(reference);

        paymentRepository.save(payment);

        // Keep the court held while the admin reviews the submitted payment.
        booking.setExpiresAt(null);
        bookingRepository.save(booking);

        return toDetails(booking);
    }

    // Booking details response

    private BookingDetails toDetails(Booking booking) {
        LocalDateTime now = LocalDateTime.now(BookingExpirationPolicy.ZONE);

        boolean expired = BookingExpirationPolicy.isExpired(booking, now);
        long secondsLeft = BookingExpirationPolicy.secondsLeft(booking, now);

        LocalTime start =
                booking.getStartTime() != null
                        ? booking.getStartTime()
                        : booking.getTimeSlot().getStartTime();

        LocalTime end =
                booking.getEndTime() != null
                        ? booking.getEndTime()
                        : booking.getTimeSlot().getEndTime();

        int hours = booking.getHours() != null ? booking.getHours() : 1;

        List<GearLine> gear = new ArrayList<>();

        for (BookingEquipment row :
                bookingEquipmentService.getRentalsForBooking(booking.getBookingId())) {
            gear.add(
                    new GearLine(
                            row.getEquipment().getEquipmentName(),
                            row.getQuantity(),
                            row.getSubtotal()));
        }

        Payment latest = paymentService.getLatestPayment(booking.getBookingId());

        PaymentInfo payment =
                latest == null
                        ? null
                        : new PaymentInfo(
                                latest.getPaymentStatus(),
                                latest.getPaymentMethod(),
                                latest.getTransactionReference(),
                                latest.getCreatedAt() == null
                                        ? null
                                        : latest.getCreatedAt().toString());

        return new BookingDetails(
                booking.getBookingId(),
                booking.getBookingReference(),
                booking.getBookingStatus(),
                expired,
                secondsLeft,
                booking.getBookingDate().toString(),
                start.format(HHMM),
                end.format(HHMM),
                hours,
                booking.getCourt().getCourtName(),
                booking.getCourt().getDescription(),
                gear,
                booking.getCourtAmount(),
                booking.getEquipmentAmount(),
                booking.getTotalAmount(),
                payment,
                new GcashInfo(gcashAccountName, gcashNumber));
    }

    // Registered-player ownership verification

    private void requireOwner(Booking booking, Long userId) {
        if (booking.getUser() == null
                || userId == null
                || !booking.getUser().getId().equals(userId)) {
            throw notFound();
        }
    }

    // Guest-token verification

    public static void requireGuestAccess(Booking booking, String guestAccessToken) {
        if (booking.getUser() != null
                || booking.getGuestAccessTokenHash() == null
                || guestAccessToken == null
                || guestAccessToken.isBlank()) {
            throw notFound();
        }

        String suppliedHash = hashGuestAccessToken(guestAccessToken);

        boolean matches =
                MessageDigest.isEqual(
                        booking.getGuestAccessTokenHash().getBytes(StandardCharsets.UTF_8),
                        suppliedHash.getBytes(StandardCharsets.UTF_8));

        if (!matches) {
            throw notFound();
        }
    }

    private static String hashGuestAccessToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available.", exception);
        }
    }

    // GCash reference validation

    private String cleanReference(String text) {
        String digits = text == null ? "" : text.replaceAll("[\\s-]", "");

        if (!digits.matches("\\d{10,20}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please enter the GCash reference number (10 to 20 digits).");
        }

        return digits;
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found.");
    }
}
