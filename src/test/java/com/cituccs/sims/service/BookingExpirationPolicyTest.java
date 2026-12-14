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

class BookingExpirationPolicyTest {
    final LocalDateTime now = LocalDateTime.of(2027, 1, 1, 10, 0);
    final Booking booking = new Booking();

    @BeforeEach
    void setup() {
        booking.setBookingStatus("PENDING");
    }

    @Test
    void exactBoundaryExpires() {
        booking.setExpiresAt(now);
        assertTrue(BookingExpirationPolicy.isExpired(booking, now));
        assertEquals(0, BookingExpirationPolicy.secondsLeft(booking, now));
    }

    @Test
    void beforeBoundaryActive() {
        booking.setExpiresAt(now.plusSeconds(1));
        assertFalse(BookingExpirationPolicy.isExpired(booking, now));
        assertEquals(1, BookingExpirationPolicy.secondsLeft(booking, now));
    }

    @Test
    void afterBoundaryExpired() {
        booking.setExpiresAt(now.minusNanos(1));
        assertTrue(BookingExpirationPolicy.isExpired(booking, now));
        assertEquals(0, BookingExpirationPolicy.secondsLeft(booking, now));
    }

    @Test
    void submittedHoldHasNoExpiry() {
        booking.setExpiresAt(null);
        assertFalse(BookingExpirationPolicy.isExpired(booking, now));
        assertEquals(0, BookingExpirationPolicy.secondsLeft(booking, now));
    }

    @Test
    void nonPendingNeverExpires() {
        booking.setExpiresAt(now.minusHours(1));
        for (String status : List.of("CONFIRMED", "CANCELLED")) {
            booking.setBookingStatus(status);
            assertFalse(BookingExpirationPolicy.isExpired(booking, now));
            assertEquals(0, BookingExpirationPolicy.secondsLeft(booking, now));
        }
    }

    @Test
    void holdDurationsAndZone() {
        assertEquals(30, BookingExpirationPolicy.INITIAL_HOLD_MINUTES);
        assertEquals(30, BookingExpirationPolicy.RETRY_HOLD_MINUTES);
        assertEquals(ZoneId.of("Asia/Manila"), BookingExpirationPolicy.ZONE);
    }
}
