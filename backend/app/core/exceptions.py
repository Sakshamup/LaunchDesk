"""Domain and database exceptions for LaunchDesk."""


class LaunchDeskError(Exception):
    """Base exception for all LaunchDesk domain and persistence errors."""


class DatabaseError(LaunchDeskError):
    """Raised when an unexpected database error occurs."""


class ValidationError(LaunchDeskError):
    """Raised when input data fails validation rules."""


class CampaignNotFoundError(LaunchDeskError):
    """Raised when a requested campaign cannot be found."""


class DuplicateSlugError(LaunchDeskError):
    """Raised when attempting to use a public_slug that already exists."""


class InvalidStatusTransitionError(LaunchDeskError):
    """Raised when a campaign status transition is not allowed."""
