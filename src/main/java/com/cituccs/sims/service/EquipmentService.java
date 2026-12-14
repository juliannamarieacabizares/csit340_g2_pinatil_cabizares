package com.cituccs.sims.service;

import com.cituccs.sims.entity.Equipment;
import com.cituccs.sims.repository.EquipmentRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EquipmentService {

    private final EquipmentRepository equipmentRepository;

    private final BookingEquipmentService bookingEquipmentService;

    public EquipmentService(
            EquipmentRepository equipmentRepository,
            BookingEquipmentService bookingEquipmentService) {
        this.equipmentRepository = equipmentRepository;
        this.bookingEquipmentService = bookingEquipmentService;
    }

    public List<Equipment> getAllEquipment() {
        return equipmentRepository.findAll();
    }

    public Equipment getEquipmentById(Long id) {
        return equipmentRepository
                .findById(id)
                .orElseThrow(() -> new RuntimeException("Equipment not found"));
    }

    public Equipment saveEquipment(Equipment equipment) {
        return equipmentRepository.save(equipment);
    }

    @Transactional
    public void deleteEquipment(Long id) {
        equipmentRepository.findAllByIdForUpdate(java.util.Set.of(id)).stream()
                .findFirst()
                .orElseThrow(
                        () ->
                                new ResponseStatusException(
                                        HttpStatus.NOT_FOUND, "Equipment not found"));
        if (bookingEquipmentService.hasBookingHistory(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This equipment has existing bookings and cannot be deleted. Deactivate it"
                            + " instead.");
        }
        equipmentRepository.deleteById(id);
    }
}
