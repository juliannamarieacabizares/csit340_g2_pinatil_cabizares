package com.cituccs.sims.config;

import com.cituccs.sims.entity.CancellationPolicy;
import com.cituccs.sims.entity.FacilityHours;
import com.cituccs.sims.entity.TimeSlot;
import com.cituccs.sims.repository.CancellationPolicyRepository;
import com.cituccs.sims.repository.FacilityHoursRepository;
import com.cituccs.sims.repository.TimeSlotRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;

// Fills the three setup tables the booking flow cannot work without, but ONLY
// when a table is completely empty. Existing data is never changed.
// Change the values below to your real opening hours and refund rule.
@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(DataSeeder.class);

    private static final int OPENING_HOUR = 6; // 06:00
    private static final int CLOSING_HOUR = 22; // 22:00
    private static final List<String> DAYS =
            List.of("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY");

    private final TimeSlotRepository timeSlotRepository;
    private final FacilityHoursRepository facilityHoursRepository;
    private final CancellationPolicyRepository policyRepository;

    public DataSeeder(
            TimeSlotRepository timeSlotRepository,
            FacilityHoursRepository facilityHoursRepository,
            CancellationPolicyRepository policyRepository) {
        this.timeSlotRepository = timeSlotRepository;
        this.facilityHoursRepository = facilityHoursRepository;
        this.policyRepository = policyRepository;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (timeSlotRepository.count() == 0) {
            for (int hour = OPENING_HOUR; hour < CLOSING_HOUR; hour++) {
                TimeSlot slot = new TimeSlot();
                slot.setSlotName(String.format("%02d:00 - %02d:00", hour, hour + 1));
                slot.setStartTime(LocalTime.of(hour, 0));
                slot.setEndTime(LocalTime.of(hour + 1, 0));
                slot.setActive(true);
                timeSlotRepository.save(slot);
            }
            logger.info("Seeded {} hourly time slots.", CLOSING_HOUR - OPENING_HOUR);
        }

        if (facilityHoursRepository.count() == 0) {
            for (String day : DAYS) {
                FacilityHours hours = new FacilityHours();
                hours.setDayOfWeek(day);
                hours.setOpen(true);
                hours.setOpeningTime(LocalTime.of(OPENING_HOUR, 0));
                hours.setClosingTime(LocalTime.of(CLOSING_HOUR, 0));
                facilityHoursRepository.save(hours);
            }
            logger.info("Seeded facility hours for all 7 days.");
        }

        if (policyRepository.count() == 0) {
            CancellationPolicy policy = new CancellationPolicy();
            policy.setPolicyName("24-hour cancellation");
            policy.setHoursBeforeBooking(24);
            policy.setRefundPercentage(new BigDecimal("100.00"));
            policy.setPolicyDescription(
                    "Full refund when cancelled at least 24 hours before the start time.");
            policy.setActive(true);
            policyRepository.save(policy);
            logger.info("Seeded the default cancellation policy.");
        }
    }
}
