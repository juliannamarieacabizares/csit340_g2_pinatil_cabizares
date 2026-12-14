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

class AdminPaymentServiceTest {
    final PaymentRepository payments = mock(PaymentRepository.class);
    final BookingRepository bookings = mock(BookingRepository.class);
    final UserRepository users = mock(UserRepository.class);
    final AdminPaymentService service =
            new AdminPaymentService(
                    payments, bookings, users, mock(BookingCancellationRepository.class));
    final Booking booking = new Booking();
    final Payment payment = new Payment();
    final User admin = new User();

    @BeforeEach
    void setup() {
        booking.setBookingStatus("PENDING");
        payment.setBooking(booking);
        payment.setPaymentStatus("SUBMITTED");
        when(payments.findBookingId(1L)).thenReturn(Optional.of(2L));
        when(bookings.findByIdForUpdate(2L)).thenReturn(Optional.of(booking));
        when(payments.findById(1L)).thenReturn(Optional.of(payment));
        when(users.findById(3L)).thenReturn(Optional.of(admin));
        when(payments.save(payment)).thenReturn(payment);
    }

    @Test
    void confirmRecordsActorAndConfirmsBooking() {
        service.confirmPayment(1L, 3L);
        assertEquals("PAID", payment.getPaymentStatus());
        assertEquals("CONFIRMED", booking.getBookingStatus());
        assertSame(admin, payment.getVerifiedBy());
        assertNotNull(payment.getPaidAt());
        verify(bookings).save(booking);
    }

    @Test
    void rejectRestoresThirtyMinuteHold() {
        service.rejectPayment(1L, 3L);
        assertEquals("REJECTED", payment.getPaymentStatus());
        assertEquals("PENDING", booking.getBookingStatus());
        assertEquals(payment.getVerifiedAt().plusMinutes(30), booking.getExpiresAt());
        assertNull(payment.getPaidAt());
    }

    @Test
    void alreadyPaidCannotBeVerifiedAgain() {
        payment.setPaymentStatus("PAID");
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.confirmPayment(1L, 3L))
                        .getStatusCode()
                        .value());
        verify(payments, never()).save(any());
    }

    @Test
    void cancelledBookingCannotBeConfirmed() {
        booking.setBookingStatus("CANCELLED");
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.confirmPayment(1L, 3L))
                        .getStatusCode()
                        .value());
        verify(payments, never()).save(any());
    }

    @Test
    void refundRecordsSeparateActor() {
        booking.setBookingStatus("CANCELLED");
        payment.setPaymentStatus("REFUND_NEEDED");
        User verifier = new User();
        payment.setVerifiedBy(verifier);
        service.completeRefund(1L, 3L);
        assertEquals("REFUNDED", payment.getPaymentStatus());
        assertSame(admin, payment.getRefundedBy());
        assertSame(verifier, payment.getVerifiedBy());
        assertNotNull(payment.getRefundedAt());
    }

    @Test
    void duplicateRefundBlocked() {
        booking.setBookingStatus("CANCELLED");
        payment.setPaymentStatus("REFUNDED");
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.completeRefund(1L, 3L))
                        .getStatusCode()
                        .value());
        verify(payments, never()).save(any());
    }

    @Test
    void activeBookingCannotBeRefunded() {
        payment.setPaymentStatus("REFUND_NEEDED");
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.completeRefund(1L, 3L))
                        .getStatusCode()
                        .value());
        verify(payments, never()).save(any());
    }
}
