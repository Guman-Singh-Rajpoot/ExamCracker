from rest_framework import permissions


class IsAdminRole(permissions.BasePermission):
    """Allow only users whose role is admin (or staff/superuser)."""

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and getattr(user, 'is_admin_role', False))


class IsAdminOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return bool(request.user and request.user.is_authenticated)
        user = request.user
        return bool(user and user.is_authenticated and getattr(user, 'is_admin_role', False))
