package com.cituccs.sims.service;

import com.cituccs.sims.repository.WeeklyReportQueries;
import com.cituccs.sims.policy.BookingExpirationPolicy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.math.BigDecimal;
import java.util.*;

@Service
public class WeeklyReportService {
    private final WeeklyReportQueries queries;

    public WeeklyReportService(WeeklyReportQueries queries) {
        this.queries = queries;
    }

    public record Report(
            LocalDate start,
            LocalDate end,
            long totalReservations,
            Map<String, Long> reservations,
            Map<String, BigDecimal> collections,
            BigDecimal gross,
            BigDecimal refunds,
            BigDecimal net,
            BigDecimal outstanding,
            long missingTimestamps,
            long missingRefundAmounts) {}

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Report weekly(LocalDate date) {
        LocalDateTime now = LocalDateTime.now(BookingExpirationPolicy.ZONE);
        LocalDate start =
                (date == null ? now.toLocalDate() : date)
                        .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate end = start.plusDays(7);
        Map<String, Long> statuses = new LinkedHashMap<>();
        for (String s : List.of("CONFIRMED", "PENDING", "CANCELLED", "EXPIRED"))
            statuses.put(s, 0L);
        for (Object[] row : queries.reservations(start, end, now))
            statuses.put((String) row[0], ((Number) row[1]).longValue());
        Map<String, BigDecimal> methods = new LinkedHashMap<>();
        methods.put("GCASH", BigDecimal.ZERO);
        methods.put("CASH", BigDecimal.ZERO);
        for (Object[] row : queries.collections(start.atStartOfDay(), end.atStartOfDay()))
            methods.put((String) row[0], zero((BigDecimal) row[1]));
        BigDecimal gross = methods.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal refunds = zero(queries.refunds(start.atStartOfDay(), end.atStartOfDay()));
        return new Report(
                start,
                end.minusDays(1),
                statuses.values().stream().mapToLong(Long::longValue).sum(),
                statuses,
                methods,
                gross,
                refunds,
                gross.subtract(refunds),
                zero(queries.outstanding()),
                queries.missingTimestamps(),
                queries.missingRefundAmounts());
    }

    private static BigDecimal zero(BigDecimal v) {
        return v == null ? BigDecimal.ZERO : v;
    }
}
