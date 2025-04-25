"""
URL configuration for gis_backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from rest_framework_simplejwt.views import TokenRefreshView
from api.views import (
    CustomTokenObtainPairView, 
    CustomUserViewSet, 
    PolygonViewSet,
    StaffLoginView,
    StaffDashboardView,
    StaffRegistrationView,
    StaffApprovalView,
    ApprovedStaffView,
    UnreadFormsView,
    MapTemplateViewSet,
    TemplateReceiptViewSet
)
from rest_framework.routers import DefaultRouter
from rest_framework import permissions
from drf_yasg.views import get_schema_view
from drf_yasg import openapi

# Schema view for API documentation
schema_view = get_schema_view(
   openapi.Info(
      title="DENR MGB API",
      default_version='v1',
      description="API documentation for DENR MGB application",
      terms_of_service="https://www.google.com/policies/terms/",
      contact=openapi.Contact(email="contact@denr.local"),
      license=openapi.License(name="BSD License"),
   ),
   public=True,
   permission_classes=(permissions.AllowAny,),
)

router = DefaultRouter()
router.register("users", CustomUserViewSet, basename="users")
router.register("map-templates", MapTemplateViewSet, basename="map-templates")
router.register("template-receipts", TemplateReceiptViewSet, basename="template-receipts")
router.register(r'polygons', PolygonViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # API routes
    path('api/', include('api.urls')),

    # Custom user registration/login routes (place these first)
    path('auth/', include(router.urls)),
    
    # Djoser authentication routes
    path('auth/', include('djoser.urls')),
    path('auth/', include('djoser.urls.jwt')),  # Include JWT endpoints for Djoser

    # Custom token endpoints
    path('auth/jwt/create/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/jwt/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # Staff specific routes
    path('staff/register/', StaffRegistrationView.as_view(), name='staff-register'),
    path('staff/login/', StaffLoginView.as_view(), name='staff-login'),
    path('staff/homepage/', StaffDashboardView.as_view(), name='staff-dashboard'),
    path('staff/pending/', StaffApprovalView.as_view(), name='staff-pending'),
    path('staff/approve/<int:user_id>/', StaffApprovalView.as_view(), name='staff-approve'),
    path('staff/approved/', ApprovedStaffView.as_view(), name='staff-approved'),
    path('staff/approved/<int:user_id>/', ApprovedStaffView.as_view(), name='staff-toggle-status'),

    # Unread forms routes
    path('api/unread-forms/', UnreadFormsView.as_view(), name='unread-forms'),
    path('api/unread-forms/<uuid:form_id>/', UnreadFormsView.as_view(), name='mark-form-read'),

    # API Documentation
    path('swagger<format>/', schema_view.without_ui(cache_timeout=0), name='schema-json'),
    path('swagger/', schema_view.with_ui('swagger', cache_timeout=0), name='schema-swagger-ui'),
    path('redoc/', schema_view.with_ui('redoc', cache_timeout=0), name='schema-redoc'),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
