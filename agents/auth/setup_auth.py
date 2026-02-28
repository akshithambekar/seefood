"""
Auth Setup — extract login state from your real Chrome and save it for all agents.

HOW IT WORKS
------------
1. Lists your local Chrome profiles (reads Local State with explicit UTF-8).
2. Attaches to that profile (your real Chrome, with real cookies).
3. Opens each platform in sequence so you can verify you're already logged in
   (or log in now if not).
4. Exports the combined cookie/localStorage snapshot to auth/auth_state.json.
5. All agents will automatically load that file on every future run.

REQUIREMENTS
------------
- Chrome must be fully closed before running this script (BrowserUse needs
  exclusive access to the profile). If Chrome is open you'll see a lock error —
  just close it and retry.

USAGE
-----
    python agents/auth/setup_auth.py
    python agents/auth/setup_auth.py --profile "Profile 1"
    python agents/auth/setup_auth.py --platforms doordash yelp
"""

import asyncio
import json
from pathlib import Path
from dotenv import load_dotenv
from browser_use import Browser

load_dotenv()

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"

PLATFORMS = {
    "doordash": "https://www.doordash.com/consumer/login/",
    "grubhub":  "https://www.grubhub.com/login",
    "ubereats": "https://www.ubereats.com/",
    "google":   "https://accounts.google.com/",
    "yelp":     "https://www.yelp.com/login",
}

# Chrome user data directories per platform
CHROME_USER_DATA = {
    "win32":  Path.home() / "AppData" / "Local" / "Google" / "Chrome" / "User Data",
    "darwin": Path.home() / "Library" / "Application Support" / "Google" / "Chrome",
    "linux":  Path.home() / ".config" / "google-chrome",
}


def list_chrome_profiles() -> list[str]:
    """
    Read Chrome's Local State file with explicit UTF-8 encoding.
    Works on Windows regardless of system locale (fixes GBK decode error).
    """
    import sys
    user_data = CHROME_USER_DATA.get(sys.platform, CHROME_USER_DATA["linux"])
    local_state_path = user_data / "Local State"

    if not local_state_path.exists():
        return []

    try:
        with open(local_state_path, encoding="utf-8") as f:
            state = json.load(f)
        profiles = state.get("profile", {}).get("info_cache", {})
        return list(profiles.keys())
    except Exception as e:
        print(f"[warn] Could not read Chrome profiles: {e}")
        return []


async def setup_auth(profile_directory: str | None, platforms: list[str]):
    print("\n=== BrowserUse Auth Setup ===\n")

    # --- list profiles ---
    profiles = list_chrome_profiles()
    if profiles:
        print("Available Chrome profiles:")
        for i, p in enumerate(profiles):
            print(f"  [{i}] {p}")
        print()
    else:
        print("No Chrome profiles found — will use default profile.\n")

    # --- attach to Chrome ---
    if profile_directory:
        print(f"Using profile: {profile_directory}")
        browser = Browser.from_system_chrome(profile_directory=profile_directory)
    else:
        browser = Browser.from_system_chrome()
        print("Using default Chrome profile.")

    await browser.start()

    # --- visit each platform ---
    for name in platforms:
        url = PLATFORMS[name]
        print(f"\n--- {name.upper()} ---")
        print(f"Opening {url}")
        await browser.navigate_to(url)
        input(f"Press ENTER when you are logged into {name.upper()} and ready to continue... ")

    # --- export state ---
    print(f"\nExporting auth state to: {AUTH_STATE_PATH}")
    await browser.export_storage_state(str(AUTH_STATE_PATH))
    await browser.stop()

    print(f"\nDone. Auth state saved to:\n  {AUTH_STATE_PATH}")
    print("All agents will now use this session automatically.")
    print("Re-run this script whenever your sessions expire.\n")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Export Chrome login state for all agents")
    parser.add_argument(
        "--profile",
        default=None,
        help='Chrome profile directory name, e.g. "Default" or "Profile 1"',
    )
    parser.add_argument(
        "--platforms",
        nargs="+",
        default=list(PLATFORMS.keys()),
        choices=list(PLATFORMS.keys()),
        help="Which platforms to authenticate (default: all)",
    )
    args = parser.parse_args()

    asyncio.run(setup_auth(profile_directory=args.profile, platforms=args.platforms))
