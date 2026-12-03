class ServiceError(Exception):
    status_code = 400
    detail = "Request failed"

    def __init__(self, detail: str | None = None):
        super().__init__(detail or self.detail)
        self.detail = detail or self.detail


class ProviderError(ServiceError):
    status_code = 502
    detail = "Nusuk integration error"


class ProviderNotConfigured(ProviderError):
    status_code = 503
    detail = "Authorized Nusuk integration is not configured"


class SessionExpired(ServiceError):
    status_code = 409
    detail = "Nusuk session expired. Sign in again with a new OTP"


class SlotUnavailable(ServiceError):
    status_code = 409
    detail = "Slot is no longer available"


class InvalidOtp(ServiceError):
    status_code = 400
    detail = "Invalid or expired OTP"


class OtpResendCooldown(ServiceError):
    status_code = 429
    detail = "انتظر قبل طلب رمز تحقق جديد."


class NotFound(ServiceError):
    status_code = 404
    detail = "Not found"
