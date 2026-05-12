"""Supabase client factory.

The backend uses the *service role* key, not the anon key - it needs to
write events on behalf of any tenant. Row Level Security policies in the
database (see ``supabase/migrations``) act as the second line of
defense; this client trusts the JWT validation performed in the auth
middleware before any query reaches Supabase.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Optional

from supabase import Client, create_client

from .config import get_settings


@lru_cache(maxsize=1)
def get_supabase() -> Optional[Client]:
    """Return a cached service-role Supabase client.

    Returns ``None`` when credentials are missing (used in tests).
    """

    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
