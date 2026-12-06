"""Pydantic schemas for authentication endpoints."""

from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UserRegisterRequest(BaseModel):
    """Payload required to register a new user account."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=72)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        """Trim surrounding spaces and ensure the name is not blank."""
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        """Normalize email addresses to lowercase for consistent lookup."""
        return str(value).strip().lower()

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        """Ensure the password is non-blank and fits within bcrypt's 72-byte limit."""
        if not value.strip():
            raise ValueError("Password cannot be blank.")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must not exceed 72 bytes.")
        return value


class UserLoginRequest(BaseModel):
    """Payload required to sign in with email and password."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=72)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        """Normalize email addresses to lowercase for consistent lookup."""
        return str(value).strip().lower()


class UserResponse(BaseModel):
    """Public user representation returned by the API (excludes password hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: EmailStr
    created_at: datetime


class RegisterResponse(BaseModel):
    """Response returned after creating a user account."""

    message: str
    user: UserResponse


class TokenResponse(BaseModel):
    """JWT access token and user metadata returned upon login."""

    access_token: str
    token_type: str = "bearer"
    user: UserResponse
