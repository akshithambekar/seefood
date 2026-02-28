"""
Shared browser factory used by all agents.

If auth/auth_state.json exists (created by setup_auth.py), the browser will
load those cookies and localStorage, giving the agent an authenticated session.
Otherwise it falls back to a clean guest session.
"""

from pathlib import Path
from browser_use import Browser

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"


def make_browser(headless: bool = False) -> Browser:
    """
    Return a Browser configured with saved auth state when available.

    Args:
        headless: Run without a visible window. Default False so you can
                  watch the agent work. Set True for background/CI runs.
    """
    if AUTH_STATE_PATH.exists():
        print(f"[auth] Loading session from {AUTH_STATE_PATH}")
        return Browser(headless=headless, storage_state=str(AUTH_STATE_PATH))

    print("[auth] No auth_state.json found — running as guest.")
    print("[auth] Run agents/auth/setup_auth.py to enable authenticated sessions.")
    return Browser(headless=headless)
