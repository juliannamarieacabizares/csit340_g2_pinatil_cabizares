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

class BookingPricingTest {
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
        TimeSlot nextSlot = secondSlot();
        when(slots.findByActiveTrueOrderByStartTimeAsc()).thenReturn(List.of(slot, nextSlot));
        FacilityHours open = mock(FacilityHours.class);
        when(open.getDayOfWeek()).thenReturn(date.getDayOfWeek().name());
        when(open.isOpen()).thenReturn(true);
        when(open.getOpeningTime()).thenReturn(LocalTime.of(8, 0));
        when(open.getClosingTime()).thenReturn(LocalTime.of(22, 0));
        when(hours.findAll()).thenReturn(List.of(open));
        when(bookings.save(any(Booking.class))).thenAnswer(call -> call.getArgument(0));
    }

    TimeSlot secondSlot() {
        TimeSlot slot = mock(TimeSlot.class);
        when(slot.getStartTime()).thenReturn(LocalTime.of(11, 0));
        when(slot.getEndTime()).thenReturn(LocalTime.of(12, 0));
        return slot;
    }

    @Test
    void twoHoursPlusFlatRental() {
        availableCourt();
        User user = mock(User.class);
        when(users.findById(2L)).thenReturn(Optional.of(user));
        Equipment item = mock(Equipment.class);
        when(item.getEquipmentId()).thenReturn(1L);
        when(item.getEquipmentStatus()).thenReturn("ACTIVE");
        when(item.getTotalQuantity()).thenReturn(5);
        when(item.getRentalFee()).thenReturn(new BigDecimal("50.00"));
        when(equipment.findAllByIdForUpdate(Set.of(1L))).thenReturn(List.of(item));
        var result =
                service.createBooking(
                        2L,
                        new BookingRequest(
                                1L,
                                date.toString(),
                                "10:00",
                                2,
                                List.of(new EquipmentLine(1L, 2))));
        assertEquals(new BigDecimal("700.00"), result.totalAmount());
        assertEquals(new BigDecimal("100.00"), result.equipmentAmount());
        verify(bookings)
                .save(
                        argThat(
                                b ->
                                        new BigDecimal("600.00").equals(b.getCourtAmount())
                                                && new BigDecimal("700.00")
                                                        .equals(b.getTotalAmount())));
    }

    @Test
    void twoHoursWithoutRental() {
        availableCourt();
        when(users.findById(2L)).thenReturn(Optional.of(mock(User.class)));
        var result =
                service.createBooking(
                        2L, new BookingRequest(1L, date.toString(), "10:00", 2, List.of()));
        assertEquals(new BigDecimal("600.00"), result.totalAmount());
        verifyNoInteractions(equipment, rows);
    }
}
