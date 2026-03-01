"""
Check whether the user is logged into a delivery platform by inspecting
the cookies in auth_state.json (produced by setup_auth.py).

Usage:
    python check_platform_auth.py --platform doordash
Output:
    { "platform": "doordash", "logged_in": true }
"""

import argparse
import json
from pathlib import Path

AUTH_STATE_PATH = Path(__file__).parent / "auth_state.json"

PLATFORM_DOMAINS = {
    "doordash": "doordash.com",
    "ubereats":  "ubereats.com",
    "grubhub":   "grubhub.com",
}


def is_logged_in(platform: str) -> bool:
    domain = PLATFORM_DOMAINS.get(platform.lower())
    if not domain:
        return False

    if not AUTH_STATE_PATH.exists():
        return False

    try:
        with open(AUTH_STATE_PATH, encoding="utf-8") as f:
            state = json.load(f)
    except Exception:
        return False

    cookies = state.get("cookies", [])
    return any(domain in cookie.get("domain", "") for cookie in cookies)


def main():
    parser = argparse.ArgumentParser(description="Check delivery platform auth state")
    parser.add_argument("--platform", required=True, choices=list(PLATFORM_DOMAINS.keys()))
    args = parser.parse_args()

    logged_in = is_logged_in(args.platform)
    print(json.dumps({"platform": args.platform, "logged_in": logged_in}))


if __name__ == "__main__":
    main()
