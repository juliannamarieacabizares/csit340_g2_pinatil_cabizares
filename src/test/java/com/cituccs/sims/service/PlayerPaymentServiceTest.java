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

class PlayerPaymentServiceTest {
    final BookingRepository bookings = mock(BookingRepository.class);
    final PaymentRepository payments = mock(PaymentRepository.class);
    final PaymentService history = mock(PaymentService.class);
    final BookingEquipmentService gear = mock(BookingEquipmentService.class);
    final PlayerPaymentService service =
            new PlayerPaymentService(bookings, gear, payments, history, "Test", "000");
    final Booking booking = new Booking();
    final jakarta.persistence.EntityManager em = mock(jakarta.persistence.EntityManager.class);
    final jakarta.persistence.Query query = mock(jakarta.persistence.Query.class);

    @BeforeEach
    void setup() {
        User owner = mock(User.class);
        when(owner.getId()).thenReturn(2L);
        booking.setUser(owner);
        ReflectionTestUtils.setField(booking, "bookingId", 1L);
        booking.setBookingStatus("PENDING");
        booking.setExpiresAt(LocalDateTime.now(BookingExpirationPolicy.ZONE).plusMinutes(20));
        booking.setTotalAmount(new BigDecimal("650.00"));
        booking.setBookingDate(LocalDate.now(BookingExpirationPolicy.ZONE).plusDays(2));
        booking.setStartTime(LocalTime.of(10, 0));
        booking.setEndTime(LocalTime.of(11, 0));
        booking.setCourt(new Court());
        when(bookings.findByIdForUpdate(1L)).thenReturn(Optional.of(booking));
        when(gear.getRentalsForBooking(1L)).thenReturn(List.of());
        ReflectionTestUtils.setField(service, "entityManager", em);
        when(em.createNativeQuery(anyString())).thenReturn(query);
        when(query.setParameter(eq("reference"), anyString())).thenReturn(query);
    }

    void blocked(int code, String ref) {
        assertEquals(
                code,
                assertThrows(
                                ResponseStatusException.class,
                                () -> service.submitReference(2L, 1L, ref))
                        .getStatusCode()
                        .value());
        verify(payments, never()).save(any());
        verify(bookings, never()).save(any());
    }

    @Test
    void expiredHoldRejectsPayment() {
        booking.setExpiresAt(LocalDateTime.now(BookingExpirationPolicy.ZONE).minusMinutes(1));
        blocked(409, "1234567890");
        verifyNoInteractions(em);
    }

    @Test
    void confirmedBookingRejectsPayment() {
        booking.setBookingStatus("CONFIRMED");
        blocked(409, "1234567890");
    }

    @Test
    void invalidReferenceRejected() {
        blocked(400, "123abc");
        verifyNoInteractions(em);
    }

    @Test
    void existingSubmissionBlocked() {
        Payment p = new Payment();
        p.setPaymentStatus("SUBMITTED");
        when(history.getLatestPayment(1L)).thenReturn(p);
        blocked(409, "1234567890");
    }

    @Test
    void duplicateReferenceBlocked() {
        when(payments.existsByTransactionReferenceAndPaymentStatusNot("1234567890", "REJECTED"))
                .thenReturn(true);
        blocked(409, "1234567890");
        verify(query).getSingleResult();
    }

    @Test
    void submissionUsesStoredTotalAndClearsHold() {
        service.submitReference(2L, 1L, "12345-67890");
        verify(payments)
                .save(
                        argThat(
                                p ->
                                        "SUBMITTED".equals(p.getPaymentStatus())
                                                && "GCASH".equals(p.getPaymentMethod())
                                                && "1234567890".equals(p.getTransactionReference())
                                                && new BigDecimal("650.00").equals(p.getAmount())));
        assertNull(booking.getExpiresAt());
        verify(bookings).save(booking);
    }

    @Test
    void rejectedPaymentAllowsRetry() {
        Payment p = new Payment();
        p.setPaymentStatus("REJECTED");
        when(history.getLatestPayment(1L)).thenReturn(p);
        service.submitReference(2L, 1L, "1234567890");
        verify(payments).save(argThat(saved -> "SUBMITTED".equals(saved.getPaymentStatus())));
        assertNull(booking.getExpiresAt());
    }
}
