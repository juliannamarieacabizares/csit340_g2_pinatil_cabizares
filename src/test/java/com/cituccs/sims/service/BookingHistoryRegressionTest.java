package com.cituccs.sims.service;

import com.cituccs.sims.entity.BookingEquipment;
import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.repository.BookingEquipmentRepository;
import com.cituccs.sims.repository.EquipmentRepository;
import com.cituccs.sims.repository.PaymentRepository;
import org.junit.jupiter.api.Test;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BookingHistoryRegressionTest {
    final BookingEquipmentRepository rentals = mock(BookingEquipmentRepository.class);
    final EquipmentRepository equipment = mock(EquipmentRepository.class);
    final PaymentRepository payments = mock(PaymentRepository.class);
    final BookingEquipmentService rentalService = new BookingEquipmentService(rentals, equipment);
    final PaymentService paymentService = new PaymentService(payments);

    @Test
    void courtOnlyHistoryHasNoRentals() {
        when(rentals.findByBookingBookingId(7L)).thenReturn(List.of());
        assertTrue(rentalService.getRentalsForBooking(7L).isEmpty());
        verifyNoInteractions(equipment, payments);
    }

    @Test
    void rentalHistoryPreservesStoredRows() {
        BookingEquipment row = mock(BookingEquipment.class);
        when(rentals.findByBookingBookingId(7L)).thenReturn(List.of(row));
        assertEquals(List.of(row), rentalService.getRentalsForBooking(7L));
        verifyNoInteractions(equipment, payments);
    }

    @Test
    void unpaidBookingHasNoPayment() {
        when(payments.findByBookingBookingIdOrderByPaymentIdDesc(7L)).thenReturn(List.of());
        assertNull(paymentService.getLatestPayment(7L));
        verifyNoInteractions(rentals, equipment);
    }

    @Test
    void latestPaymentWinsOverOlderAttempt() {
        Payment latest = mock(Payment.class);
        Payment older = mock(Payment.class);
        when(payments.findByBookingBookingIdOrderByPaymentIdDesc(7L))
                .thenReturn(List.of(latest, older));
        assertSame(latest, paymentService.getLatestPayment(7L));
        verifyNoInteractions(rentals, equipment);
    }
}
