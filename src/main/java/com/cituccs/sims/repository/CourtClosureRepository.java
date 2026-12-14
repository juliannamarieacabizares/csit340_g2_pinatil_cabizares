package com.cituccs.sims.repository;

import com.cituccs.sims.entity.CourtClosure;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.time.LocalDate;
import java.util.*;

public interface CourtClosureRepository extends JpaRepository<CourtClosure, Long> {
    @Query(
            "select c from CourtClosure c where c.court.courtId=:court and c.startDate<=:end and"
                    + " c.endDate>=:start")
    List<CourtClosure> overlapping(
            @Param("court") Long court,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end);

    @Query(
            "select c.court.courtId from CourtClosure c where c.startDate<=:date and"
                    + " c.endDate>=:date")
    List<Long> closedCourts(@Param("date") LocalDate date);

    List<CourtClosure> findAllByOrderByStartDateAscClosureIdAsc();
}
