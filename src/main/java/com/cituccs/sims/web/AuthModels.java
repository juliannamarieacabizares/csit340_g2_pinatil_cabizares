package com.cituccs.sims.web;

public final class AuthModels {
    private AuthModels() {
    }

    public record RegisterRequest(String name, String email, String password) {
    }

    public record LoginRequest(String email, String password) {
    }

    public record PasswordResetRequest(String email) {
    }

    public record PasswordUpdateRequest(String token, String password) {
    }

    public record UpdateProfileRequest(String name, String email) {
    }

    public record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    public record UserResponse(Long id, String name, String email, String role) {
    }
}