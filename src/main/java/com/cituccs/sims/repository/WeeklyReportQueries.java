package com.cituccs.sims.repository;

import com.cituccs.sims.entity.Booking;
import org.springframework.data.repository.Repository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.*;
import java.math.BigDecimal;
import java.util.List;

public interface WeeklyReportQueries extends Repository<Booking, Long> {
    @Query(
            value =
                    "select effective_status, count(*) from (select case when"
                            + " booking_status='PENDING' and expires_at is not null and"
                            + " expires_at<=:now then 'EXPIRED' else booking_status end as"
                            + " effective_status from bookings where booking_date>=:start and"
                            + " booking_date<:end) report_rows group by effective_status",
            nativeQuery = true)
    List<Object[]> reservations(
            @Param("start") LocalDate start,
            @Param("end") LocalDate end,
            @Param("now") LocalDateTime now);

    @Query(
            "select p.paymentMethod,sum(p.amount) from Payment p where p.paymentStatus in"
                    + " ('PAID','REFUND_NEEDED','REFUNDED') and p.paidAt>=:start and p.paidAt<:end"
                    + " group by p.paymentMethod")
    List<Object[]> collections(
            @Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query(
            "select sum(c.refundAmount) from BookingCancellation c where"
                + " c.cancellationStatus='APPROVED' and exists (select p.paymentId from Payment p"
                + " where p.booking=c.booking and p.paymentStatus='REFUNDED' and"
                + " p.refundedAt>=:start and p.refundedAt<:end)")
    BigDecimal refunds(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query(
            "select sum(c.refundAmount) from BookingCancellation c where"
                + " c.cancellationStatus='APPROVED' and exists (select p.paymentId from Payment p"
                + " where p.booking=c.booking and p.paymentStatus='REFUND_NEEDED')")
    BigDecimal outstanding();

    @Query(
            "select count(p) from Payment p where (p.paymentStatus in"
                    + " ('PAID','REFUND_NEEDED','REFUNDED') and p.paidAt is null) or"
                    + " (p.paymentStatus='REFUNDED' and p.refundedAt is null)")
    long missingTimestamps();

    @Query(
            "select count(p) from Payment p where p.paymentStatus in ('REFUNDED','REFUND_NEEDED')"
                + " and not exists (select c.cancellationId from BookingCancellation c where"
                + " c.booking=p.booking and c.cancellationStatus='APPROVED' and c.refundAmount is"
                + " not null and c.refundAmount>0)")
    long missingRefundAmounts();
}
