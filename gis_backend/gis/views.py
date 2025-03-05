import os
import json
import uuid
import zipfile
import tempfile
import datetime
from django.conf import settings
from django.contrib.gis.geos import GEOSGeometry
from django.http import HttpResponse, JsonResponse
from django.contrib.auth.models import User
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response

from ..models import Polygons, ShapefileSubmission
from ..serializers import PolygonSerializer, ShapefileSubmissionSerializer

# Import necessary libraries for format conversion
try:
    import fiona
    from fiona.crs import from_epsg
    import geopandas as gpd
    from shapely.geometry import shape
    CONVERSION_ENABLED = True
except ImportError:
    CONVERSION_ENABLED = False
    print("Warning: Shapefile conversion libraries not available. Install fiona, geopandas, and shapely for full functionality.")

# Create directory for shapefile storage if it doesn't exist
SHAPEFILE_DIR = os.path.join(settings.MEDIA_ROOT, 'shapefiles')
os.makedirs(SHAPEFILE_DIR, exist_ok=True)

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def submit_shapefile(request):
    """
    API endpoint to submit GeoJSON data and save it as polygons in the database
    and as shapefiles on disk.
    """
    try:
        # Get user data
        user = request.user
        
        # Extract features from request data
        features = request.data.get('features', [])
        if not features:
            return Response(
                {"message": "No polygon features provided"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Generate a unique submission ID
        submission_id = str(uuid.uuid4())
        submission_dir = os.path.join(SHAPEFILE_DIR, submission_id)
        os.makedirs(submission_dir, exist_ok=True)
        
        # Save GeoJSON to file
        geojson_path = os.path.join(submission_dir, f"{submission_id}.geojson")
        with open(geojson_path, 'w') as f:
            json.dump({"type": "FeatureCollection", "features": features}, f)
        
        # Process each polygon feature
        polygons_created = []
        for feature in features:
            if feature['geometry']['type'] != 'Polygon':
                continue
                
            # Extract properties
            props = feature['properties']
            
            # Create polygon object
            polygon = Polygons(
                geometry=GEOSGeometry(json.dumps(feature['geometry'])),
                shape_length=props.get('shape_length', 0.0),
                shape_area=props.get('shape_area', 0.0),
                sitio=props.get('sitio', ''),
                barangay=props.get('barangay', ''),
                municipal=props.get('municipal', ''),
                assessed_by=props.get('assessed_by', ''),
                index_code=f"MGB-{datetime.datetime.now().strftime('%Y%m%d')}-{len(polygons_created)+1}",
                proponent=props.get('proponent', ''),
                province=props.get('province', ''),
                type=props.get('type', ''),
                month=props.get('month', datetime.datetime.now().month),
                year=props.get('year', datetime.datetime.now().year)
            )
            polygon.save()
            polygons_created.append(polygon)
        
        # Convert GeoJSON to other formats if conversion libraries are available
        available_formats = ['geojson']
        if CONVERSION_ENABLED:
            try:
                # Read GeoJSON with geopandas
                gdf = gpd.read_file(geojson_path)
                
                # Save as Shapefile
                shp_path = os.path.join(submission_dir, f"{submission_id}.shp")
                gdf.to_file(shp_path)
                available_formats.append('shp')
                
                # Create ZIP of shapefile components
                shp_zip_path = os.path.join(submission_dir, f"{submission_id}_shapefile.zip")
                with zipfile.ZipFile(shp_zip_path, 'w') as zipf:
                    for ext in ['.shp', '.shx', '.dbf', '.prj', '.cpg']:
                        file_path = os.path.join(submission_dir, f"{submission_id}{ext}")
                        if os.path.exists(file_path):
                            zipf.write(file_path, arcname=f"{submission_id}{ext}")
                
                # Save as KML
                kml_path = os.path.join(submission_dir, f"{submission_id}.kml")
                gdf.to_file(kml_path, driver='KML')
                available_formats.append('kml')
                
                # Save as GPX (if possible)
                try:
                    gpx_path = os.path.join(submission_dir, f"{submission_id}.gpx")
                    gdf.to_file(gpx_path, driver='GPX')
                    available_formats.append('gpx')
                except Exception as e:
                    print(f"GPX conversion error: {e}")
            except Exception as e:
                print(f"Error converting formats: {e}")
        
        # Create submission record
        submission = ShapefileSubmission(
            user=user,
            proponent=features[0]['properties'].get('proponent', ''),
            description=f"Submission containing {len(polygons_created)} polygons",
            file_path=submission_dir,
            available_formats=available_formats
        )
        submission.save()
        
        return Response({
            "message": f"Successfully created {len(polygons_created)} polygons",
            "submission_id": submission_id,
            "available_formats": available_formats
        }, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        return Response(
            {"message": f"Error processing shapefile: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def download_shapefile(request, submission_id, format_type):
    """
    API endpoint to download a submitted shapefile in the specified format
    """
    try:
        # Check if submission exists
        try:
            submission = ShapefileSubmission.objects.get(file_path__endswith=submission_id)
        except ShapefileSubmission.DoesNotExist:
            return Response(
                {"message": "Submission not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Check if requested format is available
        if format_type not in submission.available_formats:
            return Response(
                {"message": f"Format {format_type} not available for this submission"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Determine file path based on format
        if format_type == 'shp':
            file_path = os.path.join(submission.file_path, f"{submission_id}_shapefile.zip")
            content_type = 'application/zip'
            filename = f"{submission_id}_shapefile.zip"
        else:
            file_path = os.path.join(submission.file_path, f"{submission_id}.{format_type}")
            content_types = {
                'geojson': 'application/json',
                'kml': 'application/vnd.google-earth.kml+xml',
                'gpx': 'application/gpx+xml'
            }
            content_type = content_types.get(format_type, 'application/octet-stream')
            filename = f"{submission_id}.{format_type}"
        
        # Check if file exists
        if not os.path.exists(file_path):
            return Response(
                {"message": f"File not found on server"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Return file as response
        with open(file_path, 'rb') as f:
            response = HttpResponse(f.read(), content_type=content_type)
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
            
    except Exception as e:
        return Response(
            {"message": f"Error downloading file: {str(e)}"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

class ShapefileSubmissionViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint that allows shapefile submissions to be viewed by staff.
    """
    queryset = ShapefileSubmission.objects.all().order_by('-submission_date')
    serializer_class = ShapefileSubmissionSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
