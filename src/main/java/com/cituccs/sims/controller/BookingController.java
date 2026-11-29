package com.cituccs.sims.controller;

import com.cituccs.sims.config.AuthInterceptor;
import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.entity.BookingCancellation;
import com.cituccs.sims.entity.BookingEquipment;
import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.repository.BookingEquipmentRepository;
import com.cituccs.sims.repository.PaymentRepository;
import com.cituccs.sims.service.BookingService;
import com.cituccs.sims.service.BookingCancellationService;
import com.cituccs.sims.service.PlayerBookingService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

// NOTE: booking CREATION lives in PlayerBookingController (supports 1-3
// hours, multiple courts and gear). This controller only lists a player's
// own bookings/cancellations and files a cancellation request. The old
// single-slot "/court", "/time-slots", "/availability" and bare POST
// endpoints were removed, since BookingPage.jsx (which called them) no
// longer exists in the app.
@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;
    private final BookingCancellationService cancellationService;
    private final BookingEquipmentRepository bookingEquipmentRepository;
    private final PaymentRepository paymentRepository;

    public BookingController(
            BookingService bookingService,
            BookingCancellationService cancellationService,
            BookingEquipmentRepository bookingEquipmentRepository,
            PaymentRepository paymentRepository) {

        this.bookingService = bookingService;
        this.cancellationService = cancellationService;
        this.bookingEquipmentRepository = bookingEquipmentRepository;
        this.paymentRepository = paymentRepository;
    }

    @GetMapping("/my-bookings")
    public List<BookingResponse> getMyBookings(
            HttpServletRequest httpRequest) {

        Long userId = getAuthenticatedUserId(httpRequest);

        return bookingService.getBookingsByUser(userId)
                .stream()
                .map(this::toBookingResponse)
                .toList();
    }

    @GetMapping("/my-cancellations")
    public List<CancellationResponse> getMyCancellations(
            HttpServletRequest httpRequest) {

        Long userId = getAuthenticatedUserId(httpRequest);

        return cancellationService.getCancellationsByUser(userId)
                .stream()
                .map(this::toCancellationResponse)
                .toList();
    }

    @PostMapping("/{bookingId}/cancellation")
    public ResponseEntity<CancellationResponse> requestCancellation(
            @PathVariable Long bookingId,
            @RequestBody CancellationRequest request,
            HttpServletRequest httpRequest) {

        Long userId = getAuthenticatedUserId(httpRequest);

        BookingCancellation cancellation =
                cancellationService.requestCancellation(
                        userId,
                        bookingId,
                        request.reason()
                );

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toCancellationResponse(cancellation));
    }

    private Long getAuthenticatedUserId(HttpServletRequest httpRequest) {

        Object userIdAttribute = httpRequest.getAttribute(
                AuthInterceptor.USER_ID_ATTRIBUTE
        );

        if (!(userIdAttribute instanceof Long userId)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in."
            );
        }

        return userId;
    }

    private BookingResponse toBookingResponse(Booking booking) {

        // Older rows have no start/end/hours of their own; fall back to
        // their single time slot so every booking (old or new) renders
        // correctly.
        LocalTime startTime = booking.getStartTime() != null
                ? booking.getStartTime() : booking.getTimeSlot().getStartTime();
        LocalTime endTime = booking.getEndTime() != null
                ? booking.getEndTime() : booking.getTimeSlot().getEndTime();
        int hours = booking.getHours() != null ? booking.getHours() : 1;

        List<GearLine> gear = bookingEquipmentRepository
                .findByBookingBookingId(booking.getBookingId())
                .stream()
                .map(this::toGearLine)
                .toList();

        List<Payment> payments = paymentRepository
                .findByBookingBookingIdOrderByPaymentIdDesc(booking.getBookingId());
        String paymentStatus = payments.isEmpty() ? null : payments.get(0).getPaymentStatus();

        // expiresAt is saved in Philippine time, so compare it with Philippine time.
        boolean expired = "PENDING".equals(booking.getBookingStatus())
                && booking.getExpiresAt() != null
                && !booking.getExpiresAt().isAfter(LocalDateTime.now(PlayerBookingService.ZONE));

        return new BookingResponse(
                booking.getBookingId(),
                booking.getBookingReference(),
                booking.getBookingDate(),
                booking.getBookingStatus(),
                expired,
                booking.getCourt().getCourtName(),
                startTime,
                endTime,
                hours,
                gear,
                booking.getCourtAmount(),
                booking.getEquipmentAmount(),
                booking.getTotalAmount(),
                paymentStatus,
                booking.getCreatedAt()
        );
    }

    private GearLine toGearLine(BookingEquipment bookingEquipment) {
        return new GearLine(
                bookingEquipment.getEquipment().getEquipmentName(),
                bookingEquipment.getQuantity()
        );
    }

    private CancellationResponse toCancellationResponse(
            BookingCancellation cancellation) {

        return new CancellationResponse(
                cancellation.getCancellationId(),
                cancellation.getBooking().getBookingId(),
                cancellation.getBooking().getBookingReference(),
                cancellation.getCancellationStatus(),
                cancellation.getReason(),
                cancellation.getRefundAmount(),
                cancellation.getRequestedAt()
        );
    }

    public record CancellationRequest(
            String reason
    ) {
    }

    public record GearLine(
            String name,
            Integer quantity
    ) {
    }

    public record BookingResponse(
            Long bookingId,
            String bookingReference,
            LocalDate bookingDate,
            String bookingStatus,
            boolean expired,
            String courtName,
            LocalTime startTime,
            LocalTime endTime,
            int hours,
            List<GearLine> gear,
            BigDecimal courtAmount,
            BigDecimal equipmentAmount,
            BigDecimal totalAmount,
            String paymentStatus,
            LocalDateTime createdAt
    ) {
    }

    public record CancellationResponse(
            Long cancellationId,
            Long bookingId,
            String bookingReference,
            String cancellationStatus,
            String reason,
            BigDecimal refundAmount,
            LocalDateTime requestedAt
    ) {
    }
}