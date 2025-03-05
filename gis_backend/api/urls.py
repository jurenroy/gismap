from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StaffLoginView,
    StaffDashboardView,
    check_username_exists,
    home,
    PolygonViewSet,
    SavePolygonView,
    GeoServerWFSView,
    GeoUploadView,
    validate_superuser,
    AdminHomePageView,
    ShapefileSubmissionView,
    DownloadShapefileView,
    GetShapefileSubmissionsView
)

router = DefaultRouter()
router.register(r'polygons', PolygonViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('', include('djoser.urls')),
    path('', include('djoser.urls.jwt')),
    
    # Staff endpoints
    path('staff/login/', StaffLoginView.as_view(), name='staff-login'),
    path('staff/homepage/', StaffDashboardView.as_view(), name='staff-dashboard'),
    path('admin/homepage/', AdminHomePageView.as_view(), name='admin-homepage'),
    path('validate-superuser/', validate_superuser, name='validate-superuser'),
    
    # User endpoints
    path('check-username/', check_username_exists, name='check-username'),
    path('home/', home, name='home'),
    
    # GIS endpoints
    path('save-polygon/', SavePolygonView.as_view(), name='save-polygon'),
    path('geoserver-wfs/', GeoServerWFSView.as_view(), name='geoserver-wfs'),
    path('upload-geo/', GeoUploadView.as_view(), name='upload-geo'),
    
    # Shapefile submission endpoints
    path('submit-shapefile/', ShapefileSubmissionView.as_view(), name='submit-shapefile'),
    path('download-shapefile/<uuid:submission_id>/<str:format_type>/', 
         DownloadShapefileView.as_view(), name='download-shapefile'),
    path('get-shapefile-submissions/', GetShapefileSubmissionsView.as_view(), name='get-shapefile-submissions'),
]