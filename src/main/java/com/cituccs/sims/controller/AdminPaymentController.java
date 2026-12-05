package com.cituccs.sims.controller;

import com.cituccs.sims.config.AuthInterceptor;
import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.service.AdminPaymentService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

@RestController
@RequestMapping("/api/admin/payments")
public class AdminPaymentController {

    private final AdminPaymentService adminPaymentService;

    public AdminPaymentController(AdminPaymentService adminPaymentService) {
        this.adminPaymentService = adminPaymentService;
    }

    @GetMapping("/pending")
    public List<PaymentResponse> getPendingPayments() {
        return adminPaymentService.getPendingPayments()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/refunds")
    public List<PaymentResponse> getRefunds() {
        return adminPaymentService.getPendingRefunds()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/refunds/history")
    public RefundHistoryResponse getRefundHistory(@RequestParam(defaultValue = "0") int page) {
        var result = adminPaymentService.getRefundHistory(page);
        return new RefundHistoryResponse(result.getContent().stream().map(this::toResponse).toList(),
                result.getNumber(), result.getTotalPages(), result.getTotalElements());
    }

    public record RefundHistoryResponse(List<PaymentResponse> content, int page, int totalPages, long totalElements) {}

    @PutMapping("/{paymentId}/refund")
    public PaymentResponse completeRefund(
            @PathVariable Long paymentId,
            HttpServletRequest request) {

        Long adminId = getAuthenticatedUserId(request);
        Payment payment = adminPaymentService.completeRefund(paymentId, adminId);
        return toResponse(payment);
    }

    @PutMapping("/{paymentId}/confirm")
    public PaymentResponse confirmPayment(
            @PathVariable Long paymentId,
            HttpServletRequest request) {

        Long adminId = getAuthenticatedUserId(request);
        Payment payment = adminPaymentService.confirmPayment(paymentId, adminId);
        return toResponse(payment);
    }

    @PutMapping("/{paymentId}/reject")
    public PaymentResponse rejectPayment(
            @PathVariable Long paymentId,
            HttpServletRequest request) {

        Long adminId = getAuthenticatedUserId(request);
        Payment payment = adminPaymentService.rejectPayment(paymentId, adminId);
        return toResponse(payment);
    }

    private Long getAuthenticatedUserId(HttpServletRequest request) {
        Object userId = request.getAttribute(AuthInterceptor.USER_ID_ATTRIBUTE);

        if (!(userId instanceof Long)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Please sign in.");
        }

        return (Long) userId;
    }

    private PaymentResponse toResponse(Payment payment) {
        var booking = payment.getBooking();

        LocalTime startTime = booking.getStartTime() != null
                ? booking.getStartTime() : booking.getTimeSlot().getStartTime();
        LocalTime endTime = booking.getEndTime() != null
                ? booking.getEndTime() : booking.getTimeSlot().getEndTime();

        return new PaymentResponse(
                payment.getPaymentId(),
                booking.getBookingId(),
                booking.getBookingReference(),
                booking.getUser() != null ? booking.getUser().getName() : booking.getGuestName(),
                booking.getUser() == null,
                booking.getUser() == null ? booking.getGuestEmail() : null,
                booking.getUser() == null ? booking.getGuestPhone() : null,
                booking.getCourt().getCourtName(),
                booking.getBookingDate(),
                startTime,
                endTime,
                booking.getTotalAmount(),
                payment.getTransactionReference(),
                payment.getPaymentStatus(),
                adminPaymentService.getRefundAmountForBooking(booking.getBookingId()),
                payment.getRefundedAt(),
                payment.getRefundedBy() == null ? null : payment.getRefundedBy().getName(),
                payment.getCreatedAt()
        );
    }

    public record PaymentResponse(
            Long paymentId,
            Long bookingId,
            String bookingReference,
            String playerName,
            boolean isGuest,
            String guestEmail,
            String guestPhone,
            String courtName,
            LocalDate bookingDate,
            LocalTime startTime,
            LocalTime endTime,
            BigDecimal totalAmount,
            String transactionReference,
            String paymentStatus,
            BigDecimal refundAmount,
            LocalDateTime refundedAt,
            String refundedBy,
            LocalDateTime submittedAt
    ) {
    }
}
