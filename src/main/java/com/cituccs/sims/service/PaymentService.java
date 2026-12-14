package com.cituccs.sims.service;

import com.cituccs.sims.entity.Payment;
import com.cituccs.sims.repository.PaymentRepository;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;

    public PaymentService(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    public List<Payment> getAllPayments() {
        return paymentRepository.findAll();
    }

    public Payment getPaymentById(Long id) {
        return paymentRepository
                .findById(id)
                .orElseThrow(() -> new RuntimeException("Payment not found"));
    }

    public Payment savePayment(Payment payment) {
        return paymentRepository.save(payment);
    }

    public void deletePayment(Long id) {
        paymentRepository.deleteById(id);
    }

    public Payment getLatestPayment(Long bookingId) {
        List<Payment> payments =
                paymentRepository.findByBookingBookingIdOrderByPaymentIdDesc(bookingId);
        return payments.isEmpty() ? null : payments.get(0);
    }
}
