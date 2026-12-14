package com.cituccs.sims.controller;

import com.cituccs.sims.service.AdminBookingService;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/bookings")
public class AdminBookingController {
    private final AdminBookingService service;

    public AdminBookingController(AdminBookingService service) {
        this.service = service;
    }

    @GetMapping
    public AdminBookingService.Result list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate to,
            @RequestParam(required = false) Long courtId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String payment,
            @RequestParam(defaultValue = "0") int page) {
        return service.list(search, from, to, courtId, status, payment, page);
    }
}
