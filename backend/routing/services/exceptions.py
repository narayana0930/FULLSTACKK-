class ServiceError(Exception):
    """Base domain exception with HTTP status and safe user-facing message."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class ValidationServiceError(ServiceError):
    def __init__(self, message: str):
        super().__init__(message, status_code=400)


class GeocodingError(ServiceError):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message, status_code=status_code)


class RoutingServiceError(ServiceError):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message, status_code=status_code)


class WeatherServiceError(ServiceError):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message, status_code=status_code)
