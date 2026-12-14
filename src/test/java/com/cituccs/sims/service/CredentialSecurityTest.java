package com.cituccs.sims.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Optional;
import com.cituccs.sims.entity.User;
import com.cituccs.sims.repository.*;
import com.cituccs.sims.web.AuthModels;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.mockito.ArgumentCaptor;

class CredentialSecurityTest {
    final UserRepository users = mock(UserRepository.class);
    final PasswordResetTokenRepository tokens = mock(PasswordResetTokenRepository.class);
    final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);

    @SuppressWarnings("unchecked")
    final ObjectProvider<JavaMailSender> mail = mock(ObjectProvider.class);

    final AuthService auth =
            new AuthService(users, tokens, encoder, mail, "http://localhost", "test@example.test");
    final UserService registration = new UserService(users, encoder);

    @Test
    void registrationHashesPassword() {
        when(users.findByEmailIgnoreCase("test@example.test")).thenReturn(Optional.empty());
        when(users.save(any(User.class))).thenAnswer(i -> i.getArgument(0));
        registration.registerUser(
                new AuthModels.RegisterRequest("Test", "test@example.test", "TestPassword123"));
        var captor = ArgumentCaptor.forClass(User.class);
        verify(users).save(captor.capture());
        assertNotEquals("TestPassword123", captor.getValue().getPassword());
        assertTrue(encoder.matches("TestPassword123", captor.getValue().getPassword()));
    }

    @Test
    void correctPasswordAccepted() {
        User u = new User("Test", "test@example.test", encoder.encode("TestPassword123"));
        when(users.findByEmailIgnoreCase("test@example.test")).thenReturn(Optional.of(u));
        assertEquals(
                "test@example.test",
                auth.authenticate("test@example.test", "TestPassword123").email());
    }

    @Test
    void wrongPasswordRejected() {
        User u = new User("Test", "test@example.test", encoder.encode("TestPassword123"));
        when(users.findByEmailIgnoreCase("test@example.test")).thenReturn(Optional.of(u));
        assertEquals(
                401,
                assertThrows(
                                ResponseStatusException.class,
                                () -> auth.authenticate("test@example.test", "wrong"))
                        .getStatusCode()
                        .value());
        verify(users, never()).save(any());
    }

    @Test
    void unknownEmailRejected() {
        when(users.findByEmailIgnoreCase("test@example.test")).thenReturn(Optional.empty());
        assertEquals(
                401,
                assertThrows(
                                ResponseStatusException.class,
                                () -> auth.authenticate("test@example.test", "wrong"))
                        .getStatusCode()
                        .value());
    }

    @Test
    void invalidResetTokenRejected() {
        when(tokens.findByTokenHashAndExpiresAtAfter(anyString(), any()))
                .thenReturn(Optional.empty());
        assertEquals(
                400,
                assertThrows(
                                ResponseStatusException.class,
                                () -> auth.completePasswordReset("invalid", "TestPassword123"))
                        .getStatusCode()
                        .value());
        verifyNoInteractions(users);
    }
}
