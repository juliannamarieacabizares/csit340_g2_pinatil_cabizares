package com.cituccs.sims.entity;

import jakarta.persistence.*;
import java.time.*;

@Entity
@Table(name = "court_closures")
public class CourtClosure {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "closure_id")
    private Long closureId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "court_id", nullable = false)
    private Court court;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(nullable = false, length = 255)
    private String reason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    public Long getClosureId() {
        return closureId;
    }

    public Court getCourt() {
        return court;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public String getReason() {
        return reason;
    }

    public void setCourt(Court v) {
        court = v;
    }

    public void setStartDate(LocalDate v) {
        startDate = v;
    }

    public void setEndDate(LocalDate v) {
        endDate = v;
    }

    public void setReason(String v) {
        reason = v;
    }

    @PrePersist
    void stamp() {
        createdAt = LocalDateTime.now(com.cituccs.sims.policy.BookingExpirationPolicy.ZONE);
    }
}
