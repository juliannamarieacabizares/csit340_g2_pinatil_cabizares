package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.policy.BookingExpirationPolicy;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.*;
import java.util.*;

@Service
public class CourtClosureService {
    private final CourtClosureRepository closures;
    private final CourtRepository courts;
    private final BookingRepository bookings;

    public CourtClosureService(
            CourtClosureRepository closures, CourtRepository courts, BookingRepository bookings) {
        this.closures = closures;
        this.courts = courts;
        this.bookings = bookings;
    }

    public record Input(Long courtId, LocalDate startDate, LocalDate endDate, String reason) {}

    public record View(
            Long closureId,
            Long courtId,
            String courtName,
            LocalDate startDate,
            LocalDate endDate,
            String reason) {}

    private View view(CourtClosure c) {
        return new View(
                c.getClosureId(),
                c.getCourt().getCourtId(),
                c.getCourt().getCourtName(),
                c.getStartDate(),
                c.getEndDate(),
                c.getReason());
    }

    @Transactional(readOnly = true)
    public List<View> list() {
        return closures.findAllByOrderByStartDateAscClosureIdAsc().stream()
                .map(this::view)
                .toList();
    }

    @Transactional(readOnly = true)
    public Set<Long> closedCourts(LocalDate date) {
        return new HashSet<>(closures.closedCourts(date));
    }

    @Transactional(readOnly = true)
    public void requireOpen(Long court, LocalDate date) {
        if (!closures.overlapping(court, date, date).isEmpty())
            throw conflict("This court is closed on that date.");
    }

    private Court lock(Long id) {
        return courts.findByIdForUpdate(id)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Court not found."));
    }

    private CourtClosure find(Long id) {
        return closures.findById(id)
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Closure not found."));
    }

    private static ResponseStatusException conflict(String s) {
        return new ResponseStatusException(HttpStatus.CONFLICT, s);
    }

    @Transactional
    public View save(Long id, Input input) {
        if (input == null
                || input.courtId() == null
                || input.startDate() == null
                || input.endDate() == null
                || input.endDate().isBefore(input.startDate())
                || input.startDate().isBefore(LocalDate.now(BookingExpirationPolicy.ZONE))
                || input.reason() == null
                || input.reason().isBlank()
                || input.reason().trim().length() > 255)
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Choose a valid current or future date range and reason (max 255 characters).");
        Court court = lock(input.courtId());
        CourtClosure c = id == null ? new CourtClosure() : find(id);
        if (id != null && !Objects.equals(c.getCourt().getCourtId(), input.courtId()))
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The court cannot be changed. Create a new closure instead.");
        if (closures.overlapping(input.courtId(), input.startDate(), input.endDate()).stream()
                .anyMatch(x -> !Objects.equals(x.getClosureId(), id)))
            throw conflict("An overlapping closure already exists.");
        if (bookings.countActiveForClosure(
                        input.courtId(),
                        input.startDate(),
                        input.endDate(),
                        LocalDateTime.now(BookingExpirationPolicy.ZONE))
                > 0) throw conflict("Resolve active reservations before closing this court.");
        c.setCourt(court);
        c.setStartDate(input.startDate());
        c.setEndDate(input.endDate());
        c.setReason(input.reason().trim());
        return view(closures.save(c));
    }

    @Transactional
    public void delete(Long id) {
        CourtClosure c = find(id);
        lock(c.getCourt().getCourtId());
        closures.delete(find(id));
    }
}
