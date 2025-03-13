from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StaffLoginView,
    StaffDashboardView,
    check_username_exists,
    home,
    PolygonViewSet,
    GeoServerWFSView,
    GeoUploadView,
    validate_superuser,
    AdminHomePageView,
    ExportPolygonView,
    PolygonSubmissionsView,
    CreateRequestFormView,
    UploadRequestFileView,
    CreatePolygonView,
    UserRequestFormsView,
    AdminRequestFormsView,
    RequestFormPDFDownloadView,
    UserFormsByUserIdView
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
    path('export-polygons/<uuid:session_id>/<str:export_format>/', ExportPolygonView.as_view(), name='export_polygons'),
    path('polygon-submissions/', PolygonSubmissionsView.as_view(), name='polygon-submissions'),
    path('geoserver-wfs/', GeoServerWFSView.as_view(), name='geoserver-wfs'),
    path('upload-geo/', GeoUploadView.as_view(), name='upload-geo'),

    # 🔹 NEW: Polygon Status Management
    path('polygons/<int:fid>/update-status/', PolygonViewSet.as_view({'patch': 'update_status'}), name='update-polygon-status'),
    path('polygons/status/<str:status>/', PolygonViewSet.as_view({'get': 'list_by_status'}), name='polygons-by-status'),
    path('polygons/user-submissions/', PolygonViewSet.as_view({'get': 'user_submissions'}), name='user-submitted-polygons'),
    
    
    # Create request form
    path('request-forms/', CreateRequestFormView.as_view(), name='create-request-form'),

    # Get user request forms
    path('user/request-forms/', UserRequestFormsView.as_view(), name='user-request-forms'),
    path('user/request-forms/by-user/<int:user_id>/', UserFormsByUserIdView.as_view(), name='user-forms-by-user-id'),

    # Admin request forms
    path('admin/request-forms/', AdminRequestFormsView.as_view(), name='admin-request-forms'),
    path('admin/request-forms/<int:form_id>/<str:action>/', AdminRequestFormsView.as_view(), name='admin-request-form-action'),
    path('admin/request-forms/<int:form_id>/download/', RequestFormPDFDownloadView.as_view(), name='admin-request-form-download'),

    # Upload request file (PDF, SHP, KML, GPX, etc.)
    path('request-forms/<int:request_form_id>/upload/', UploadRequestFileView.as_view(), name='upload-request-file'),

    # Create a polygon for a request form
    path('request-forms/<int:request_form_id>/polygons/', CreatePolygonView.as_view(), name='create-polygon'),
]