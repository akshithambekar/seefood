"""
Shared Pydantic schema for all restaurant platform agents.
Every agent returns a PlatformResults object serialisable to JSON.
"""

from __future__ import annotations
from typing import Optional
from pydantic import BaseModel


class MenuItem(BaseModel):
    name: str
    price: Optional[str] = None        # e.g. "$12.99", "£8.50"
    description: Optional[str] = None  # short description or highlight from the listing


class Restaurant(BaseModel):
    name: str
    rating: Optional[float] = None          # e.g. 4.5  (out of 5)
    review_count: Optional[int] = None      # total number of reviews
    price_range: Optional[str] = None       # "$" | "$$" | "$$$" | "$$$$"
    cuisine: Optional[str] = None           # e.g. "Japanese", "Pizza", "Mexican"
    delivery_time_minutes: Optional[int] = None   # estimated delivery in minutes
    delivery_fee: Optional[str] = None      # e.g. "$1.99", "Free", "$0"
    address: Optional[str] = None           # street address or neighbourhood
    badges: list[str] = []                  # e.g. ["Top Rated", "Popular", "$0 delivery"]
    top_items: list[MenuItem] = []          # notable / featured menu items


class PlatformResults(BaseModel):
    platform: str           # "doordash" | "grubhub" | "ubereats" | "google" | "yelp" | "general"
    location: str           # as supplied by the caller
    cuisine_searched: str   # as supplied by the caller
    restaurants: list[Restaurant]
