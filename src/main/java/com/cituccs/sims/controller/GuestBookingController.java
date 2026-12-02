
package com.cituccs.sims.controller;

import com.cituccs.sims.service.PlayerBookingService;
import com.cituccs.sims.web.PlayerBookingModels.BookingOptions;
import com.cituccs.sims.web.PlayerBookingModels.GuestBookingCreated;
import com.cituccs.sims.web.PlayerBookingModels.GuestBookingRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/guest/bookings")
public class GuestBookingController {

    private final PlayerBookingService bookingService;

    public GuestBookingController(PlayerBookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/options")
    public BookingOptions bookingOptions(
            @RequestParam Long courtId,
            @RequestParam String date,
            @RequestParam String startTime,
            @RequestParam(defaultValue = "1") int hours) {

        return bookingService.getOptions(courtId, date, startTime, hours);
    }

    @PostMapping
    public ResponseEntity<GuestBookingCreated> createGuestBooking(
            @RequestBody GuestBookingRequest request) {

        GuestBookingCreated created = bookingService.createGuestBooking(request);

        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
