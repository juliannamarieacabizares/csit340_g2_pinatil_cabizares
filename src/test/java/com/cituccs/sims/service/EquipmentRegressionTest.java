package com.cituccs.sims.service;

import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.web.PlayerBookingModels.EquipmentLine;
import org.junit.jupiter.api.*;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EquipmentRegressionTest {
    final EquipmentRepository equipment = mock(EquipmentRepository.class);
    final BookingEquipmentRepository rows = mock(BookingEquipmentRepository.class);
    final BookingEquipmentService rental = new BookingEquipmentService(rows, equipment);
    final EquipmentService admin = new EquipmentService(equipment, rental);
    final LocalDate date = LocalDate.of(2027, 1, 10);
    final LocalTime start = LocalTime.of(10, 0), end = LocalTime.of(12, 0);
    final LocalDateTime now = date.minusDays(1).atStartOfDay();

    BookingEquipmentService.Rental prepare(List<EquipmentLine> lines) {
        return rental.prepareRental(new Booking(), lines, date, start, end, now);
    }

    Equipment stock(String status, long used) {
        Equipment e = mock(Equipment.class);
        when(e.getEquipmentId()).thenReturn(1L);
        when(e.getEquipmentStatus()).thenReturn(status);
        when(e.getEquipmentName()).thenReturn("Paddle");
        when(e.getTotalQuantity()).thenReturn(5);
        when(e.getRentalFee()).thenReturn(new BigDecimal("50.00"));
        when(equipment.findAllByIdForUpdate(Set.of(1L))).thenReturn(List.of(e));
        when(rows.sumBookedQuantity(1L, date, start, end, now)).thenReturn(used);
        return e;
    }

    @Test
    void courtOnlySkipsEquipmentRepositories() {
        var result = prepare(List.of());
        assertEquals(0, result.amount().signum());
        assertTrue(result.rows().isEmpty());
        rental.saveRental(result);
        verifyNoInteractions(equipment, rows);
    }

    @Test
    void nullEquipmentAlsoAllowed() {
        assertTrue(prepare(null).rows().isEmpty());
        verifyNoInteractions(equipment, rows);
    }

    @Test
    void zeroQuantityIgnored() {
        assertTrue(prepare(List.of(new EquipmentLine(1L, 0))).rows().isEmpty());
        verifyNoInteractions(equipment, rows);
    }

    @Test
    void flatFeeAndDuplicateLinesMerged() {
        stock("ACTIVE", 0);
        var result = prepare(List.of(new EquipmentLine(1L, 1), new EquipmentLine(1L, 2)));
        assertEquals(new BigDecimal("150.00"), result.amount());
        assertEquals(1, result.rows().size());
        assertEquals(3, (int) result.rows().get(0).getQuantity());
        rental.saveRental(result);
        verify(rows).saveAll(result.rows());
    }

    @Test
    void negativeQuantityRejected() {
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () -> prepare(List.of(new EquipmentLine(1L, -1))))
                        .getStatusCode()
                        .value());
        verifyNoInteractions(equipment, rows);
    }

    @Test
    void overlappingStockLimitEnforced() {
        stock("ACTIVE", 4);
        assertEquals(
                409,
                assertThrows(
                                ResponseStatusException.class,
                                () -> prepare(List.of(new EquipmentLine(1L, 2))))
                        .getStatusCode()
                        .value());
    }

    @Test
    void inactiveEquipmentRejected() {
        stock("INACTIVE", 0);
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () -> prepare(List.of(new EquipmentLine(1L, 1))))
                        .getStatusCode()
                        .value());
    }

    @Test
    void missingEquipmentRejected() {
        when(equipment.findAllByIdForUpdate(Set.of(1L))).thenReturn(List.of());
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () -> prepare(List.of(new EquipmentLine(1L, 1))))
                        .getStatusCode()
                        .value());
    }

    @Test
    void deletionWithHistoryBlocked() {
        stock("ACTIVE", 0);
        when(rows.existsByEquipment_EquipmentId(1L)).thenReturn(true);
        assertEquals(
                409,
                assertThrows(ResponseStatusException.class, () -> admin.deleteEquipment(1L))
                        .getStatusCode()
                        .value());
        verify(equipment, never()).deleteById(1L);
    }

    @Test
    void unusedEquipmentCanBeDeleted() {
        stock("ACTIVE", 0);
        admin.deleteEquipment(1L);
        verify(equipment).deleteById(1L);
    }

    @Test
    void missingEquipmentDeletionReturns404() {
        when(equipment.findAllByIdForUpdate(Set.of(1L))).thenReturn(List.of());
        assertEquals(
                404,
                assertThrows(ResponseStatusException.class, () -> admin.deleteEquipment(1L))
                        .getStatusCode()
                        .value());
        verify(equipment, never()).deleteById(1L);
    }
}
