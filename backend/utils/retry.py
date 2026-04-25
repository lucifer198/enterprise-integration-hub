"""
utils/retry.py — Exponential backoff retry decorator for async functions.
Used by all integration modules to handle transient API failures gracefully.
"""

import asyncio
import logging
from functools import wraps
from typing import Callable, Type

logger = logging.getLogger("integration_hub.retry")


def async_retry(
    max_attempts: int = 3,
    delay: float = 2.0,
    backoff: float = 2.0,
    exceptions: tuple[Type[Exception], ...] = (Exception,),
    service_name: str = "API",
):
    """
    Decorator that retries an async function on failure with exponential backoff.

    Args:
        max_attempts: Total number of tries (including first attempt)
        delay: Initial wait between retries in seconds
        backoff: Multiplier applied to delay after each retry
        exceptions: Exception types that trigger a retry
        service_name: Used in log messages for clarity
    """
    def decorator(func: Callable):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            current_delay = delay
            last_exception = None

            for attempt in range(1, max_attempts + 1):
                try:
                    return await func(*args, **kwargs)
                except exceptions as exc:
                    last_exception = exc
                    if attempt < max_attempts:
                        logger.warning(
                            f"[{service_name}] Attempt {attempt}/{max_attempts} failed: {exc}. "
                            f"Retrying in {current_delay:.1f}s..."
                        )
                        await asyncio.sleep(current_delay)
                        current_delay *= backoff
                    else:
                        logger.error(
                            f"[{service_name}] All {max_attempts} attempts exhausted. "
                            f"Final error: {exc}"
                        )

            # Surface a descriptive error so the orchestrator can log WHY it failed
            raise RuntimeError(
                f"{service_name} failed after {max_attempts} attempts. "
                f"Last error: {last_exception}"
            )

        return wrapper
    return decorator
