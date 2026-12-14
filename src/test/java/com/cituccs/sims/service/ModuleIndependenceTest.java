package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.web.PlayerBookingModels.*;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ModuleIndependenceTest {
    final CourtRepository courts = mock(CourtRepository.class);
    final TimeSlotRepository slots = mock(TimeSlotRepository.class);
    final FacilityHoursRepository hours = mock(FacilityHoursRepository.class);
    final BookingRepository bookings = mock(BookingRepository.class);
    final UserRepository users = mock(UserRepository.class);
    final EquipmentRepository equipment = mock(EquipmentRepository.class);
    final BookingEquipmentRepository rows = mock(BookingEquipmentRepository.class);
    final BookingEquipmentService rental = new BookingEquipmentService(rows, equipment);
    final PlayerBookingService service =
            new PlayerBookingService(
                    courts, slots, hours, bookings, rental, users, mock(CourtClosureService.class));
    final LocalDate date = LocalDate.now(PlayerBookingService.ZONE).plusDays(2);

    void availableCourt() {
        Court court = mock(Court.class);
        when(court.getCourtId()).thenReturn(1L);
        when(court.getCourtStatus()).thenReturn("ACTIVE");
        when(court.getHourlyRate()).thenReturn(new BigDecimal("300.00"));
        when(courts.findByIdForUpdate(1L)).thenReturn(Optional.of(court));
        TimeSlot slot = mock(TimeSlot.class);
        when(slot.getStartTime()).thenReturn(LocalTime.of(10, 0));
        when(slot.getEndTime()).thenReturn(LocalTime.of(11, 0));
        when(slots.findByActiveTrueOrderByStartTimeAsc()).thenReturn(List.of(slot));
        FacilityHours open = mock(FacilityHours.class);
        when(open.getDayOfWeek()).thenReturn(date.getDayOfWeek().name());
        when(open.isOpen()).thenReturn(true);
        when(open.getOpeningTime()).thenReturn(LocalTime.of(8, 0));
        when(open.getClosingTime()).thenReturn(LocalTime.of(22, 0));
        when(hours.findAll()).thenReturn(List.of(open));
        when(bookings.save(any(Booking.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void registeredCourtOnlyBookingSkipsRentalStorage() {
        availableCourt();
        User user = mock(User.class);
        when(users.findById(2L)).thenReturn(Optional.of(user));
        var result =
                service.createBooking(
                        2L, new BookingRequest(1L, date.toString(), "10:00", 1, List.of()));
        assertEquals(new BigDecimal("300.00"), result.totalAmount());
        assertEquals(0, result.equipmentAmount().signum());
        assertEquals("PENDING", result.status());
        verify(bookings).save(argThat(b -> b.getUser() == user));
        verifyNoInteractions(equipment, rows);
    }

    @Test
    void guestBookingDoesNotAccessUserOrRentalStorage() {
        availableCourt();
        var result =
                service.createGuestBooking(
                        new GuestBookingRequest(
                                1L,
                                date.toString(),
                                "10:00",
                                1,
                                List.of(),
                                "Test Guest",
                                "guest@example.com",
                                "09123456789"));
        assertEquals(new BigDecimal("300.00"), result.totalAmount());
        assertFalse(result.guestAccessToken().isBlank());
        verify(bookings)
                .save(argThat(b -> b.getUser() == null && b.getGuestAccessTokenHash() != null));
        verifyNoInteractions(users, equipment, rows);
    }

    @Test
    void courtManagementNeedsOnlyCourtRepository() {
        Court court = mock(Court.class);
        when(courts.findAll()).thenReturn(List.of(court));
        when(courts.save(court)).thenReturn(court);
        CourtService admin = new CourtService(courts);
        assertEquals(List.of(court), admin.getAllCourts());
        assertSame(court, admin.saveCourt(court));
        verifyNoInteractions(bookings, users, equipment, rows);
    }

    @Test
    void equipmentManagementReadsAndWritesWithoutBookingHistory() {
        Equipment item = mock(Equipment.class);
        when(equipment.findAll()).thenReturn(List.of(item));
        when(equipment.save(item)).thenReturn(item);
        EquipmentService admin = new EquipmentService(equipment, rental);
        assertEquals(List.of(item), admin.getAllEquipment());
        assertSame(item, admin.saveEquipment(item));
        verifyNoInteractions(bookings, rows, courts, users);
    }
}
