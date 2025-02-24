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
from rest_framework_simplejwt.views import TokenRefreshView
from api.views import (
    CustomTokenObtainPairView, 
    CustomUserViewSet, 
    AdminHomePageView,
    SavePolygonView,
    PolygonViewSet
)
from rest_framework.routers import DefaultRouter

router = DefaultRouter()
router.register("users", CustomUserViewSet, basename="users")
router.register(r'polygons', PolygonViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),
    
    # API routes
    path('api/', include('api.urls')),

    # Djoser authentication routes (place these first)
    path('auth/', include('djoser.urls')),
    path('auth/', include('djoser.urls.jwt')),  # Include JWT endpoints for Djoser

    # Custom user registration/login routes
    path('auth/', include(router.urls)),
    path('auth/jwt/create/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/jwt/refresh/', TokenRefreshView.as_view(), name='token_refresh'),

    # This saves polygons from React Leaflet into PostGIS using Django REST API.
    path("save_polygon/", SavePolygonView.as_view(), name="save_polygon"),
]
