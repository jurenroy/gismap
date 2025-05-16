from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StaffLoginView,
    MapTemplateViewSet,
    TemplateReceiptViewSet,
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
    UserFormsByUserIdView,
    RequestFormFilesView,
    RequestFileDownloadView,
    UserPermissionsView,
    CustomActivationView,
    RequestFormView,
    get_user_by_request_form,
    AdminStatsView,
    ActivityLogListView,
    reject_request,
    approve_request,
    review_request,
    GeoHazardDocumentUploadView,
    GeoHazardDocumentDownloadView,
    RequestFormUpdateView,
    UnreadFormsView,
    GuestOrderCreateView,
    GuestOrderViewSet,
    SendGuestOrderEmailView,
    GeoHazardCertificateToggleView,
    StaffListView,
    StaffRequestFormsView,
    assign_staff
)

router = DefaultRouter()
router.register(r'guest-orders', GuestOrderViewSet, basename='guest-orders')
router.register(r'polygons', PolygonViewSet)
router.register(r'map-templates', MapTemplateViewSet)
router.register(r'template-receipts', TemplateReceiptViewSet)

urlpatterns = [
    path('guest-orders/<int:order_id>/send_email/', SendGuestOrderEmailView.as_view(), name='send_guest_order_email'),
    path('', include(router.urls)),
    path('auth/', include('djoser.urls')),
    path('auth/', include('djoser.urls.jwt')),
    path('auth/activation/', CustomActivationView.as_view(), name='custom-activation'),
    
    # Staff endpoints
    path('staff/login/', StaffLoginView.as_view(), name='staff-login'),
    path('staff/homepage/', StaffDashboardView.as_view(), name='staff-dashboard'),
    path('admin/homepage/', AdminHomePageView.as_view(), name='admin-homepage'),
    path('validate-superuser/', validate_superuser, name='validate-superuser'),
    path('staff/list/', StaffListView.as_view(), name='staff-list'),
    
    # User endpoints
    path('check-username/', check_username_exists, name='check-username'),
    path('home/', home, name='home'),
    path('user/permissions/', UserPermissionsView.as_view(), name='user-permissions'),
    
    # GIS endpoints
    path('export-polygons/<int:request_form_id>/<str:export_format>/', ExportPolygonView.as_view(), name='export_polygons'),
    path('admin/stats/', AdminStatsView.as_view(), name='admin-stats'),
    path('polygon-submissions/', PolygonSubmissionsView.as_view(), name='polygon-submissions'),
    path('geoserver-wfs/', GeoServerWFSView.as_view(), name='geoserver-wfs'),
    path('upload-geo/', GeoUploadView.as_view(), name='upload-geo'),

    # Polygon endpoints
    path('polygons/<int:fid>/update-status/', PolygonViewSet.as_view({'patch': 'update_status'}), name='update-polygon-status'),
    path('polygons/status/<str:status>/', PolygonViewSet.as_view({'get': 'list_by_status'}), name='polygons-by-status'),
    path('polygons/user-submissions/', PolygonViewSet.as_view({'get': 'user_submissions'}), name='user-submitted-polygons'),
    path('polygons/by_request_form/', PolygonViewSet.as_view({'get': 'by_request_form'}), name='polygon-by-request-form'),
    
    # Request Forms endpoints
    path('request-forms/create/', CreateRequestFormView.as_view(), name='create-request-form'),
    path('request-forms/', RequestFormView.as_view(), name='request-forms-list'),
    path('request-forms/<int:form_id>/review/', RequestFormView.as_view(), name='request-form-review'),
    path('request-forms/<int:request_form_id>/', RequestFormUpdateView.as_view(), name='request-form-detail'),

    path('staff/request-forms/', StaffRequestFormsView.as_view(), name='staff-request-forms'),

    # Get user request forms
    path('user/request-forms/', UserRequestFormsView.as_view(), name='user-request-forms'),
    path('user/request-forms/by-user/<int:user_id>/', UserFormsByUserIdView.as_view(), name='user-forms-by-user-id'),

    # Admin request forms
    path('admin/request-forms/', AdminRequestFormsView.as_view(), name='admin-request-forms'),
    path('admin/request-forms/<int:form_id>/assign-staff/', assign_staff, name='assign-staff'),
    path('admin/request-forms/<int:form_id>/<str:action>/', AdminRequestFormsView.as_view(), name='admin-request-form-action'),
    path('admin/request-forms/<int:form_id>/download/', RequestFormPDFDownloadView.as_view(), name='admin-request-form-download'),
    
    # Upload request file (PDF, SHP, KML, GPX, etc.)
    path('request-forms/<int:request_form_id>/upload/', UploadRequestFileView.as_view(), name='upload-request-file'),
    
    # Get files for a request form
    path('request-forms/<int:request_form_id>/files/', RequestFormFilesView.as_view(), name='request-form-files'),
    path('request-forms/files/<int:file_id>/download/', RequestFileDownloadView.as_view(), name='request-file-download'),

    # Create a polygon for a request form
    path('request-forms/<int:request_form_id>/polygons/', CreatePolygonView.as_view(), name='create-polygon-for-request-form'),
    path('request-forms/polygons/', CreatePolygonView.as_view(), {'request_form_id': None}, name='create-polygon-no-id'),
    # Direct endpoint for polygon creation (request_form_id in request body)
    path('polygons/create/', CreatePolygonView.as_view(), {'request_form_id': None}, name='create-polygon'),
    
    # Get user by request form
    path('request-forms/<int:request_form_id>/user/', get_user_by_request_form, name='get-user-by-request-form'),
    
    # Activity log, Request form actions
    path('activity-logs/', ActivityLogListView.as_view(), name='activity-log'),
    path('admin/request-forms/<int:request_id>/review/', review_request, name='review-request'),
    path('admin/request-forms/<int:request_id>/approve/', approve_request, name='approve-request'),
    path('admin/request-forms/<int:request_id>/reject/', reject_request, name='reject-request'),
    path('request-forms/<int:request_form_id>/review-document/', GeoHazardDocumentUploadView.as_view(), name='review-document-upload'),
    path('review-documents/<int:document_id>/download/', GeoHazardDocumentDownloadView.as_view(), name='review-document-download'),

    # Unread forms endpoints
    path('unread-forms/', UnreadFormsView.as_view(), name='unread-forms'),
    path('unread-forms/<int:form_id>/', UnreadFormsView.as_view(), name='mark-form-read'),
    
    # Certificate toggle endpoint
    path('geohazard-certificates/<int:certificate_id>/toggle/', GeoHazardCertificateToggleView.as_view(), name='geohazard-certificate-toggle'),
    
    path('guest-orders/<int:order_id>/send_email/', SendGuestOrderEmailView.as_view(), name='send_guest_order_email'),
    
    # Guest Order endpoints
    path('guest-order/', GuestOrderCreateView.as_view(), name='guest-order'),
    path('guest-order/<int:order_id>/', GuestOrderCreateView.as_view(), name='guest-order-detail'),
]