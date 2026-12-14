package com.cituccs.sims.controller;

import com.cituccs.sims.service.WeeklyReportService;
import org.springframework.web.bind.annotation.*;
import org.springframework.format.annotation.DateTimeFormat;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/admin/reports")
public class WeeklyReportController {
    private final WeeklyReportService service;

    public WeeklyReportController(WeeklyReportService service) {
        this.service = service;
    }

    @GetMapping("/weekly")
    public WeeklyReportService.Report weekly(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                    LocalDate date) {
        return service.weekly(date);
    }
}
