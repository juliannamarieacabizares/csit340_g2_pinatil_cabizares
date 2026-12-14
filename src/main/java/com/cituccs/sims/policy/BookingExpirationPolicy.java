package com.cituccs.sims.policy;

import com.cituccs.sims.entity.Booking;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** Shared booking hold rules. Repository availability predicates must match isExpired. */
public final class BookingExpirationPolicy {
    public static final ZoneId ZONE = ZoneId.of("Asia/Manila");
    public static final int INITIAL_HOLD_MINUTES = 30;
    public static final int RETRY_HOLD_MINUTES = 30;

    private BookingExpirationPolicy() {}

    public static boolean isExpired(Booking booking, LocalDateTime now) {
        return "PENDING".equals(booking.getBookingStatus())
                && booking.getExpiresAt() != null
                && !booking.getExpiresAt().isAfter(now);
    }

    public static long secondsLeft(Booking booking, LocalDateTime now) {
        return "PENDING".equals(booking.getBookingStatus())
                        && booking.getExpiresAt() != null
                        && !isExpired(booking, now)
                ? Math.max(0, Duration.between(now, booking.getExpiresAt()).getSeconds())
                : 0;
    }
}
