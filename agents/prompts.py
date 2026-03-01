"""
Shared prompt constants for BrowserUse agents.
"""

SPEED_PROMPT = (
    "Be extremely concise. Get to the goal as fast as possible. "
    "Use multi-action sequences whenever possible to reduce steps."
)

NO_MEMORY_OUTPUT = (
    "CRITICAL: Do NOT type, enter, or output any stored memory, profile data, "
    "preference facts (e.g. price preference, dietary, saved location), or user metadata "
    "into any input field, search box, or address field. Use ONLY the exact values "
    "provided in this task: location, cuisine, address, restaurant name, etc."
)
