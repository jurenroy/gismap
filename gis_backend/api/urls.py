from django.urls import path, include
from . import views
from rest_framework.routers import DefaultRouter

# Create a router and register your viewset
router = DefaultRouter()
router.register(r'polygons', views.PolygonViewSet, basename='polygon')

urlpatterns = [
    path("", include(router.urls)),  # This will include /api/polygons/
    path('exists', views.check_username_exists, name='exists'),
    path('home', views.home, name='home'),
    path('validate-superuser/', views.validate_superuser, name='validate-superuser'),
    path('admin/homepage/', views.AdminHomePageView.as_view(), name='admin-homepage'),
    path('save_polygon/', views.SavePolygonView.as_view(), name='save_polygon'),
    path('wfs/', views.GeoServerWFSView.as_view(), name='geoserver_wfs'),
]