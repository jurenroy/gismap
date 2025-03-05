from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    submit_shapefile,
    download_shapefile,
    ShapefileSubmissionViewSet
)

router = DefaultRouter()
router.register(r'shapefile-submissions', ShapefileSubmissionViewSet)

urlpatterns = [
    # Shapefile submission endpoints
    path('submit-shapefile/', submit_shapefile, name='submit-shapefile'),
    path('download-shapefile/<str:submission_id>/<str:format_type>/', 
         download_shapefile, name='download-shapefile'),
    
    # Router URLs
    path('', include(router.urls)),
]
