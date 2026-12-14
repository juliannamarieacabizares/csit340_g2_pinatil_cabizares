package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class CourtClosureTest {
    final CourtClosureRepository closures = mock(CourtClosureRepository.class);
    final CourtRepository courts = mock(CourtRepository.class);
    final BookingRepository bookings = mock(BookingRepository.class);
    final CourtClosureService service = new CourtClosureService(closures, courts, bookings);
    final LocalDate date = LocalDate.now(PlayerBookingService.ZONE).plusDays(2);

    CourtClosureService.Input input() {
        return new CourtClosureService.Input(1L, date, date, "Maintenance");
    }

    void court() {
        Court c = mock(Court.class);
        when(c.getCourtId()).thenReturn(1L);
        when(courts.findByIdForUpdate(1L)).thenReturn(Optional.of(c));
    }

    @Test
    void invalidRange() {
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () ->
                                        service.save(
                                                null,
                                                new CourtClosureService.Input(
                                                        1L, date, date.minusDays(1), "x")))
                        .getStatusCode()
                        .value());
        verifyNoInteractions(courts);
    }

    @Test
    void overlapBlocked() {
        court();
        CourtClosure existing = mock(CourtClosure.class);
        when(existing.getClosureId()).thenReturn(2L);
        when(closures.overlapping(1L, date, date)).thenReturn(List.of(existing));
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.save(null, input()))
                        .getStatusCode()
                        .value());
        verify(closures, never()).save(any());
    }

    @Test
    void activeBookingBlocked() {
        court();
        when(bookings.countActiveForClosure(eq(1L), eq(date), eq(date), any())).thenReturn(1L);
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.save(null, input()))
                        .getStatusCode()
                        .value());
        verify(closures, never()).save(any());
    }

    @Test
    void noActiveBookingsAllowsClosure() {
        court();
        when(closures.save(any(CourtClosure.class))).thenAnswer(c -> c.getArgument(0));
        assertEquals("Maintenance", service.save(null, input()).reason());
        verify(courts).findByIdForUpdate(1L);
    }

    @Test
    void closedCourtRejected() {
        when(closures.overlapping(1L, date, date)).thenReturn(List.of(new CourtClosure()));
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> service.requireOpen(1L, date))
                        .getStatusCode()
                        .value());
    }

    @Test
    void otherCourtOpen() {
        when(closures.closedCourts(date)).thenReturn(List.of(1L));
        assertEquals(Set.of(1L), service.closedCourts(date));
        assertDoesNotThrow(() -> service.requireOpen(2L, date));
    }
}
