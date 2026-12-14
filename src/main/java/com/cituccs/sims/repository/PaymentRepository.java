package com.cituccs.sims.repository;

import com.cituccs.sims.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    @Query(
            "select p from Payment p where p.paymentStatus = 'REFUNDED' order by case when"
                + " p.refundedAt is null then 1 else 0 end, p.refundedAt desc, p.paymentId desc")
    org.springframework.data.domain.Page<Payment> findRefundHistory(
            org.springframework.data.domain.Pageable pageable);

    // Newest payment first
    List<Payment> findByBookingBookingIdOrderByPaymentIdDesc(Long bookingId);

    // Stops the same GCash reference from being used for two bookings
    // (a rejected payment does not count).
    @Query("select x.booking.bookingId from Payment x where x.paymentId = :id")
    Optional<Long> findBookingId(@Param("id") Long id);

    boolean existsByTransactionReferenceAndPaymentStatusNot(
            String transactionReference, String paymentStatus);

    // Payments the admin still needs to check, oldest first.
    List<Payment> findByPaymentStatusOrderByCreatedAtAsc(String paymentStatus);
}
