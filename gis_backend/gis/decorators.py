from functools import wraps
from django.core.exceptions import PermissionDenied
from django.http import JsonResponse

def has_permission(required_permission):
    def decorator(view_func):
        @wraps(view_func)
        def _wrapped_view(self, request, *args, **kwargs):
            if not request.user.is_authenticated:
                return JsonResponse({'error': 'Authentication required'}, status=401)
            
            if not request.user.role:
                return JsonResponse({'error': 'No role assigned'}, status=403)
                
            user_permissions = request.user.role.rolepermission_set.values_list(
                'permission__codename', flat=True
            )
            
            if required_permission in user_permissions:
                return view_func(self, request, *args, **kwargs)
            return JsonResponse({'error': 'Permission denied'}, status=403)
        return _wrapped_view
    return decorator