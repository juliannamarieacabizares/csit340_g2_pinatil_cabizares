package com.cituccs.sims.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

class BookingAccessSecurityTest {
    final BookingRepository bookings = mock(BookingRepository.class);
    final PaymentRepository payments = mock(PaymentRepository.class);
    final PaymentService paymentReads = mock(PaymentService.class);
    final BookingEquipmentService gear = mock(BookingEquipmentService.class);
    final BookingCancellationRepository cancellations = mock(BookingCancellationRepository.class);
    final UserRepository users = mock(UserRepository.class);
    final PlayerPaymentService service =
            new PlayerPaymentService(bookings, gear, payments, paymentReads, "Test", "000");
    final BookingCancellationService cancellation =
            new BookingCancellationService(
                    cancellations,
                    bookings,
                    users,
                    mock(CancellationPolicyRepository.class),
                    payments);

    Booking guest() throws Exception {
        Booking b = new Booking();
        b.setGuestAccessTokenHash(
                HexFormat.of()
                        .formatHex(
                                MessageDigest.getInstance("SHA-256")
                                        .digest("test-code".getBytes(StandardCharsets.UTF_8))));
        return b;
    }

    Booking owned() {
        Booking b = new Booking();
        User u = mock(User.class);
        when(u.getId()).thenReturn(2L);
        b.setUser(u);
        return b;
    }

    void denied(org.junit.jupiter.api.function.Executable action) {
        assertEquals(
                404, assertThrows(ResponseStatusException.class, action).getStatusCode().value());
        verifyNoInteractions(payments, paymentReads, gear, cancellations);
    }

    @Test
    void wrongOwnerRead() {
        Booking b = owned();
        when(bookings.findById(9L)).thenReturn(Optional.of(b));
        denied(() -> service.getDetails(1L, 9L));
    }

    @Test
    void wrongOwnerPayment() {
        Booking b = owned();
        when(bookings.findByIdForUpdate(9L)).thenReturn(Optional.of(b));
        denied(() -> service.submitReference(1L, 9L, "1234567890"));
    }

    @Test
    void wrongOwnerCancellation() {
        Booking b = owned();
        User u = new User();
        when(users.findById(1L)).thenReturn(Optional.of(u));
        when(bookings.findByIdForUpdate(9L)).thenReturn(Optional.of(b));
        denied(() -> cancellation.requestCancellation(1L, 9L, "test"));
    }

    @Test
    void missingGuestCode() throws Exception {
        Booking b = guest();
        when(bookings.findById(9L)).thenReturn(Optional.of(b));
        denied(() -> service.getGuestDetails(9L, null));
    }

    @Test
    void wrongGuestCode() throws Exception {
        Booking b = guest();
        when(bookings.findById(9L)).thenReturn(Optional.of(b));
        denied(() -> service.getGuestDetails(9L, "wrong"));
    }

    @Test
    void blankGuestCode() throws Exception {
        Booking b = guest();
        when(bookings.findById(9L)).thenReturn(Optional.of(b));
        denied(() -> service.getGuestDetails(9L, " "));
    }

    @Test
    void wrongGuestPaymentCode() throws Exception {
        Booking b = guest();
        when(bookings.findByIdForUpdate(9L)).thenReturn(Optional.of(b));
        denied(() -> service.submitGuestReference(9L, "wrong", "1234567890"));
    }

    @Test
    void wrongGuestCancellationCode() throws Exception {
        Booking b = guest();
        when(bookings.findByIdForUpdate(9L)).thenReturn(Optional.of(b));
        denied(() -> cancellation.requestGuestCancellation(9L, "wrong", "test"));
    }

    @Test
    void wrongGuestCancellationReadCode() throws Exception {
        Booking b = guest();
        when(bookings.findById(9L)).thenReturn(Optional.of(b));
        denied(() -> cancellation.getGuestCancellation(9L, "wrong"));
    }

    @Test
    void correctGuestCodeAccepted() throws Exception {
        Booking b = guest();
        assertDoesNotThrow(() -> PlayerPaymentService.requireGuestAccess(b, "test-code"));
    }

    @Test
    void guestCodeCannotAccessRegisteredBooking() throws Exception {
        Booking b = guest();
        b.setUser(new User());
        denied(() -> PlayerPaymentService.requireGuestAccess(b, "test-code"));
    }
}
