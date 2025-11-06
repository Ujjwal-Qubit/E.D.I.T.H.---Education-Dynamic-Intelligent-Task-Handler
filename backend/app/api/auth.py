from fastapi import APIRouter, Request
from starlette.responses import RedirectResponse
from jose import jwt
import datetime
from authlib.integrations.starlette_client import OAuth
from pathlib import Path
from starlette.config import Config

# ----------------------------------------
# Setup
# ----------------------------------------

router = APIRouter()

# Load environment variables
env_path = Path(__file__).resolve().parents[2] / ".env"
config = Config(str(env_path))

GOOGLE_CLIENT_ID = config("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = config("GOOGLE_CLIENT_SECRET")
SECRET_KEY = config("SECRET_KEY")
ENABLE_GOOGLE_BIRTHDAY = (config("ENABLE_GOOGLE_BIRTHDAY", default="false") or "false").strip().lower() in ("1","true","yes","on")

# ----------------------------------------
# Google OAuth Setup
# ----------------------------------------

oauth = OAuth(config)
_scopes = ["openid", "email", "profile"]
if ENABLE_GOOGLE_BIRTHDAY:
    _scopes.append("https://www.googleapis.com/auth/user.birthday.read")
oauth.register(
    name='google',
    client_id=GOOGLE_CLIENT_ID,
    client_secret=GOOGLE_CLIENT_SECRET,
    server_metadata_url='https://accounts.google.com/.well-known/openid-configuration',
    client_kwargs={
        "scope": " ".join(_scopes),
        "access_type": "offline",
        "prompt": "consent",
    },
)

# ----------------------------------------
# Google Login
# ----------------------------------------

@router.get("/auth/google/login")
async def login_via_google(request: Request):
    """Redirect user to Google's OAuth 2.0 login page"""
    redirect_uri = "http://127.0.0.1:8000/api/auth/google/callback"
    return await oauth.google.authorize_redirect(request, redirect_uri)

# ----------------------------------------
# Google Callback
# ----------------------------------------

@router.get("/auth/google/callback")
async def google_callback(request: Request):
    """Handle Google's OAuth callback and generate local JWT"""
    try:
        # Exchange the authorization code for access token
        token = await oauth.google.authorize_access_token(request)
        print("🔹 TOKEN:", token)

        # Get user info (Authlib adds it automatically for Google)
        user_info = token.get("userinfo")
        if not user_info:
            resp = await oauth.google.get(
                "https://www.googleapis.com/oauth2/v2/userinfo", token=token
            )
            user_info = resp.json()

        # Try to fetch birthday via Google People API (best effort, optional)
        birthday_iso = None
        if ENABLE_GOOGLE_BIRTHDAY:
            try:
                people = await oauth.google.get(
                    "https://people.googleapis.com/v1/people/me",
                    params={"personFields": "birthdays"},
                    token=token,
                )
                pdata = people.json()
                bdays = (pdata or {}).get("birthdays") or []
                # Find a birthday with year if possible
                def _parse_bday(b):
                    d = (b or {}).get("date") or {}
                    y, m, day = d.get("year"), d.get("month"), d.get("day")
                    if y and m and day:
                        return f"{int(y):04d}-{int(m):02d}-{int(day):02d}"
                    return None
                for b in bdays:
                    candidate = _parse_bday(b)
                    if candidate:
                        birthday_iso = candidate
                        break
            except Exception:
                pass

        # Optionally store token in session for future revocation/logout
        try:
            request.session["oauth_token"] = token
        except Exception:
            pass

        # Create a JWT for your own app (valid for 12 hours)
        payload = {
            "sub": user_info["email"],
            "name": user_info.get("name"),
            "picture": user_info.get("picture"),
            "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=12),
        }

        jwt_token = jwt.encode(payload, SECRET_KEY, algorithm="HS256")

        # Persist or update profile on the server side keyed by email
        try:
            from pathlib import Path as _Path
            import json as _json

            base = _Path(__file__).resolve().parents[1]  # backend/app
            data_dir = base / "data"
            data_dir.mkdir(parents=True, exist_ok=True)
            profiles_path = data_dir / "profiles.json"
            try:
                store = _json.loads(profiles_path.read_text(encoding="utf-8")) if profiles_path.exists() else {}
            except Exception:
                store = {}

            email = user_info.get("email")
            name = user_info.get("name")
            picture = user_info.get("picture")
            if email:
                existing = store.get(email) or {}
                existing.setdefault("preferences", {"pomodoro_duration": 25, "break_duration": 5, "email_notifications": True, "dark_mode": True})
                existing.setdefault("streak", 0)
                existing.setdefault("totalStudyHours", 0)
                existing.setdefault("deepReasoningUsed", 0)
                existing.setdefault("deepReasoningLimit", 15)
                if name:
                    existing["name"] = name
                existing["email"] = email
                if picture:
                    # Use absolute remote picture URL for avatar
                    existing["avatar_url"] = picture
                if birthday_iso:
                    existing["birthday"] = birthday_iso
                store[email] = existing
                tmp = profiles_path.with_suffix(".tmp")
                tmp.write_text(_json.dumps(store, indent=2), encoding="utf-8")
                tmp.replace(profiles_path)
        except Exception:
            # Non-fatal; continue login flow
            pass

        # Redirect back to frontend with JWT in URL
        return RedirectResponse(url=f"http://localhost:5173/login?token={jwt_token}")

    except Exception as e:
        print("❌ Google callback error:", e)
        return {"error": "Google authentication failed", "details": str(e)}


# ----------------------------------------
# Logout
# ----------------------------------------

@router.get("/auth/logout")
async def logout(request: Request):
    """Clear session and redirect to frontend login page."""
    try:
        # Try to revoke Google token (best-effort)
        token = request.session.get("oauth_token")
        if token:
            try:
                # Google's token revocation endpoint
                # Not strictly needed for logout UX; ignore failures
                await oauth.google.revoke_token(token)
            except Exception:
                pass
        request.session.clear()
    except Exception:
        pass
    resp = RedirectResponse(url="http://localhost:5173/login", status_code=302)
    # Also clear the session cookie proactively (Starlette will update it too)
    resp.delete_cookie("session")
    return resp
