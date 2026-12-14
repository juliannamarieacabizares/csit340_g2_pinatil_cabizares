package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.policy.BookingExpirationPolicy;
import org.junit.jupiter.api.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.test.util.ReflectionTestUtils;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class BookingCancellationServiceTest {
    final BookingCancellationRepository cancellations = mock(BookingCancellationRepository.class);
    final BookingRepository bookings = mock(BookingRepository.class);
    final UserRepository users = mock(UserRepository.class);
    final PaymentRepository payments = mock(PaymentRepository.class);
    final CancellationPolicyRepository policies = mock(CancellationPolicyRepository.class);
    final BookingCancellationService service =
            new BookingCancellationService(cancellations, bookings, users, policies, payments);
    final Booking booking = new Booking();
    final BookingCancellation cancellation = new BookingCancellation();
    final User admin = new User();

    @BeforeEach
    void setup() {
        ReflectionTestUtils.setField(booking, "bookingId", 2L);
        booking.setBookingStatus("CONFIRMED");
        booking.setRefundPercentage(new BigDecimal("50"));
        booking.setTotalAmount(new BigDecimal("500.00"));
        booking.setBookingDate(LocalDate.now(BookingExpirationPolicy.ZONE).plusDays(3));
        booking.setStartTime(LocalTime.NOON);
        cancellation.setBooking(booking);
        when(cancellations.findBookingId(1L)).thenReturn(Optional.of(2L));
        when(bookings.findByIdForUpdate(2L)).thenReturn(Optional.of(booking));
        when(cancellations.findById(1L)).thenReturn(Optional.of(cancellation));
        when(users.findById(3L)).thenReturn(Optional.of(admin));
        when(cancellations.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    Payment payment(String status, String amount) {
        Payment p = new Payment();
        p.setPaymentStatus(status);
        p.setAmount(new BigDecimal(amount));
        return p;
    }

    void history(Payment... p) {
        when(payments.findByBookingBookingIdOrderByPaymentIdDesc(2L)).thenReturn(List.of(p));
    }

    @Test
    void approvalRefundsOnlyVerifiedAmount() {
        Payment paid = payment("PAID", "401.01"), rejected = payment("REJECTED", "500");
        history(paid, rejected);
        service.approveCancellation(1L, 3L);
        assertEquals(new BigDecimal("200.51"), cancellation.getRefundAmount());
        assertEquals("REFUND_NEEDED", paid.getPaymentStatus());
        assertEquals("REJECTED", rejected.getPaymentStatus());
        assertEquals("CANCELLED", booking.getBookingStatus());
        assertEquals("APPROVED", cancellation.getCancellationStatus());
        assertSame(admin, cancellation.getProcessedBy());
    }

    @Test
    void unverifiedPaymentBlocksApproval() {
        history(payment("SUBMITTED", "500"));
        assertEquals(
                409,
                assertThrows(
                                ResponseStatusException.class,
                                () -> service.approveCancellation(1L, 3L))
                        .getStatusCode()
                        .value());
        assertEquals("CONFIRMED", booking.getBookingStatus());
        verify(bookings, never()).save(any());
        verify(cancellations, never()).save(any());
    }

    @Test
    void rejectedOnlyHasNoRefund() {
        history(payment("REJECTED", "500"));
        service.approveCancellation(1L, 3L);
        assertEquals(0, cancellation.getRefundAmount().signum());
        verify(payments, never()).save(any());
    }

    @Test
    void zeroPercentKeepsPaidStatus() {
        booking.setRefundPercentage(BigDecimal.ZERO);
        Payment paid = payment("PAID", "500");
        history(paid);
        service.approveCancellation(1L, 3L);
        assertEquals(0, cancellation.getRefundAmount().signum());
        assertEquals("PAID", paid.getPaymentStatus());
    }

    @Test
    void previewFlagsUnverifiedPayment() {
        history(payment("SUBMITTED", "500"));
        var preview = service.getRefundPreview(cancellation);
        assertTrue(preview.paymentVerificationPending());
        assertEquals(new BigDecimal("250.00"), preview.amount());
    }

    @Test
    void processedCancellationCannotBeApprovedAgain() {
        cancellation.setCancellationStatus("APPROVED");
        assertEquals(
                409,
                assertThrows(
                                ResponseStatusException.class,
                                () -> service.approveCancellation(1L, 3L))
                        .getStatusCode()
                        .value());
        verifyNoInteractions(payments);
    }

    @Test
    void rejectionPreservesBooking() {
        service.rejectCancellation(1L, 3L);
        assertEquals("CONFIRMED", booking.getBookingStatus());
        assertEquals("REJECTED", cancellation.getCancellationStatus());
        assertNull(booking.getRefundPercentage());
        verifyNoInteractions(payments);
    }

    void owner() {
        User user = mock(User.class);
        when(user.getId()).thenReturn(4L);
        booking.setUser(user);
        when(users.findById(4L)).thenReturn(Optional.of(user));
    }

    @Test
    void duplicateRequestBlocked() {
        owner();
        when(cancellations.existsByBooking_BookingId(2L)).thenReturn(true);
        assertEquals(
                409,
                assertThrows(
                                ResponseStatusException.class,
                                () -> service.requestCancellation(4L, 2L, "test"))
                        .getStatusCode()
                        .value());
        verify(cancellations, never()).save(any());
    }

    @Test
    void withinCutoffBlocked() {
        owner();
        LocalDateTime start = LocalDateTime.now(BookingExpirationPolicy.ZONE).plusHours(12);
        booking.setBookingDate(start.toLocalDate());
        booking.setStartTime(start.toLocalTime());
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () -> service.requestCancellation(4L, 2L, "test"))
                        .getStatusCode()
                        .value());
        verify(cancellations, never()).save(any());
    }

    @Test
    void eligibleRequestDoesNotCancelBooking() {
        owner();
        CancellationPolicy policy = new CancellationPolicy();
        policy.setRefundPercentage(new BigDecimal("50"));
        when(policies
                        .findFirstByActiveTrueAndHoursBeforeBookingLessThanEqualOrderByHoursBeforeBookingDesc(
                                anyInt()))
                .thenReturn(Optional.of(policy));
        history(payment("PAID", "500"));
        var result = service.requestCancellation(4L, 2L, "  test  ");
        assertEquals("PENDING", result.getCancellationStatus());
        assertEquals("CONFIRMED", booking.getBookingStatus());
        assertEquals("test", result.getReason());
        assertEquals(new BigDecimal("250.00"), result.getRefundAmount());
    }
}
