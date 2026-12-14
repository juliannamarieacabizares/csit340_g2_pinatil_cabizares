package com.cituccs.sims.integration;

import com.cituccs.sims.AppApplication;
import com.cituccs.sims.service.*;
import com.cituccs.sims.web.PlayerBookingModels.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.WebApplicationType;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import javax.sql.DataSource;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named = "CAMPUDINKS_TEST_PASSWORD", matches = ".+")
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class PostgresTransactionTest {
    private ConfigurableApplicationContext ctx;
    private JdbcTemplate db;
    private PlayerBookingService bookings;
    private PlayerPaymentService payments;
    private AdminPaymentService adminPayments;
    private BookingCancellationService cancellations;
    private Long a, b, gear, admin;
    private final String marker = "IT-" + UUID.randomUUID();
    private final LocalDate date = LocalDate.now(ZoneId.of("Asia/Manila")).plusDays(14);

    @BeforeAll
    void start() {
        ctx =
                new SpringApplicationBuilder(
                                AppApplication.class,
                                LocalDatabaseSmokeTest.LocalOnlyDataSource.class)
                        .web(WebApplicationType.SERVLET)
                        .run(
                                "--spring.config.location=classpath:campudinks-integration.properties",
                                "--server.port=0",
                                "--spring.jpa.hibernate.ddl-auto=validate",
                                "--spring.sql.init.mode=never",
                                "--spring.mail.host=127.0.0.1",
                                "--spring.mail.port=1",
                                "--spring.mail.test-connection=false");
        db = new JdbcTemplate(ctx.getBean(DataSource.class));
        bookings = ctx.getBean(PlayerBookingService.class);
        payments = ctx.getBean(PlayerPaymentService.class);
        adminPayments = ctx.getBean(AdminPaymentService.class);
        cancellations = ctx.getBean(BookingCancellationService.class);
        assertEquals(
                1L,
                count(
                        "SELECT count(*) FROM time_slots WHERE start_time=TIME '10:00' AND"
                                + " end_time=TIME '11:00' AND is_active=true"),
                "Expected one active 10:00–11:00 fixture slot");
        assertEquals(
                1L,
                count(
                        "SELECT count(*) FROM facility_hours WHERE day_of_week=? AND is_open=true"
                                + " AND opening_time<=TIME '10:00' AND closing_time>=TIME '11:00'",
                        date.getDayOfWeek().name()),
                "Expected facility open for fixture slot");
        a = court("A");
        b = court("B");
        gear =
                db.queryForObject(
                        "INSERT INTO"
                            + " equipment(equipment_name,equipment_status,created_at,rental_fee,total_quantity)"
                            + " VALUES (?,'ACTIVE',localtimestamp,50,2) RETURNING equipment_id",
                        Long.class,
                        marker);
        admin =
                db.queryForObject(
                        "INSERT INTO users(email,name,password,role) VALUES (?,?,?,'ADMIN')"
                                + " RETURNING id",
                        Long.class,
                        marker + "@example.invalid",
                        marker,
                        "not-a-login-credential");
    }

    private Long court(String suffix) {
        return db.queryForObject(
                "INSERT INTO courts(court_name,court_status,created_at,hourly_rate) VALUES"
                        + " (?,'ACTIVE',localtimestamp,300) RETURNING court_id",
                Long.class,
                marker + suffix);
    }

    private long count(String sql, Object... args) {
        return db.queryForObject(sql, Long.class, args);
    }

    private GuestBookingCreated book(Long court, int qty) {
        return bookings.createGuestBooking(
                new GuestBookingRequest(
                        court,
                        date.toString(),
                        "10:00",
                        1,
                        qty == 0 ? List.of() : List.of(new EquipmentLine(gear, qty)),
                        marker,
                        marker + "@example.invalid",
                        "09123456789"));
    }

    private String ref() {
        return Long.toString(ThreadLocalRandom.current().nextLong(100000000000L, 999999999999L));
    }

    private void submit(GuestBookingCreated g, String ref) {
        payments.submitGuestReference(g.bookingId(), g.guestAccessToken(), ref);
    }

    private Long payment(GuestBookingCreated g) {
        return db.queryForObject(
                "SELECT payment_id FROM payments WHERE booking_id=?", Long.class, g.bookingId());
    }

    private String status(String table, String column, String key, Long id) {
        return db.queryForObject(
                "SELECT " + column + " FROM " + table + " WHERE " + key + "=?", String.class, id);
    }

    private int outcome(Runnable action) {
        try {
            action.run();
            return 200;
        } catch (ResponseStatusException e) {
            return e.getStatusCode().value();
        }
    }

    private List<Integer> race(Runnable first, Runnable second) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2), go = new CountDownLatch(1);
        try {
            Callable<Integer> x =
                    () -> {
                        ready.countDown();
                        if (!go.await(10, TimeUnit.SECONDS))
                            throw new IllegalStateException("Start timeout");
                        return outcome(first);
                    };
            Callable<Integer> y =
                    () -> {
                        ready.countDown();
                        if (!go.await(10, TimeUnit.SECONDS))
                            throw new IllegalStateException("Start timeout");
                        return outcome(second);
                    };
            Future<Integer> f = pool.submit(x), g = pool.submit(y);
            assertTrue(ready.await(10, TimeUnit.SECONDS));
            go.countDown();
            return List.of(f.get(30, TimeUnit.SECONDS), g.get(30, TimeUnit.SECONDS));
        } finally {
            go.countDown();
            pool.shutdownNow();
            assertTrue(pool.awaitTermination(35, TimeUnit.SECONDS), "Workers still active");
        }
    }

    private void oneWinner(List<Integer> results) {
        assertEquals(List.of(200, 409), results.stream().sorted().toList());
    }

    @AfterEach
    void cleanBookings() {
        if (db == null || a == null || b == null) return;
        for (String table : List.of("booking_cancellations", "payments", "booking_equipment"))
            db.update(
                    "DELETE FROM "
                            + table
                            + " WHERE booking_id IN (SELECT booking_id FROM bookings WHERE court_id"
                            + " IN (?,?))",
                    a,
                    b);
        db.update("DELETE FROM bookings WHERE court_id IN (?,?)", a, b);
    }

    @AfterAll
    void stop() {
        try {
            if (db != null) {
                cleanBookings();
                if (gear != null) db.update("DELETE FROM equipment WHERE equipment_id=?", gear);
                if (a != null) db.update("DELETE FROM courts WHERE court_id=?", a);
                if (b != null) db.update("DELETE FROM courts WHERE court_id=?", b);
                if (admin != null) db.update("DELETE FROM users WHERE id=?", admin);
            }
        } finally {
            if (ctx != null) ctx.close();
        }
    }

    @Test
    void concurrentCourtReservations() throws Exception {
        oneWinner(race(() -> book(a, 0), () -> book(a, 0)));
        assertEquals(1L, count("SELECT count(*) FROM bookings WHERE court_id=?", a));
    }

    @Test
    void concurrentEquipmentAcrossCourts() throws Exception {
        oneWinner(race(() -> book(a, 2), () -> book(b, 2)));
        assertEquals(
                2L,
                count(
                        "SELECT coalesce(sum(quantity),0) FROM booking_equipment WHERE"
                                + " equipment_id=?",
                        gear));
        assertEquals(1L, count("SELECT count(*) FROM bookings WHERE court_id IN (?,?)", a, b));
    }

    @Test
    void duplicateReferenceAcrossBookings() throws Exception {
        var x = book(a, 0);
        var y = book(b, 0);
        String r = ref();
        oneWinner(race(() -> submit(x, r), () -> submit(y, r)));
        assertEquals(1L, count("SELECT count(*) FROM payments WHERE transaction_reference=?", r));
    }

    @Test
    void expiredBookingReleasesCourtAndRejectsPayment() {
        var x = book(a, 0);
        db.update(
                "UPDATE bookings SET expires_at=? WHERE booking_id=?",
                LocalDateTime.now(ZoneId.of("Asia/Manila")).minusMinutes(1),
                x.bookingId());
        assertTrue(payments.getGuestDetails(x.bookingId(), x.guestAccessToken()).expired());
        assertEquals(409, outcome(() -> submit(x, ref())));
        var y = book(a, 0);
        assertNotEquals(x.bookingId(), y.bookingId());
    }

    @Test
    void paymentSubmissionVersusFacilityCancellation() throws Exception {
        var x = book(a, 0);
        String r = ref();
        oneWinner(
                race(
                        () -> submit(x, r),
                        () ->
                                cancellations.cancelByFacility(
                                        x.bookingId(), admin, "Integration test")));
        String s = status("bookings", "booking_status", "booking_id", x.bookingId());
        if ("CANCELLED".equals(s)) {
            assertEquals(
                    0L, count("SELECT count(*) FROM payments WHERE booking_id=?", x.bookingId()));
            assertEquals(
                    1L,
                    count(
                            "SELECT count(*) FROM booking_cancellations WHERE booking_id=? AND"
                                    + " cancellation_status='APPROVED'",
                            x.bookingId()));
        } else {
            assertEquals("PENDING", s);
            assertEquals(
                    1L,
                    count(
                            "SELECT count(*) FROM payments WHERE booking_id=? AND"
                                    + " payment_status='SUBMITTED'",
                            x.bookingId()));
            assertEquals(
                    0L,
                    count(
                            "SELECT count(*) FROM booking_cancellations WHERE booking_id=?",
                            x.bookingId()));
        }
    }

    @Test
    void concurrentRefundCompletion() throws Exception {
        var x = book(a, 0);
        submit(x, ref());
        Long p = payment(x);
        adminPayments.confirmPayment(p, admin);
        cancellations.cancelByFacility(x.bookingId(), admin, "Integration test");
        oneWinner(
                race(
                        () -> adminPayments.completeRefund(p, admin),
                        () -> adminPayments.completeRefund(p, admin)));
        assertEquals("REFUNDED", status("payments", "payment_status", "payment_id", p));
        assertEquals(
                1L,
                count(
                        "SELECT count(*) FROM payments WHERE payment_id=? AND refunded_by=? AND"
                                + " refunded_at IS NOT NULL",
                        p,
                        admin));
    }

    @Test
    void insufficientStockLeavesNoPartialRecords() {
        assertEquals(409, outcome(() -> book(a, 3)));
        assertEquals(0L, count("SELECT count(*) FROM bookings WHERE court_id=?", a));
        assertEquals(
                0L, count("SELECT count(*) FROM booking_equipment WHERE equipment_id=?", gear));
    }
}
