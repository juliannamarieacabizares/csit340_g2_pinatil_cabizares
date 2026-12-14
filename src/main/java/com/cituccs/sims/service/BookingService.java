package com.cituccs.sims.service;

import com.cituccs.sims.entity.Booking;
import com.cituccs.sims.repository.BookingRepository;

import org.springframework.stereotype.Service;

import java.util.List;

// NOTE: the single-time-slot booking creation that used to live here
// (createBooking, getAvailableTimeSlots, getActiveCourt, getFacilityHours)
// was removed. Booking creation now goes through PlayerBookingService,
// which supports 1-3 hours, multiple courts, and optional gear. This
// service is kept for the simple read/write operations that the player's
// "My Bookings" page and admin tools still use.
@Service
public class BookingService {

    private final BookingRepository bookingRepository;

    public BookingService(BookingRepository bookingRepository) {
        this.bookingRepository = bookingRepository;
    }

    public List<Booking> getAllBookings() {
        return bookingRepository.findAll();
    }

    public List<Booking> getBookingsByUser(Long userId) {
        return bookingRepository.findByUser_IdOrderByCreatedAtDesc(userId);
    }

    public Booking getBookingById(Long id) {
        return bookingRepository
                .findById(id)
                .orElseThrow(() -> new RuntimeException("Booking not found"));
    }

    public Booking saveBooking(Booking booking) {
        return bookingRepository.save(booking);
    }

    public void deleteBooking(Long id) {
        bookingRepository.deleteById(id);
    }
}
