package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.BookingRepository;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class AdminBookingServiceTest {
    private final LocalDateTime now = LocalDateTime.of(2026, 12, 5, 12, 0);

    private Booking booking() {
        Booking b = new Booking();
        Court c = new Court();
        c.setCourtName("Court 1");
        b.setCourt(c);
        b.setStartTime(LocalTime.NOON);
        b.setEndTime(LocalTime.of(13, 0));
        b.setGuestName("Guest");
        return b;
    }

    @Test
    void guestUnpaid() {
        var r = AdminBookingService.toRow(booking(), null, now);
        assertTrue(r.guest());
        assertEquals("Guest", r.customerName());
        assertEquals("UNPAID", r.paymentStatus());
    }

    @Test
    void registeredPaid() {
        Booking b = booking();
        b.setUser(new User("Player", "player@example.com", "secret"));
        Payment p = new Payment();
        p.setPaymentStatus("PAID");
        var r = AdminBookingService.toRow(b, p, now);
        assertFalse(r.guest());
        assertEquals("Player", r.customerName());
        assertEquals("PAID", r.paymentStatus());
    }

    @Test
    void expirationBoundary() {
        Booking b = booking();
        b.setExpiresAt(now);
        assertEquals("EXPIRED", AdminBookingService.toRow(b, null, now).bookingStatus());
    }

    @Test
    void submittedHoldRemainsPending() {
        Payment p = new Payment();
        p.setPaymentStatus("SUBMITTED");
        assertEquals("PENDING", AdminBookingService.toRow(booking(), p, now).bookingStatus());
    }

    @Test
    void invalidFiltersRejected() {
        var repo = mock(BookingRepository.class);
        var service = new AdminBookingService(repo, mock(PaymentService.class));
        assertThrows(
                ResponseStatusException.class,
                () -> service.list(null, null, null, null, "BAD", null, 0));
        verifyNoInteractions(repo);
    }

    @Test
    void pageSizeAndOrder() {
        var repo = mock(BookingRepository.class);
        var service = new AdminBookingService(repo, mock(PaymentService.class));
        Pageable expected =
                PageRequest.of(1, 10, Sort.by(Sort.Direction.DESC, "createdAt", "bookingId"));
        when(repo.findAll(any(Specification.class), eq(expected)))
                .thenReturn(new PageImpl<Booking>(List.of(), expected, 20));
        var result = service.list("guest", null, null, null, "PENDING", "UNPAID", 1);
        assertEquals(20, result.totalElements());
        verify(repo).findAll(any(Specification.class), eq(expected));
    }
}
