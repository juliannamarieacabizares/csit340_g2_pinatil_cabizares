
package com.cituccs.sims.repository;

import com.cituccs.sims.entity.BookingCancellation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

@Repository
public interface BookingCancellationRepository extends JpaRepository<BookingCancellation, Long> {

    @Query("select x.booking.bookingId from BookingCancellation x where x.cancellationId = :id")
    Optional<Long> findBookingId(@Param("id") Long id);

    Optional<BookingCancellation> findByBooking_BookingId(Long bookingId);

    boolean existsByBooking_BookingId(Long bookingId);

    List<BookingCancellation> findByCancellationStatusOrderByRequestedAtAsc(
            String cancellationStatus
    );

    List<BookingCancellation> findByBooking_User_IdOrderByRequestedAtDesc(
            Long userId
    );
}
