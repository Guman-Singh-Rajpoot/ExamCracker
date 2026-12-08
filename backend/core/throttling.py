from rest_framework.throttling import AnonRateThrottle


class AuthRateThrottle(AnonRateThrottle):
    """Throttle anonymous auth endpoints (login/register/refresh) against brute force.

    Rate controlled by AUTH_THROTTLE_RATE (default: very relaxed in DEBUG, 10/minute in production).
    """

    scope = 'auth'

    def get_rate(self):
        from django.conf import settings
        return getattr(settings, 'AUTH_THROTTLE_RATE', '10/minute')
