package com.cituccs.sims.config;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import com.cituccs.sims.entity.*;
import com.cituccs.sims.repository.UserRepository;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class AuthInterceptorSecurityTest {
    final UserRepository users = mock(UserRepository.class);
    final AuthInterceptor interceptor = new AuthInterceptor(users);

    MockHttpServletRequest request(String method, String path) {
        return new MockHttpServletRequest(method, path);
    }

    boolean check(MockHttpServletRequest r) {
        return interceptor.preHandle(r, new MockHttpServletResponse(), new Object());
    }

    void denied(int status, MockHttpServletRequest r) {
        assertEquals(
                status,
                assertThrows(ResponseStatusException.class, () -> check(r))
                        .getStatusCode()
                        .value());
    }

    MockHttpServletRequest signed(String path, Object id) {
        var r = request("GET", path);
        r.getSession().setAttribute(AuthInterceptor.USER_ID_ATTRIBUTE, id);
        return r;
    }

    @Test
    void publicCourts() {
        assertTrue(check(request("GET", "/api/player/courts")));
    }

    @Test
    void publicSchedule() {
        assertTrue(check(request("GET", "/api/player/schedule-all")));
    }

    @Test
    void publicReadDoesNotAllowWrite() {
        denied(401, request("POST", "/api/player/courts"));
    }

    @Test
    void protectedWithoutSession() {
        denied(401, request("GET", "/api/bookings/my-bookings"));
    }

    @Test
    void wrongSessionAttributeType() {
        denied(401, signed("/api/bookings/my-bookings", "1"));
    }

    @Test
    void emptySession() {
        var r = request("GET", "/api/bookings/my-bookings");
        r.getSession();
        denied(401, r);
    }

    @Test
    void authenticatedIdentityPropagated() {
        var r = signed("/api/bookings/my-bookings", 1L);
        assertTrue(check(r));
        assertEquals(1L, r.getAttribute(AuthInterceptor.USER_ID_ATTRIBUTE));
    }

    @Test
    void playerDeniedAdmin() {
        when(users.findById(1L)).thenReturn(Optional.of(new User()));
        denied(403, signed("/api/admin/payments", 1L));
    }

    @Test
    void missingAdminAccountDenied() {
        when(users.findById(1L)).thenReturn(Optional.empty());
        denied(401, signed("/api/admin/payments", 1L));
    }

    @Test
    void adminAllowed() {
        User u = new User();
        u.setRole(Role.ADMIN);
        when(users.findById(1L)).thenReturn(Optional.of(u));
        assertTrue(check(signed("/api/admin/payments", 1L)));
    }
}
