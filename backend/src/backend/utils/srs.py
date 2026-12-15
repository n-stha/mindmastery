AGAIN_MINUTES = 1
MAX_MINUTES = 60 * 24 * 365
MULTIPLIERS = {2: 1.2, 3: 2.5, 4: 4.0}
MIN_MINUTES = {2: 10, 3: 24 * 60, 4: 4 * 24 * 60}


def next_interval(current_minutes: int, rating: int) -> int:
    """Return the next review interval in minutes for a 1 to 4 rating."""
    if rating == 1:
        return AGAIN_MINUTES
    scaled = round(current_minutes * MULTIPLIERS[rating])
    return min(max(scaled, MIN_MINUTES[rating]), MAX_MINUTES)