package com.cituccs.sims.service;

import com.cituccs.sims.policy.BookingExpirationPolicy;

import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.entity.BookingEquipment;
import com.cituccs.sims.entity.Court;
import com.cituccs.sims.entity.Equipment;
import com.cituccs.sims.entity.FacilityHours;
import com.cituccs.sims.entity.TimeSlot;
import com.cituccs.sims.entity.User;
import com.cituccs.sims.repository.BookingEquipmentRepository;
import com.cituccs.sims.repository.BookingRepository;
import com.cituccs.sims.repository.CourtRepository;
import com.cituccs.sims.repository.EquipmentRepository;
import com.cituccs.sims.repository.FacilityHoursRepository;
import com.cituccs.sims.repository.TimeSlotRepository;
import com.cituccs.sims.repository.UserRepository;
import com.cituccs.sims.web.PlayerBookingModels.BookingCreated;
import com.cituccs.sims.web.PlayerBookingModels.BookingOptions;
import com.cituccs.sims.web.PlayerBookingModels.BookingRequest;
import com.cituccs.sims.web.PlayerBookingModels.CourtInfo;
import com.cituccs.sims.web.PlayerBookingModels.EquipmentLine;
import com.cituccs.sims.web.PlayerBookingModels.EquipmentOption;
import com.cituccs.sims.web.PlayerBookingModels.GuestBookingCreated;
import com.cituccs.sims.web.PlayerBookingModels.GuestBookingRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class PlayerBookingService {

    public static final ZoneId ZONE = BookingExpirationPolicy.ZONE;
    private static final int MAX_HOURS = 3;
    private static final int HOLD_MINUTES = BookingExpirationPolicy.INITIAL_HOLD_MINUTES;
    private static final int CANCEL_CUTOFF_HOURS = 24;
    private static final DateTimeFormatter HHMM = DateTimeFormatter.ofPattern("HH:mm");
    private static final String REFERENCE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final CourtRepository courtRepository;
    private final TimeSlotRepository timeSlotRepository;
    private final FacilityHoursRepository facilityHoursRepository;
    private final BookingRepository bookingRepository;
    private final BookingEquipmentRepository bookingEquipmentRepository;
    private final EquipmentRepository equipmentRepository;
    private final UserRepository userRepository;
    private final SecureRandom random = new SecureRandom();

    public PlayerBookingService(CourtRepository courtRepository,
                                TimeSlotRepository timeSlotRepository,
                                FacilityHoursRepository facilityHoursRepository,
                                BookingRepository bookingRepository,
                                BookingEquipmentRepository bookingEquipmentRepository,
                                EquipmentRepository equipmentRepository,
                                UserRepository userRepository) {
        this.courtRepository = courtRepository;
        this.timeSlotRepository = timeSlotRepository;
        this.facilityHoursRepository = facilityHoursRepository;
        this.bookingRepository = bookingRepository;
        this.bookingEquipmentRepository = bookingEquipmentRepository;
        this.equipmentRepository = equipmentRepository;
        this.userRepository = userRepository;
    }

    // ------------------------------------------------------------------
    // 1) Options for the Booking Details screen
    // ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public BookingOptions getOptions(Long courtId, String dateText, String startText, int requestedHours) {
        LocalDate date = parseDate(dateText);
        LocalTime start = parseTime(startText);

        Court court = courtRepository.findById(courtId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Court not found."));

        requireActiveCourt(court);

        LocalDateTime now = LocalDateTime.now(ZONE);
        List<TimeSlot> usable = findUsableSlots(court, date, start, now);

        int hours = Math.max(1, Math.min(requestedHours, usable.size()));
        List<TimeSlot> chosen = usable.subList(0, hours);
        LocalTime windowStart = chosen.get(0).getStartTime();
        LocalTime windowEnd = chosen.get(hours - 1).getEndTime();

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

        return new BookingOptions(
                new CourtInfo(
                        court.getCourtId(),
                        court.getCourtName(),
                        court.getDescription(),
                        court.getHourlyRate()
                ),
                date.toString(),
                windowStart.format(HHMM),
                windowEnd.format(HHMM),
                hours,
                usable.size(),
                money(court.getHourlyRate().multiply(BigDecimal.valueOf(hours))),
                options
        );
    }

    // ------------------------------------------------------------------
    // 2) Registered-player booking
    // ------------------------------------------------------------------

    @Transactional
    public BookingCreated createBooking(Long userId, BookingRequest request) {

        validateBookingRequest(request);

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Please sign in again."
                ));

        return createBookingRecord(
                request,
                user,
                null,
                null,
                null,
                null
        );
    }

    // ------------------------------------------------------------------
    // 3) Guest booking
    // ------------------------------------------------------------------

    @Transactional
    public GuestBookingCreated createGuestBooking(GuestBookingRequest request) {

        if (request == null) {
            throw bad("Booking details are required.");
        }

        String name = request.guestName() == null
                ? ""
                : request.guestName().trim();

        String email = request.guestEmail() == null
                ? ""
                : request.guestEmail().trim();

        String phone = request.guestPhone() == null
                ? ""
                : request.guestPhone().trim();

        if (name.isBlank() || name.length() > 255) {
            throw bad("Please enter a valid name.");
        }

        if (email.length() > 255
                || !email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw bad("Please enter a valid email address.");
        }

        if (phone.length() > 30
                || !phone.matches("^[0-9+()\\-\\s]{7,30}$")) {
            throw bad("Please enter a valid contact number.");
        }

        BookingRequest bookingRequest = new BookingRequest(
                request.courtId(),
                request.date(),
                request.startTime(),
                request.hours(),
                request.equipment()
        );

        validateBookingRequest(bookingRequest);

        String accessToken = newGuestAccessToken();
        String tokenHash = hashGuestAccessToken(accessToken);

        BookingCreated created = createBookingRecord(
                bookingRequest,
                null,
                name,
                email,
                phone,
                tokenHash
        );

        return new GuestBookingCreated(
                created.bookingId(),
                created.bookingReference(),
                created.status(),
                created.expiresAt(),
                created.date(),
                created.startTime(),
                created.endTime(),
                created.hours(),
                created.courtAmount(),
                created.equipmentAmount(),
                created.totalAmount(),
                accessToken
        );
    }

    // ------------------------------------------------------------------
    // 4) Shared booking creation logic
    // ------------------------------------------------------------------

    private void validateBookingRequest(BookingRequest request) {

        if (request == null
                || request.courtId() == null
                || request.date() == null
                || request.startTime() == null
                || request.hours() == null) {

            throw bad("Please choose a court, date, start time and number of hours.");
        }

        int hours = request.hours();

        if (hours < 1 || hours > MAX_HOURS) {
            throw bad("You can book 1 to " + MAX_HOURS + " hours.");
        }
    }

    private BookingCreated createBookingRecord(
            BookingRequest request,
            User user,
            String guestName,
            String guestEmail,
            String guestPhone,
            String guestTokenHash) {

        validateBookingRequest(request);

        int hours = request.hours();

        LocalDate date = parseDate(request.date());
        LocalTime start = parseTime(request.startTime());

        // Lock the court row first, so the overlap check below is safe.
        Court court = courtRepository.findByIdForUpdate(request.courtId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Court not found."
                ));

        requireActiveCourt(court);

        LocalDateTime now = LocalDateTime.now(ZONE);

        List<TimeSlot> usable = findUsableSlots(court, date, start, now);

        if (usable.size() < hours) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Those hours are no longer all available. Please pick another time."
            );
        }

        List<TimeSlot> chosen = usable.subList(0, hours);

        LocalTime windowStart = chosen.get(0).getStartTime();
        LocalTime windowEnd = chosen.get(hours - 1).getEndTime();

        // Merge equipment lines and ignore zero quantities.
        Map<Long, Integer> wanted = new LinkedHashMap<>();

        if (request.equipment() != null) {
            for (EquipmentLine line : request.equipment()) {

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

        Booking booking = new Booking();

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

        BigDecimal courtAmount = money(
                court.getHourlyRate().multiply(BigDecimal.valueOf(hours))
        );

        BigDecimal total = courtAmount.add(equipmentAmount);

        booking.setBookingReference(newReference());
        booking.setUser(user);

        booking.setGuestName(guestName);
        booking.setGuestEmail(guestEmail);
        booking.setGuestPhone(guestPhone);
        booking.setGuestAccessTokenHash(guestTokenHash);

        booking.setCourt(court);
        booking.setTimeSlot(chosen.get(0));
        booking.setBookingDate(date);
        booking.setStartTime(windowStart);
        booking.setEndTime(windowEnd);
        booking.setHours(hours);
        booking.setBookingStatus("PENDING");
        booking.setExpiresAt(now.plusMinutes(HOLD_MINUTES));
        booking.setCourtAmount(courtAmount);
        booking.setEquipmentAmount(equipmentAmount);
        booking.setTotalAmount(total);

        booking.setCancellationDeadline(
                date.atTime(windowStart).minusHours(CANCEL_CUTOFF_HOURS)
        );

        Booking saved = bookingRepository.save(booking);

        bookingEquipmentRepository.saveAll(equipmentRows);

        return new BookingCreated(
                saved.getBookingId(),
                saved.getBookingReference(),
                saved.getBookingStatus(),
                saved.getExpiresAt().toString(),
                date.toString(),
                windowStart.format(HHMM),
                windowEnd.format(HHMM),
                hours,
                courtAmount,
                equipmentAmount,
                total
        );
    }

    // ------------------------------------------------------------------
    // 5) Guest access token helpers
    // ------------------------------------------------------------------

    private String newGuestAccessToken() {

        byte[] tokenBytes = new byte[32];

        random.nextBytes(tokenBytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(tokenBytes);
    }

    private String hashGuestAccessToken(String token) {

        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    token.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(
                    "Could not secure guest access token.",
                    e
            );
        }
    }

    // ------------------------------------------------------------------
    // 6) Booking availability helpers
    // ------------------------------------------------------------------

    // Hours in a row (max 3) that can be booked from the start time.
    // A slot is usable if it is inside the opening hours, not in the past,
    // follows the previous slot with no gap, and has no active booking on it.

    private List<TimeSlot> findUsableSlots(
            Court court,
            LocalDate date,
            LocalTime start,
            LocalDateTime now) {

        List<TimeSlot> slots =
                timeSlotRepository.findByActiveTrueOrderByStartTimeAsc();

        int index = -1;

        for (int i = 0; i < slots.size(); i++) {
            if (slots.get(i).getStartTime().equals(start)) {
                index = i;
                break;
            }
        }

        if (index < 0) {
            throw bad("That start time is not a valid hour.");
        }

        FacilityHours open = facilityHoursFor(date);

        if (open == null
                || !open.isOpen()
                || open.getOpeningTime() == null
                || open.getClosingTime() == null) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "The facility is closed on that day."
            );
        }

        List<TimeSlot> usable = new ArrayList<>();

        for (int i = 0; i < MAX_HOURS && index + i < slots.size(); i++) {

            TimeSlot slot = slots.get(index + i);

            if (i > 0
                    && !slot.getStartTime().equals(usable.get(i - 1).getEndTime())) {
                break;
            }

            if (slot.getStartTime().isBefore(open.getOpeningTime())
                    || slot.getEndTime().isAfter(open.getClosingTime())) {
                break;
            }

            if (date.atTime(slot.getStartTime()).isBefore(now)) {
                break;
            }

            if (bookingRepository.countActiveOverlapping(
                    court.getCourtId(),
                    date,
                    slot.getStartTime(),
                    slot.getEndTime(),
                    now
            ) > 0) {
                break;
            }

            usable.add(slot);
        }

        if (usable.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "That hour is no longer available. Please pick another time."
            );
        }

        return usable;
    }

    private FacilityHours facilityHoursFor(LocalDate date) {

        String prefix = date.getDayOfWeek()
                .name()
                .substring(0, 3)
                .toLowerCase();

        for (FacilityHours f : facilityHoursRepository.findAll()) {

            if (f.getDayOfWeek() != null
                    && f.getDayOfWeek().trim().toLowerCase().startsWith(prefix)) {
                return f;
            }
        }

        return null;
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

    private void requireActiveCourt(Court court) {

        if (!"ACTIVE".equals(court.getCourtStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Court not found."
            );
        }
    }

    // ------------------------------------------------------------------
    // 7) General helpers
    // ------------------------------------------------------------------

    private String newReference() {

        String day = LocalDate.now(ZONE)
                .format(DateTimeFormatter.BASIC_ISO_DATE);

        for (int attempt = 0; attempt < 10; attempt++) {

            StringBuilder code = new StringBuilder();

            for (int i = 0; i < 5; i++) {
                code.append(
                        REFERENCE_CHARS.charAt(
                                random.nextInt(REFERENCE_CHARS.length())
                        )
                );
            }

            String reference = "PB-" + day + "-" + code;

            if (!bookingRepository.existsByBookingReference(reference)) {
                return reference;
            }
        }

        throw new ResponseStatusException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Could not create a booking reference."
        );
    }

    private LocalDate parseDate(String text) {

        try {
            LocalDate date = LocalDate.parse(text);

            if (date.isBefore(LocalDate.now(ZONE))) {
                throw bad("You cannot book a date in the past.");
            }

            return date;

        } catch (DateTimeParseException e) {
            throw bad("The date is not valid.");
        }
    }

    private LocalTime parseTime(String text) {

        try {
            return LocalTime.parse(text);

        } catch (DateTimeParseException e) {
            throw bad("The start time is not valid.");
        }
    }

    private static BigDecimal money(BigDecimal value) {
        return value.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
