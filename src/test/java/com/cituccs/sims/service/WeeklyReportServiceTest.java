package com.cituccs.sims.service;

import com.cituccs.sims.repository.WeeklyReportQueries;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.math.BigDecimal;
import java.util.List;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

class WeeklyReportServiceTest {
    @Test
    void totalsAndWeekBoundaries() {
        var q = mock(WeeklyReportQueries.class);
        var start = LocalDate.of(2026, 11, 30);
        var end = start.plusDays(7);
        when(q.reservations(eq(start), eq(end), any(LocalDateTime.class)))
                .thenReturn(List.of(new Object[] {"CONFIRMED", 2L}, new Object[] {"EXPIRED", 1L}));
        when(q.collections(start.atStartOfDay(), end.atStartOfDay()))
                .thenReturn(
                        List.of(
                                new Object[] {"GCASH", new BigDecimal("900")},
                                new Object[] {"CASH", new BigDecimal("300")}));
        when(q.refunds(start.atStartOfDay(), end.atStartOfDay())).thenReturn(new BigDecimal("250"));
        when(q.outstanding()).thenReturn(new BigDecimal("100"));
        var r = new WeeklyReportService(q).weekly(start.plusDays(5));
        assertEquals(start, r.start());
        assertEquals(end.minusDays(1), r.end());
        assertEquals(3, r.totalReservations());
        assertEquals(new BigDecimal("1200"), r.gross());
        assertEquals(new BigDecimal("950"), r.net());
        assertEquals(new BigDecimal("100"), r.outstanding());
    }

    @Test
    void emptyWeek() {
        var r =
                new WeeklyReportService(mock(WeeklyReportQueries.class))
                        .weekly(LocalDate.of(2026, 12, 7));
        assertEquals(0, r.totalReservations());
        assertEquals(BigDecimal.ZERO, r.net());
    }

    @Test
    void refundsCanExceedCollections() {
        var q = mock(WeeklyReportQueries.class);
        when(q.refunds(any(), any())).thenReturn(new BigDecimal("300"));
        when(q.missingTimestamps()).thenReturn(2L);
        var r = new WeeklyReportService(q).weekly(LocalDate.of(2026, 12, 7));
        assertEquals(new BigDecimal("-300"), r.net());
        assertEquals(2, r.missingTimestamps());
    }
}
