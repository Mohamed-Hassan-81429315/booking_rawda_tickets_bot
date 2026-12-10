import unicodedata
from pydantic import BaseModel, EmailStr, Field, field_validator


class Credentials(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)


class RegisterIn(Credentials):
    full_name: str | None = Field(default=None, min_length=2, max_length=100)


class GuestSessionIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        normalized = value.strip()
        if len(normalized) < 2:
            raise ValueError("Full name must contain at least two characters")
        return normalized


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str | None = None
    is_verified: bool = True
    is_active: bool = True

    model_config = {"from_attributes": True}


class VerifyCredentialsIn(BaseModel):
    passport_number: str = Field(pattern=r"^[A-Za-z0-9]{5,20}$")
    visa_number: str = Field(pattern=r"^[A-Za-z0-9/-]{4,25}$")
    full_name: str = Field(max_length=100)
    country: str = Field(pattern=r"^[A-Za-z]{2}$")

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        letters = sum(unicodedata.category(c).startswith("L") for c in v)
        ok = all(unicodedata.category(c)[0] in "LM" or c.isspace() or c in ".'’-" for c in v)
        if letters < 2 or not ok:
            raise ValueError("invalid name")
        return v


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    email: EmailStr
    otp: str = Field(pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=72)


class MessageOut(BaseModel):
    detail: str
