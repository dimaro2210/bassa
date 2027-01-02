"""
Django settings for the Bassa backend.

Every value that differs between a laptop and production is read from an
environment variable, so a successor never has to edit this file to deploy.
See docs/RUNBOOK.md for the full list.
"""
import os
import re
import sys
from pathlib import Path

from config.database import database_from_url
from config.env_file import load_env_file

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST_DIR = BASE_DIR.parent / "frontend" / "dist"
if "test" not in sys.argv[1:2]:  # tests must not depend on, or reach, anything private
    load_env_file(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).lower() in {"1", "true", "yes", "on"}


def env_list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


# Development fallback only. Production MUST set DJANGO_SECRET_KEY.
SECRET_KEY = os.environ.get(
    "DJANGO_SECRET_KEY", "dev-only-insecure-key-change-me-before-deploying"
)
DEBUG = env_bool("DJANGO_DEBUG", True)
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "").strip()
if RENDER_EXTERNAL_HOSTNAME and RENDER_EXTERNAL_HOSTNAME not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "corsheaders",
    "audit",
    "mailer",
    "blog",
    "commercials",
    "accounts",
    "control",
    "elections",
    "faculty",
    "feedback",
    "guides",
    "leadership",
    "privacy",
    "publications",
    "scams",
    "showcase",
    "support",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "config.festive_logo.FestiveLogoMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "accounts.admin_codes.AdminCodeMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# SQLite for local development; PostgreSQL via DATABASE_URL (any host) or DB_ENGINE=postgres.
DATABASE_URL = os.environ.get("DATABASE_URL", "").strip()
if DATABASE_URL:
    DATABASES = {"default": database_from_url(DATABASE_URL, shared=Path(sys.argv[0]).name != "manage.py")}
elif os.environ.get("DB_ENGINE") == "postgres":
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("DB_NAME", "bassa"),
            "USER": os.environ.get("DB_USER", "bassa"),
            "PASSWORD": os.environ.get("DB_PASSWORD", ""),
            "HOST": os.environ.get("DB_HOST", "localhost"),
            "PORT": os.environ.get("DB_PORT", "5432"),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# The online database, for checking it and moving data there from a laptop. The
# site itself never uses it, and tests must not create anything on it.
LIVE_DATABASE_URL = os.environ.get("LIVE_DATABASE_URL", "").strip()
if LIVE_DATABASE_URL.startswith(("postgres://", "postgresql://")) and "test" not in sys.argv[1:2]:
    try:
        DATABASES["live"] = database_from_url(LIVE_DATABASE_URL)
        DATABASES["live"]["OPTIONS"].setdefault("connect_timeout", "15")
    except ValueError:
        pass  # a badly pasted address must not stop the site; check_live_database explains

# Blueprint section 4: hash passwords with Argon2 (older hashes still verify).
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-gb"
TIME_ZONE = "Africa/Lagos"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
if FRONTEND_DIST_DIR.exists():
    WHITENOISE_ROOT = FRONTEND_DIST_DIR


def is_fingerprinted_file(path: str, url: str) -> bool:
    """Vite puts a content hash in these names, so a browser may keep them for good."""
    return re.search(r"^/assets/.+-[\w-]{8}\.\w+$", url) is not None


WHITENOISE_IMMUTABLE_FILE_TEST = is_fingerprinted_file
# Images, icons and documents keep their name when they change, so only for a day.
WHITENOISE_MAX_AGE = 0 if DEBUG else 60 * 60 * 24
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.environ.get("DJANGO_MEDIA_ROOT", str(BASE_DIR / "media")))

TESTING = "test" in sys.argv[1:2]


def env_address(name: str) -> str:
    """An address copied from a provider's page, even with its NAME= or quotes still on it."""
    value = os.environ.pop(name, "").strip().strip("\"'")
    return value.removeprefix(f"{name}=").removeprefix("CLOUDINARY_URL=").strip("\"'")


# Photos, videos and documents on Cloudinary: one address, cloudinary://key:secret@name.
# LIVE_ is for checking the online one from a laptop; the laptop's site stays on its own disk.
LIVE_CLOUDINARY_URL = env_address("LIVE_CLOUDINARY_URL")
CLOUDINARY_URL = "" if TESTING else env_address("CLOUDINARY_URL")
# The start-up tries the key, and writes the reason here when it does not work
# (bootstrap_production). The site then keeps files on its own disk, because a
# wrong key would otherwise break every picture.
CLOUDINARY_PROBLEM_FILE = BASE_DIR / "cloudinary-problem.txt"
CLOUDINARY_PROBLEM = ""
if CLOUDINARY_URL and Path(sys.argv[0]).name != "manage.py" and CLOUDINARY_PROBLEM_FILE.exists():
    CLOUDINARY_PROBLEM = CLOUDINARY_PROBLEM_FILE.read_text(encoding="utf-8").strip() or "The key was refused."
    CLOUDINARY_URL = ""

# Or durable object storage (Cloudflare R2 / AWS S3 / compatible) when configured.
AWS_STORAGE_BUCKET_NAME = os.environ.get("AWS_STORAGE_BUCKET_NAME", "").strip()
AWS_PRIVATE_BUCKET_NAME = os.environ.get("AWS_PRIVATE_BUCKET_NAME", "").strip() or AWS_STORAGE_BUCKET_NAME
AWS_S3_ENDPOINT_URL = os.environ.get("AWS_S3_ENDPOINT_URL", "").strip() or None
AWS_S3_REGION_NAME = os.environ.get("AWS_S3_REGION_NAME", "").strip() or "auto"
AWS_ACCESS_KEY_ID = os.environ.get("AWS_ACCESS_KEY_ID", "").strip() or None
AWS_SECRET_ACCESS_KEY = os.environ.get("AWS_SECRET_ACCESS_KEY", "").strip() or None
AWS_S3_CUSTOM_DOMAIN = os.environ.get("AWS_S3_CUSTOM_DOMAIN", "").strip() or None
S3_MEDIA_ENABLED = bool(AWS_STORAGE_BUCKET_NAME and AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY)

if CLOUDINARY_URL:
    STORAGES = {
        "default": {"BACKEND": "config.cloudinary_storage.CloudinaryStorage"},
        "private_media": {"BACKEND": "config.cloudinary_storage.CloudinaryStorage", "OPTIONS": {"private": True}},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
elif S3_MEDIA_ENABLED:
    _s3_common = {
        "access_key": AWS_ACCESS_KEY_ID,
        "secret_key": AWS_SECRET_ACCESS_KEY,
        "endpoint_url": AWS_S3_ENDPOINT_URL,
        "region_name": AWS_S3_REGION_NAME,
        "signature_version": "s3v4",
        "file_overwrite": False,
    }
    STORAGES = {
        "default": {
            "BACKEND": "storages.backends.s3.S3Storage",
            "OPTIONS": {
                **_s3_common,
                "bucket_name": AWS_STORAGE_BUCKET_NAME,
                "custom_domain": AWS_S3_CUSTOM_DOMAIN,
                "querystring_auth": not bool(AWS_S3_CUSTOM_DOMAIN),
                "querystring_expire": 3600,
            },
        },
        "private_media": {
            "BACKEND": "storages.backends.s3.S3Storage",
            "OPTIONS": {
                **_s3_common,
                "bucket_name": AWS_PRIVATE_BUCKET_NAME,
                "default_acl": "private",
                "custom_domain": None,
                "querystring_auth": True,
                "querystring_expire": 300,
            },
        },
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }
else:
    STORAGES = {
        "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "private_media": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    }

# One cache shared by every server process: login limits, live updates and ready-made answers.
# Tests empty the cache, so they must never be given a real one.
REDIS_URL = "" if TESTING else env_address("REDIS_URL")
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "config.cache.SafeRedisCache",
            "LOCATION": REDIS_URL,
            # A few shared connections, since free plans allow few. Short waits, so a
            # Redis that stops answering slows one request and not all of them.
            "OPTIONS": {
                "pool_class": "redis.BlockingConnectionPool",
                "max_connections": 10,
                "timeout": 2,
                "socket_connect_timeout": 2,
                "socket_timeout": 2,
                "health_check_interval": 30,
            },
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "bassa-local-cache",
        }
    }

# How long to keep ready-made answers (config/cache.py). A change clears them at once,
# but without Redis only in the server process that made the change.
ANSWER_CACHE_SECONDS = 0 if TESTING else 300 if REDIS_URL else 15
# A new version of the site must not use answers made by the old one.
BUILD_ID = os.environ.get("RENDER_GIT_COMMIT", "")

# Optional: give the admin panel its own address, for example admin.bassa.ng.
# Point the address at this app and also add it to DJANGO_ALLOWED_HOSTS and
# CSRF_TRUSTED_ORIGINS. Without this the panel is at /admin on the main site.
ADMIN_SITE_HOST = os.environ.get("ADMIN_SITE_HOST", "").strip().lower()

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# The React frontend runs on Vite's dev server during development.
CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
if RENDER_EXTERNAL_HOSTNAME:
    render_origin = f"https://{RENDER_EXTERNAL_HOSTNAME}"
    if render_origin not in CORS_ALLOWED_ORIGINS:
        CORS_ALLOWED_ORIGINS.append(render_origin)

# How many trusted proxies sit in front of the app. Unset, the per-IP limits
# below trust X-Forwarded-For, which a client can fake; the per-account limits
# in accounts/views.py do not depend on it. Set this only after checking what
# the host really sends: too low a number makes every visitor share one limit.
_proxy_count = os.environ.get("TRUSTED_PROXY_COUNT", "").strip()

REST_FRAMEWORK = {
    "NUM_PROXIES": int(_proxy_count) if _proxy_count else None,
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["accounts.access.SignedIn"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/minute",
        # Blueprint A1: 5 login attempts per minute per IP address.
        "login": "5/minute",
        "signup": "30/minute",
        # Student Voice: new submissions per IP address.
        "feedback_submit": "5/hour",
        "guide_vote": "30/hour",
        "privacy_request": "3/hour",
        "election_action": "30/hour",
        "publication_reaction": "60/minute",
        "follow": "60/minute",
        "publication_comment": "10/minute",
        "publication_post": "10/hour",
        "suggestions": "120/minute",
        "support": "10/hour",
    },
}

PAYSTACK_PUBLIC_KEY = os.environ.get("PAYSTACK_PUBLIC_KEY", "")
PAYSTACK_SECRET_KEY = os.environ.get("PAYSTACK_SECRET_KEY", "")

# The browser reads the CSRF cookie and sends it back in the X-CSRFToken header.
CSRF_COOKIE_HTTPONLY = False
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS", "")
if RENDER_EXTERNAL_HOSTNAME:
    render_origin = f"https://{RENDER_EXTERNAL_HOSTNAME}"
    if render_origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(render_origin)

# The site's full address, for links in emails. The admin panel's own address if it has one.
SITE_URL = os.environ.get("SITE_URL", "").strip().rstrip("/") or (
    f"https://{RENDER_EXTERNAL_HOSTNAME}" if RENDER_EXTERNAL_HOSTNAME else "http://localhost:5173"
)
ADMIN_PANEL_URL = f"https://{ADMIN_SITE_HOST}" if ADMIN_SITE_HOST else f"{SITE_URL}/admin"

# Email: printed to the console in development. Real email once the host and password are set.
EMAIL_HOST = os.environ.get("EMAIL_HOST", "").strip()
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "").strip()
# Google shows app passwords in four groups; the spaces are not part of them.
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "").strip()
if EMAIL_HOST == "smtp.gmail.com":
    EMAIL_HOST_PASSWORD = EMAIL_HOST_PASSWORD.replace(" ", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", True)
EMAIL_USE_SSL = env_bool("EMAIL_USE_SSL", False)
EMAIL_TIMEOUT = int(os.environ.get("EMAIL_TIMEOUT", "15"))
# Sends over the web, for hosts that block email ports, such as free Render plans.
BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "").strip().strip("\"'").strip()
EMAIL_IN_BACKGROUND = "test" not in sys.argv[1:2]
EMAIL_BACKEND = os.environ.get(
    "EMAIL_BACKEND",
    "config.brevo_email.BrevoEmail" if BREVO_API_KEY
    else "django.core.mail.backends.smtp.EmailBackend" if EMAIL_HOST and EMAIL_HOST_PASSWORD
    # Printed in the window while developing. A live site must say that it cannot send.
    else "django.core.mail.backends.console.EmailBackend" if DEBUG else "config.no_email.EmailNotSetUp",
)
EMAIL_FROM_CHOSEN = bool(os.environ.get("DEFAULT_FROM_EMAIL", "").strip())
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "").strip() or (
    f"BASSA <{EMAIL_HOST_USER}>" if "@" in EMAIL_HOST_USER else "BASSA <no-reply@bassa.uat.com>"
)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "simple": {"format": "[{levelname}] {name}: {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "simple"},
    },
    "root": {"handlers": ["console"], "level": os.environ.get("DJANGO_LOG_LEVEL", "INFO")},
    "loggers": {
        "django": {"handlers": ["console"], "level": "WARNING", "propagate": False},
        "control": {"handlers": ["console"], "level": "INFO", "propagate": False},
        "config": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

# Student Voice response targets in hours (blueprint 6.3). These are
# placeholders until the association confirms them (Open Decision #8).
FEEDBACK_TARGET_HOURS = {"COMPLAINT": 72, "SUGGESTION": 120, "IDEA": 168, "OTHER": 120}

if not DEBUG:
    SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", True)
    SECURE_REDIRECT_EXEMPT = [r"^api/stats/?$"]
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
