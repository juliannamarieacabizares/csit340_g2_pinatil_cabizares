package com.cituccs.sims.controller;

import com.cituccs.sims.config.AuthInterceptor;
import com.cituccs.sims.service.AdminCashService;
import com.cituccs.sims.web.PlayerBookingModels.GuestBookingRequest;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/admin/bookings")
public class AdminCashController {
    private final AdminCashService service;

    public AdminCashController(AdminCashService service) {
        this.service = service;
    }

    public record WalkIn(GuestBookingRequest booking, BigDecimal expectedAmount) {}

    public record Cash(BigDecimal expectedAmount) {}

    // DEMO 1: Diri madawat ang booking details ug cash amount gikan sa browser. I-pass dayon sa
    // frontend.
    @PostMapping("/walk-in")
    public AdminCashService.Receipt walkIn(HttpServletRequest r, @RequestBody WalkIn body) {
        return service.walkIn(admin(r), body.booking(), body.expectedAmount());
    }

    @PostMapping("/{id}/cash")
    public AdminCashService.Receipt cash(
            HttpServletRequest r, @PathVariable Long id, @RequestBody Cash body) {
        return service.cash(admin(r), id, body.expectedAmount());
    }

    private Long admin(HttpServletRequest r) {
        Object id = r.getAttribute(AuthInterceptor.USER_ID_ATTRIBUTE);
        if (id instanceof Long value) return value;
        throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Login required.");
    }
}
