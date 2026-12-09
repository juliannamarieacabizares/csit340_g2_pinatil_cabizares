package com.cituccs.sims.service;

import com.cituccs.sims.entity.BookingEquipment;
import com.cituccs.sims.repository.BookingEquipmentRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.LinkedHashMap;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.LocalDateTime;
import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.entity.Equipment;
import com.cituccs.sims.repository.EquipmentRepository;
import com.cituccs.sims.web.PlayerBookingModels.EquipmentLine;
import com.cituccs.sims.web.PlayerBookingModels.EquipmentOption;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

@Service
public class BookingEquipmentService {

    private final BookingEquipmentRepository bookingEquipmentRepository;

    private final EquipmentRepository equipmentRepository;

    public BookingEquipmentService(BookingEquipmentRepository bookingEquipmentRepository, EquipmentRepository equipmentRepository) {
        this.bookingEquipmentRepository = bookingEquipmentRepository;
        this.equipmentRepository = equipmentRepository;
    }

    public List<BookingEquipment> getAllBookingEquipment() {
        return bookingEquipmentRepository.findAll();
    }

    public BookingEquipment getBookingEquipmentById(Long id) {
        return bookingEquipmentRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Booking equipment not found"));
    }

    public BookingEquipment saveBookingEquipment(BookingEquipment bookingEquipment) {
        return bookingEquipmentRepository.save(bookingEquipment);
    }

    public void deleteBookingEquipment(Long id) {
        bookingEquipmentRepository.deleteById(id);
    }
    public boolean hasBookingHistory(Long id) {
        return bookingEquipmentRepository.existsByEquipment_EquipmentId(id);
    }

    @Transactional(readOnly = true)
    public List<EquipmentOption> getOptions(LocalDate date, LocalTime windowStart, LocalTime windowEnd, LocalDateTime now) {
        List<EquipmentOption> options = new ArrayList<>();

        for (Equipment e : equipmentRepository.findByEquipmentStatusOrderByEquipmentIdAsc("ACTIVE")) {
            options.add(new EquipmentOption(
                    e.getEquipmentId(),
                    e.getEquipmentName(),
                    e.getDescription(),
                    e.getRentalFee(),
                    availableQuantity(e, date, windowStart, windowEnd, now)
            ));
        }

        return options;
    }

    public record Rental(BigDecimal amount, List<BookingEquipment> rows) {}

    @Transactional(propagation = Propagation.MANDATORY)
    public Rental prepareRental(Booking booking, List<EquipmentLine> lines, LocalDate date, LocalTime windowStart, LocalTime windowEnd, LocalDateTime now) {
        // Merge equipment lines and ignore zero quantities.
        Map<Long, Integer> wanted = new LinkedHashMap<>();

        if (lines != null) {
            for (EquipmentLine line : lines) {

                if (line == null
                        || line.equipmentId() == null
                        || line.quantity() == null) {

                    throw bad("Equipment details are not valid.");
                }

                if (line.quantity() < 0) {
                    throw bad("Equipment quantity cannot be negative.");
                }

                if (line.quantity() > 0) {
                    wanted.merge(
                            line.equipmentId(),
                            line.quantity(),
                            Integer::sum
                    );
                }
            }
        }

        // Check equipment stock and calculate prices on the server.
        BigDecimal equipmentAmount = BigDecimal.ZERO;
        List<BookingEquipment> equipmentRows = new ArrayList<>();

        if (!wanted.isEmpty()) {

            List<Equipment> locked =
                    equipmentRepository.findAllByIdForUpdate(wanted.keySet());

            if (locked.size() != wanted.size()) {
                throw bad("One of the equipment items does not exist.");
            }

            for (Equipment e : locked) {

                int qty = wanted.get(e.getEquipmentId());

                if (!"ACTIVE".equals(e.getEquipmentStatus())) {
                    throw bad(e.getEquipmentName() + " is not available for rent.");
                }

                int available = availableQuantity(
                        e,
                        date,
                        windowStart,
                        windowEnd,
                        now
                );

                if (qty > available) {
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            "Only " + available + " " + e.getEquipmentName()
                                    + " left for your hours."
                    );
                }

                BigDecimal subtotal = money(
                        e.getRentalFee().multiply(BigDecimal.valueOf(qty))
                );

                equipmentAmount = equipmentAmount.add(subtotal);

                BookingEquipment row = new BookingEquipment();
                row.setBooking(booking);
                row.setEquipment(e);
                row.setQuantity(qty);
                row.setUnitFee(e.getRentalFee());
                row.setSubtotal(subtotal);

                equipmentRows.add(row);
            }
        }

        return new Rental(equipmentAmount, equipmentRows);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void saveRental(Rental rental) {
        if (!rental.rows().isEmpty()) {
            bookingEquipmentRepository.saveAll(rental.rows());
        }
    }

    // Total pieces - pieces used by active bookings that overlap the window.
    private int availableQuantity(
            Equipment e,
            LocalDate date,
            LocalTime start,
            LocalTime end,
            LocalDateTime now) {

        Long used = bookingEquipmentRepository.sumBookedQuantity(
                e.getEquipmentId(),
                date,
                start,
                end,
                now
        );

        int total = e.getTotalQuantity() == null
                ? 0
                : e.getTotalQuantity();

        return Math.max(0, total - (used == null ? 0 : used.intValue()));
    }

    private static BigDecimal money(BigDecimal value) {
        return value.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
    public List<BookingEquipment> getRentalsForBooking(Long bookingId) {
        return bookingEquipmentRepository.findByBookingBookingId(bookingId);
    }
}
