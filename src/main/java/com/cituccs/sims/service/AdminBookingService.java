package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.BookingRepository;
import com.cituccs.sims.policy.BookingExpirationPolicy;
import jakarta.persistence.criteria.*;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;

@Service
public class AdminBookingService {
    private final BookingRepository bookings;
    private final PaymentService payments;

    public AdminBookingService(BookingRepository bookings, PaymentService payments) {
        this.bookings = bookings;
        this.payments = payments;
    }

    public record Row(
            Long bookingId,
            String bookingReference,
            String customerName,
            String email,
            String guestPhone,
            boolean guest,
            String courtName,
            LocalDate bookingDate,
            LocalTime startTime,
            LocalTime endTime,
            BigDecimal totalAmount,
            String bookingStatus,
            String paymentStatus) {}

    public record Result(List<Row> content, int page, int totalPages, long totalElements) {}

    @Transactional(readOnly = true)
    public Result list(
            String search,
            LocalDate from,
            LocalDate to,
            Long courtId,
            String status,
            String payment,
            int page) {
        if (page < 0
                || page > 100000
                || (from != null && to != null && from.isAfter(to))
                || (search != null && search.length() > 200)
                || (status != null
                        && !Set.of("PENDING", "CONFIRMED", "CANCELLED", "EXPIRED").contains(status))
                || (payment != null
                        && !Set.of(
                                        "UNPAID",
                                        "PENDING",
                                        "SUBMITTED",
                                        "PAID",
                                        "REJECTED",
                                        "REFUND_NEEDED",
                                        "REFUNDED")
                                .contains(payment))) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid reservation filters.");
        }
        LocalDateTime now = LocalDateTime.now(BookingExpirationPolicy.ZONE);
        Specification<Booking> spec =
                (b, query, cb) -> {
                    List<Predicate> predicates = new ArrayList<>();
                    if (search != null && !search.isBlank()) {
                        String pattern =
                                "%"
                                        + search.strip()
                                                .toLowerCase(Locale.ROOT)
                                                .replace("!", "!!")
                                                .replace("%", "!%")
                                                .replace("_", "!_")
                                        + "%";
                        Join<Booking, User> user = b.join("user", JoinType.LEFT);
                        predicates.add(
                                cb.or(
                                        cb.like(cb.lower(b.get("bookingReference")), pattern, '!'),
                                        cb.like(cb.lower(b.get("guestName")), pattern, '!'),
                                        cb.like(cb.lower(user.get("name")), pattern, '!')));
                    }
                    if (from != null)
                        predicates.add(
                                cb.greaterThanOrEqualTo(b.<LocalDate>get("bookingDate"), from));
                    if (to != null)
                        predicates.add(cb.lessThanOrEqualTo(b.<LocalDate>get("bookingDate"), to));
                    if (courtId != null)
                        predicates.add(cb.equal(b.get("court").get("courtId"), courtId));
                    Predicate expired =
                            cb.and(
                                    cb.equal(b.get("bookingStatus"), "PENDING"),
                                    cb.isNotNull(b.get("expiresAt")),
                                    cb.lessThanOrEqualTo(b.<LocalDateTime>get("expiresAt"), now));
                    if ("EXPIRED".equals(status)) predicates.add(expired);
                    else if (status != null) {
                        predicates.add(cb.equal(b.get("bookingStatus"), status));
                        if ("PENDING".equals(status))
                            predicates.add(
                                    cb.or(
                                            cb.isNull(b.get("expiresAt")),
                                            cb.greaterThan(
                                                    b.<LocalDateTime>get("expiresAt"), now)));
                    }
                    if (payment != null) {
                        Subquery<Long> matching = query.subquery(Long.class);
                        Root<Payment> m = matching.from(Payment.class);
                        if ("UNPAID".equals(payment)) {
                            matching.select(m.<Long>get("paymentId"))
                                    .where(cb.equal(m.get("booking"), b));
                            predicates.add(cb.not(cb.exists(matching)));
                        } else {
                            Subquery<Long> newer = matching.subquery(Long.class);
                            Root<Payment> n = newer.from(Payment.class);
                            newer.select(n.<Long>get("paymentId"))
                                    .where(
                                            cb.equal(n.get("booking"), m.get("booking")),
                                            cb.greaterThan(
                                                    n.<Long>get("paymentId"),
                                                    m.<Long>get("paymentId")));
                            matching.select(m.<Long>get("paymentId"))
                                    .where(
                                            cb.equal(m.get("booking"), b),
                                            cb.equal(m.get("paymentStatus"), payment),
                                            cb.not(cb.exists(newer)));
                            predicates.add(cb.exists(matching));
                        }
                    }
                    return cb.and(predicates.toArray(Predicate[]::new));
                };
        Page<Booking> result =
                bookings.findAll(
                        spec,
                        PageRequest.of(
                                page, 10, Sort.by(Sort.Direction.DESC, "createdAt", "bookingId")));
        return new Result(
                result.getContent().stream()
                        .map(b -> toRow(b, payments.getLatestPayment(b.getBookingId()), now))
                        .toList(),
                page,
                result.getTotalPages(),
                result.getTotalElements());
    }

    static Row toRow(Booking b, Payment p, LocalDateTime now) {
        User u = b.getUser();
        return new Row(
                b.getBookingId(),
                b.getBookingReference(),
                u == null ? b.getGuestName() : u.getName(),
                u == null ? b.getGuestEmail() : u.getEmail(),
                u == null ? b.getGuestPhone() : null,
                u == null,
                b.getCourt().getCourtName(),
                b.getBookingDate(),
                b.getStartTime() == null ? b.getTimeSlot().getStartTime() : b.getStartTime(),
                b.getEndTime() == null ? b.getTimeSlot().getEndTime() : b.getEndTime(),
                b.getTotalAmount(),
                BookingExpirationPolicy.isExpired(b, now) ? "EXPIRED" : b.getBookingStatus(),
                p == null ? "UNPAID" : p.getPaymentStatus());
    }
}
