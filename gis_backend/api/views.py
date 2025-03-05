from django.shortcuts import render
from rest_framework import viewsets, generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated, BasePermission
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth.hashers import check_password
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import GEOSGeometry, Polygon
import requests
import logging
import jwt
from django.conf import settings
from djoser.views import UserViewSet
from .serializers import (
    CustomUserCreateSerializer,
    UserSerializer,
    StaffSerializer, 
    StaffLoginSerializer,
    CustomTokenObtainPairSerializer,
    PolygonsSerializer
)
from gis.models import User, Staff, Polygons, Marker, ShapefileSubmission
import datetime
import uuid
import tempfile
import zipfile
import shutil
import glob
import geopandas as gpd
from shapely.geometry import mapping, Point, LineString
import logging
import os
import json
import math
from django.http import HttpResponse

logger = logging.getLogger(__name__)

User = get_user_model()


@api_view(['POST'])
@permission_classes([AllowAny])
def check_username_exists(request):
    if not request.data.get('username'):
        return Response({'error': 'Bad_request'}, status=status.HTTP_400_BAD_REQUEST)

    username = request.data.get('username')
    try:
        User.objects.get(username=username)
        return Response({'username_exists': True}, status=status.HTTP_200_OK)
    except User.DoesNotExist:
        return Response({'username_exists': False}, status=status.HTTP_404_NOT_FOUND)


@api_view(['GET'])
def home(request):
    return Response({'detail': 'Welcome to DENR Mapping System'}, status=status.HTTP_200_OK)

  
# @api_view(['POST'])
# @permission_classes([AllowAny])
# def activate(request):
#     """
#     Custom activation view.
#     This should handle token-based activation manually if needed.
#     """
#     activation_data = request.data  # Expecting {'uid': '...', 'token': '...'}
    
#     djoser_view = UserViewSet.as_view({'post': 'activation'})
#     return djoser_view(request._request)  # Forward request to Djoser's activation view


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        try:
            username = request.data.get('username')
            is_admin_login = request.data.get('is_admin_login', False)
            
            try:
                user = User.objects.get(username=username)
            except User.DoesNotExist:
                return Response({'detail': 'Invalid username or password'}, 
                              status=status.HTTP_401_UNAUTHORIZED)

            if not user.is_active:
                return Response({'detail': 'Account not activated'}, 
                              status=status.HTTP_401_UNAUTHORIZED)

            if hasattr(user, 'is_deactivated') and user.is_deactivated:
                return Response({'detail': 'Account deactivated'}, 
                              status=status.HTTP_401_UNAUTHORIZED)

            # For admin login, check staff status
            if is_admin_login and not user.is_staff:
                return Response({'detail': 'Access denied. Staff privileges required.'}, 
                              status=status.HTTP_403_FORBIDDEN)

            response = super().post(request, *args, **kwargs)
            return response

        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)


# CreateUserView using Djoser's UserCreateSerializer
class CreateUserView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = CustomUserCreateSerializer
    permission_classes = [AllowAny]


# @api_view(['GET'])
# @permission_classes([AllowAny])
# def CustomUserActivate(request, uid, token):
#     """
#     Intermediate view to activate a user's email.
#     """
#     post_url = f"{config('SITE_URL')}/auth/users/activation/"
#     post_data = {"uid": uid, "token": token}
#     result = requests.post(post_url, data=post_data)

#     return Response('Thank you for activating your account you can now go back to the main site')


class CustomUserViewSet(UserViewSet):
    def get_permissions(self):
        if self.action == "activation":
            self.permission_classes = [AllowAny]
        return super().get_permissions()

# Custom permission class for staff user check
class IsStaffUser(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_staff)


class AdminHomePageView(APIView):
    permission_classes = [IsStaffUser]  # Only allow staff users

    def get(self, request):
        return Response({
            'message': 'Welcome to Admin Dashboard',
            'user': {
                'username': request.user.username,
                'email': request.user.email,
                'is_staff': request.user.is_staff
            }
        })


@api_view(['POST'])
@permission_classes([AllowAny])
def validate_superuser(request):
    """
    Endpoint to validate if a user is a superuser
    """
    try:
        username = request.data.get('username')
        if not username:
            return Response({'error': 'Username is required'}, 
                          status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(username=username)
            return Response({
                'is_superuser': user.is_superuser,
                'is_active': user.is_active
            }, status=status.HTTP_200_OK)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, 
                          status=status.HTTP_404_NOT_FOUND)

    except Exception as e:
        return Response({'error': str(e)}, 
                       status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class PolygonViewSet(viewsets.ModelViewSet):
    queryset = Polygons.objects.all()
    serializer_class = PolygonsSerializer
    permission_classes = [AllowAny]  # Allow unauthenticated access

    def list(self, request):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return Response({
            'type': 'FeatureCollection',
            'features': serializer.data
        })

class SavePolygonView(APIView):
    permission_classes = [AllowAny]  # Allow unauthenticated access
    
    def post(self, request):
        try:
            # Check if the request is for a marker
            if 'type' in request.data and request.data['type'] == 'marker':
                # Handle saving marker
                lat = request.data.get("lat")
                lng = request.data.get("lng")
                location_name = request.data.get("locationName", "Unnamed Location")
                
                if not lat or not lng:
                    return Response({"error": "Latitude and longitude are required"}, 
                                   status=status.HTTP_400_BAD_REQUEST)

                # Create and save the marker instance
                marker = Marker.objects.create(
                    location_name=location_name,
                    latitude=lat,
                    longitude=lng,
                    geom=GEOSGeometry(f'POINT({lng} {lat})')  # Create a Point geometry
                )
                return Response({"message": "Marker saved", "id": marker.id})

            # Handle saving polygon
            if "geom" not in request.data:
                return Response({"error": "Geometry data is required"}, 
                               status=status.HTTP_400_BAD_REQUEST)
                
            # Get required fields with defaults
            geom = GEOSGeometry(str(request.data["geom"]))
            barangay = request.data.get("barangay", "Unknown Barangay")
            municipal = request.data.get("municipal", "Unknown Municipality")
            province = request.data.get("province", "Unknown Province")
            
            # Optional fields with defaults
            sitio = request.data.get("sitio", "")
            proponent = request.data.get("proponent", "")
            polygon_type = request.data.get("type", "User Submitted")
            shape_area = request.data.get("shape_area", 0)
            
            # Current date for month/year if not provided
            month = request.data.get("month", datetime.datetime.now().month)
            year = request.data.get("year", datetime.datetime.now().year)
            
            # Generate a unique index code
            index_code = f"IDX-{datetime.datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8]}"
            
            polygon = Polygons.objects.create(
                geometry=geom,  
                barangay=barangay,
                municipal=municipal,
                province=province,
                sitio=sitio,
                proponent=proponent,
                shape_area=float(shape_area),
                shape_length=0,  # Default value
                month=month,
                year=year,
                type=polygon_type,
                index_code=index_code,
                assessed_by="Web User"
            )
            return Response({"message": "Polygon saved", "id": polygon.id})
            
        except Exception as e:
            logger.exception("Error saving polygon/marker")
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class GeoServerWFSView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        try:
            # Get parameters from request
            service = request.GET.get('service', 'WFS')
            version = request.GET.get('version', '2.0.0')
            request_type = request.GET.get('request', 'GetFeature')
            type_name = request.GET.get('typeName', 'gis:Polygons')
            
            # Construct GeoServer URL
            geoserver_url = settings.GEOSERVER_URL
            url = f"{geoserver_url}?service={service}&version={version}&request={request_type}&typeName={type_name}"
            
            # Make request to GeoServer
            response = requests.get(url)
            
            # Check if response is successful
            if response.status_code == 200:
                # Return GeoServer response
                return Response(response.json())
            else:
                return Response(
                    {"error": f"GeoServer returned status code {response.status_code}"},
                    status=status.HTTP_502_BAD_GATEWAY
                )
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def post(self, request):
        try:
            # Get XML content from request
            xml_content = request.body.decode('utf-8')
            
            # Construct GeoServer URL
            geoserver_url = settings.GEOSERVER_URL
            
            # Make POST request to GeoServer with XML content
            headers = {
                'Content-Type': 'application/xml',
                'Accept': 'application/json'
            }
            
            response = requests.post(
                geoserver_url,
                data=xml_content,
                headers=headers
            )
            
            # Check if response is successful
            if response.status_code == 200:
                try:
                    # Try to parse as JSON
                    json_response = response.json()
                    
                    # Process the response to handle circle geometries
                    processed_response = self.process_wfs_response(json_response)
                    
                    return Response(processed_response)
                except ValueError:
                    # If not JSON, return as text
                    return Response(
                        {"data": response.text},
                        status=status.HTTP_200_OK
                    )
            else:
                return Response(
                    {
                        "error": f"GeoServer returned status code {response.status_code}",
                        "details": response.text
                    },
                    status=status.HTTP_502_BAD_GATEWAY
                )
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    def process_wfs_response(self, json_response):
        """
        Process the WFS response to handle circle geometries
        
        Args:
            json_response (dict): The JSON response from GeoServer
            
        Returns:
            dict: The processed JSON response
        """
        if not json_response or 'features' not in json_response:
            return json_response
            
        processed_features = []
        
        for feature in json_response['features']:
            # Process each feature
            if 'properties' in feature and 'geometry_type' in feature['properties']:
                geometry_type = feature['properties']['geometry_type']
                
                # If it's a circle, process it
                if geometry_type == 'Circle':
                    # Make sure center and radius are available
                    if 'center' in feature['properties'] and 'radius' in feature['properties']:
                        center = feature['properties']['center']
                        radius = feature['properties']['radius']
                        
                        # Create a proper circle geometry
                        feature['geometry'] = {
                            'type': 'Point',
                            'coordinates': center
                        }
                        
                        # Add radius as a property if not already there
                        if 'radius' not in feature['properties']:
                            feature['properties']['radius'] = radius
                            
                        # Calculate area and perimeter with high precision
                        if 'Shape_Area' not in feature['properties'] and 'SHAPE_AREA' not in feature['properties']:
                            area = math.pi * radius * radius
                            feature['properties']['Shape_Area'] = str(area)
                            
                        if 'Shape_Leng' not in feature['properties'] and 'SHAPE_LENG' not in feature['properties']:
                            perimeter = 2 * math.pi * radius
                            feature['properties']['Shape_Leng'] = str(perimeter)
            
            processed_features.append(feature)
            
        json_response['features'] = processed_features
        return json_response


class StaffLoginView(generics.GenericAPIView):
    serializer_class = StaffLoginSerializer
    permission_classes = [AllowAny]
    
    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)

class GeoUploadView(APIView):
    """
    API view for uploading and processing geospatial files.
    Supports SHP, KML, GPX, and GeoJSON formats.
    """
    parser_classes = (MultiPartParser, FormParser)
    permission_classes = [AllowAny]  # Allow unauthenticated access
    
    def post(self, request, *args, **kwargs):
        try:
            # Get the uploaded file
            geofile = request.FILES.get('geofile')
            if not geofile:
                return Response({
                    'error': 'No file provided',
                    'detail': 'Please provide a geospatial file'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Get the file name and extension
            file_name = geofile.name
            file_extension = file_name.split('.')[-1].lower()
            
            # Create a temporary directory to store the uploaded file(s)
            with tempfile.TemporaryDirectory() as temp_dir:
                # Save the main file
                input_file = os.path.join(temp_dir, file_name)
                with open(input_file, 'wb+') as f:
                    for chunk in geofile.chunks():
                        f.write(chunk)
                
                # If it's a zip file, extract it
                if file_extension == 'zip':
                    # Extract the zip file
                    with zipfile.ZipFile(input_file, 'r') as zip_ref:
                        zip_ref.extractall(temp_dir)
                    
                    # Look for supported files in the extracted directory
                    shp_files = glob.glob(os.path.join(temp_dir, '*.shp'))
                    kml_files = glob.glob(os.path.join(temp_dir, '*.kml'))
                    gpx_files = glob.glob(os.path.join(temp_dir, '*.gpx'))
                    geojson_files = glob.glob(os.path.join(temp_dir, '*.geojson'))
                    json_files = glob.glob(os.path.join(temp_dir, '*.json'))
                    
                    # Use the first supported file found
                    if shp_files:
                        input_file = shp_files[0]
                        file_extension = 'shp'
                    elif kml_files:
                        input_file = kml_files[0]
                        file_extension = 'kml'
                    elif gpx_files:
                        input_file = gpx_files[0]
                        file_extension = 'gpx'
                    elif geojson_files:
                        input_file = geojson_files[0]
                        file_extension = 'geojson'
                    elif json_files:
                        input_file = json_files[0]
                        file_extension = 'json'
                    else:
                        return Response({
                            'error': 'No supported files found in zip',
                            'detail': f"Supported formats: shp, kml, gpx, geojson, json"
                        }, status=status.HTTP_400_BAD_REQUEST)
                
                try:
                    # For all files, use geopandas
                    # Read the file using geopandas
                    if file_extension == 'shp':
                        # For shapefiles, set SHAPE_RESTORE_SHX=YES to handle missing .shx files
                        os.environ['SHAPE_RESTORE_SHX'] = 'YES'
                        
                        try:
                            gdf = gpd.read_file(input_file)
                        except Exception as e:
                            # If still failing, try to provide more helpful error message
                            logger.error(f"Error reading shapefile: {str(e)}")
                            return Response({
                                'error': 'Failed to process shapefile',
                                'detail': f"Error reading shapefile: {str(e)}. Make sure all required files (.shp, .shx, .dbf, .prj) are included."
                            }, status=status.HTTP_400_BAD_REQUEST)
                    else:
                        # For other file types
                        try:
                            gdf = gpd.read_file(input_file)
                        except Exception as e:
                            logger.error(f"Error reading geospatial file: {str(e)}")
                            return Response({
                                'error': 'Failed to process geospatial file',
                                'detail': f"Error reading file: {str(e)}. The file may be corrupted or in an unsupported format."
                            }, status=status.HTTP_400_BAD_REQUEST)
                    
                    # Check if the GeoDataFrame has a CRS, if not set it to EPSG:4326 (WGS84)
                    try:
                        # Check if it's actually a GeoDataFrame with geometry
                        if not hasattr(gdf, 'geometry') or gdf.geometry.isna().all():
                            logger.error("GeoDataFrame has no valid geometry")
                            return Response({
                                'error': 'Invalid geospatial file',
                                'detail': 'The file does not contain valid geometry data. Make sure it is a proper geospatial file.'
                            }, status=status.HTTP_400_BAD_REQUEST)
                            
                        # Check if CRS is missing and set it to WGS84
                        if not hasattr(gdf, 'crs') or gdf.crs is None:
                            logger.warning("Input file has no CRS information, assuming EPSG:4326 (WGS84)")
                            # Set CRS to WGS84 (EPSG:4326)
                            gdf = gdf.set_crs("EPSG:4326", allow_override=True)
                        # If CRS exists but is not WGS84, convert it
                        elif gdf.crs != "EPSG:4326":
                            try:
                                gdf = gdf.to_crs("EPSG:4326")
                            except Exception as e:
                                logger.error(f"Error converting CRS to WGS84: {str(e)}")
                                return Response({
                                    'error': 'Failed to convert coordinate system',
                                    'detail': f"Could not convert to WGS84: {str(e)}"
                                }, status=status.HTTP_400_BAD_REQUEST)
                        
                        # Convert to GeoJSON
                        try:
                            geojson_data = gdf.__geo_interface__
                        except AttributeError:
                            logger.error("Failed to convert to GeoJSON: GeoDataFrame has no __geo_interface__ attribute")
                            return Response({
                                'error': 'Failed to convert to GeoJSON',
                                'detail': 'The file could not be converted to GeoJSON format.'
                            }, status=status.HTTP_400_BAD_REQUEST)
                        
                        # Ensure the GeoJSON has a proper type
                        if 'type' not in geojson_data:
                            geojson_data['type'] = 'FeatureCollection'
                        
                        # Ensure features exist
                        if 'features' not in geojson_data or not geojson_data['features']:
                            logger.warning("No features found in the input file")
                            return Response({
                                'error': 'No features found',
                                'detail': 'The uploaded file contains no valid geographic features.'
                            }, status=status.HTTP_400_BAD_REQUEST)
                        
                        # Add CRS information to the GeoJSON
                        geojson_data['crs'] = {
                            "type": "name",
                            "properties": {
                                "name": "urn:ogc:def:crs:EPSG::4326"
                            }
                        }
                        
                    except Exception as e:
                        logger.error(f"Error converting to GeoJSON: {str(e)}")
                        return Response({
                            'error': 'Failed to convert to GeoJSON',
                            'detail': str(e)
                        }, status=status.HTTP_400_BAD_REQUEST)
                    
                    # Return the GeoJSON data
                    return Response({
                        'geojson': geojson_data,
                        'message': f'{file_extension.upper()} file processed successfully'
                    }, status=status.HTTP_200_OK)
                    
                except Exception as e:
                    logger.error(f"Error processing file: {str(e)}")
                    return Response({
                        'error': 'Failed to process file',
                        'detail': str(e)
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
                
        except Exception as e:
            logger.error(f"Error in GeoUploadView: {str(e)}")
            return Response({
                'error': 'Server error',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class IsStaff(BasePermission):
    """
    Custom permission to only allow staff members to access the view.
    """
    def has_permission(self, request, view):
        try:
            token = request.META.get('HTTP_AUTHORIZATION', '').split(' ')[1]
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
            return payload.get('is_staff', False)
        except Exception as e:
            logger.error(f"Token validation error: {str(e)}")
            return False

class StaffDashboardView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        try:
            # Extract the token from the request
            auth_header = request.META.get('HTTP_AUTHORIZATION', '')
            if not auth_header:
                return Response(
                    {'error': 'Authorization header is required'}, 
                    status=status.HTTP_401_UNAUTHORIZED
                )
                
            token = auth_header.split(' ')[1]
            
            try:
                # Try to decode the token
                payload = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
                
                # Check if it's a staff token
                staff_id = payload.get('staff_id')
                if staff_id:
                    try:
                        # Get the staff user
                        staff = Staff.objects.get(id=staff_id)
                        
                        # Return staff data
                        return Response({
                            'status': 'success',
                            'message': 'Staff dashboard data retrieved successfully',
                            'data': {
                                'id': str(staff.id),
                                'username': staff.username,
                                'email': staff.email,
                                'first_name': staff.first_name,
                                'middle_name': staff.middle_name,
                                'last_name': staff.last_name,
                                'is_active': staff.is_active
                            }
                        })
                    except Staff.DoesNotExist:
                        return Response(
                            {'error': 'Staff user not found'}, 
                            status=status.HTTP_404_NOT_FOUND
                        )
                else:
                    return Response(
                        {'error': 'Not a staff token'}, 
                        status=status.HTTP_403_FORBIDDEN
                    )
                    
            except jwt.ExpiredSignatureError:
                return Response(
                    {'error': 'Token has expired'}, 
                    status=status.HTTP_401_UNAUTHORIZED
                )
            except jwt.InvalidTokenError:
                return Response(
                    {'error': 'Invalid token'}, 
                    status=status.HTTP_401_UNAUTHORIZED
                )
                
        except Exception as e:
            logger.error(f"Staff dashboard error: {str(e)}")
            return Response(
                {'error': str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        auth_header = request.headers.get('Authorization')
        if not auth_header or not auth_header.startswith('Bearer '):
            return False

        try:
            from rest_framework_simplejwt.tokens import AccessToken
            token = AccessToken(auth_header.split(' ')[1])
            return token.payload.get('is_admin', False)
        except Exception as e:
            logger.error(f"Token validation error: {str(e)}")
            return False

class ShapefileSubmissionView(APIView):
    """
    API view for submitting shapefiles drawn on the frontend map.
    """
    permission_classes = [AllowAny]
    parser_classes = (JSONParser,)
    
    def post(self, request, *args, **kwargs):
        try:
            # Extract data from request
            features = request.data.get('features', [])
            user_data = request.data.get('userData', {})
            
            if not features:
                return Response(
                    {"message": "No features provided"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get user from token or use anonymous user
            user = request.user
            if user.is_anonymous:
                # Try to get user from userData if available
                username = user_data.get('username')
                if username:
                    try:
                        user = User.objects.get(username=username)
                    except User.DoesNotExist:
                        # Create a temporary path for anonymous submissions
                        user = None
            
            # Create a unique directory for this submission
            submission_id = str(uuid.uuid4())
            submission_dir = os.path.join(settings.MEDIA_ROOT, 'shapefile_submissions', submission_id)
            os.makedirs(submission_dir, exist_ok=True)
            
            # Convert features to GeoDataFrame
            features_list = []
            for feature in features:
                # Extract geometry and properties
                geometry = feature.get('geometry', {})
                properties = feature.get('properties', {})
                
                # Create a GeoJSON feature
                features_list.append({
                    'type': 'Feature',
                    'geometry': geometry,
                    'properties': properties
                })
            
            # Create a GeoJSON FeatureCollection
            geojson_data = {
                'type': 'FeatureCollection',
                'features': features_list
            }
            
            # Save GeoJSON file
            geojson_path = os.path.join(submission_dir, 'submission.geojson')
            with open(geojson_path, 'w') as f:
                json.dump(geojson_data, f)
            
            # Create GeoDataFrame from GeoJSON
            gdf = gpd.GeoDataFrame.from_features(geojson_data['features'])
            
            # Save to different formats
            available_formats = []
            
            # Save as Shapefile
            try:
                shapefile_path = os.path.join(submission_dir, 'submission.shp')
                gdf.to_file(shapefile_path, driver='ESRI Shapefile')
                available_formats.append('shp')
            except Exception as e:
                logger.error(f"Error saving Shapefile: {str(e)}")
            
            # Save as KML
            try:
                kml_path = os.path.join(submission_dir, 'submission.kml')
                gdf.to_file(kml_path, driver='KML')
                available_formats.append('kml')
            except Exception as e:
                logger.error(f"Error saving KML: {str(e)}")
            
            # Save as GPX - Note: GPX doesn't support polygons
            # We'll skip GPX for polygon submissions
            has_polygons = any(feature.get('geometry', {}).get('type') == 'Polygon' for feature in features)
            if not has_polygons:
                try:
                    gpx_path = os.path.join(submission_dir, 'submission.gpx')
                    gdf.to_file(gpx_path, driver='GPX')
                    available_formats.append('gpx')
                except Exception as e:
                    logger.error(f"Error saving GPX: {str(e)}")
            
            # GeoJSON already saved
            available_formats.append('geojson')
            
            # Create database record
            submission = ShapefileSubmission.objects.create(
                user=user if user and not user.is_anonymous else None,
                proponent=user_data.get('name', 'Anonymous'),
                description=f"Submission with {len(features)} features",
                file_path=submission_dir,
                available_formats=available_formats
            )
            
            # Save polygons to the Polygons model for display on the map
            for feature in features:
                geometry = feature.get('geometry', {})
                properties = feature.get('properties', {})
                
                if geometry.get('type') == 'Polygon':
                    # Convert GeoJSON polygon to GEOS Polygon
                    coords = geometry.get('coordinates', [])[0]  # First ring of coordinates
                    geom = Polygon(coords)
                    
                    # Create Polygons record
                    Polygons.objects.create(
                        geometry=geom,
                        shape_length=properties.get('shape_length', 0),
                        shape_area=properties.get('shape_area', 0),
                        sitio=properties.get('sitio', ''),
                        barangay=properties.get('barangay', ''),
                        municipal=properties.get('municipal', ''),
                        assessed_by=properties.get('assessed_by', ''),
                        index_code=properties.get('index_code', ''),
                        proponent=properties.get('proponent', ''),
                        province=properties.get('province', ''),
                        type=properties.get('type', ''),
                        month=properties.get('month', datetime.datetime.now().month),
                        year=properties.get('year', datetime.datetime.now().year)
                    )
            
            return Response({
                "message": "Shapefile submitted successfully",
                "submission_id": submission.id,
                "available_formats": available_formats
            }, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            logger.error(f"Error in shapefile submission: {str(e)}")
            return Response(
                {"message": f"Error processing submission: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class DownloadShapefileView(APIView):
    """
    API view for downloading shapefiles in various formats.
    """
    permission_classes = [AllowAny]
    
    def get(self, request, submission_id, format_type):
        try:
            # Get the submission
            try:
                submission = ShapefileSubmission.objects.get(id=submission_id)
            except ShapefileSubmission.DoesNotExist:
                return Response(
                    {"message": "Submission not found"}, 
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Check if the requested format is available
            if format_type not in submission.available_formats:
                return Response(
                    {"message": f"Format {format_type} not available for this submission"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get the file path
            if format_type == 'shp':
                # For shapefiles, we need to zip multiple files
                temp_dir = tempfile.mkdtemp()
                zip_path = os.path.join(temp_dir, 'shapefile.zip')
                
                # Create a zip file with all shapefile components
                with zipfile.ZipFile(zip_path, 'w') as zipf:
                    for ext in ['.shp', '.shx', '.dbf', '.prj', '.cpg']:
                        file_path = os.path.join(submission.file_path, f'submission{ext}')
                        if os.path.exists(file_path):
                            zipf.write(file_path, f'submission{ext}')
                
                # Set up response with the zip file
                with open(zip_path, 'rb') as f:
                    response = HttpResponse(
                        f.read(),
                        content_type='application/zip'
                    )
                response['Content-Disposition'] = f'attachment; filename=shapefile.zip'
                
                # Clean up temp directory
                shutil.rmtree(temp_dir)
                
                return response
            else:
                # For other formats, just return the single file
                file_path = os.path.join(submission.file_path, f'submission.{format_type}')
                
                if not os.path.exists(file_path):
                    return Response(
                        {"message": f"File not found for format {format_type}"}, 
                        status=status.HTTP_404_NOT_FOUND
                    )
                
                # Set content type based on format
                content_types = {
                    'geojson': 'application/json',
                    'kml': 'application/vnd.google-earth.kml+xml',
                    'gpx': 'application/gpx+xml'
                }
                
                # Set up response with the file
                with open(file_path, 'rb') as f:
                    response = HttpResponse(
                        f.read(),
                        content_type=content_types.get(format_type, 'application/octet-stream')
                    )
                response['Content-Disposition'] = f'attachment; filename=submission.{format_type}'
                
                return response
                
        except Exception as e:
            logger.error(f"Error downloading shapefile: {str(e)}")
            return Response(
                {"message": f"Error downloading shapefile: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class GetShapefileSubmissionsView(APIView):
    """
    API view for fetching all shapefile submissions from the database.
    Returns the GeoJSON data for all submissions.
    """
    permission_classes = [AllowAny]
    
    def get(self, request):
        try:
            # Get all shapefile submissions
            submissions = ShapefileSubmission.objects.all().order_by('-submission_date')
            
            # Create a GeoJSON feature collection with all features from all submissions
            all_features = []
            
            for submission in submissions:
                # Get the GeoJSON file path
                geojson_path = None
                for format_type in submission.available_formats:
                    if format_type == 'geojson':
                        # Construct the path to the GeoJSON file
                        base_path = submission.file_path
                        geojson_path = f"{base_path}.geojson"
                        break
                
                if geojson_path and os.path.exists(geojson_path):
                    try:
                        # Read the GeoJSON file
                        with open(geojson_path, 'r') as f:
                            geojson_data = json.load(f)
                            
                        # Add submission metadata to each feature's properties
                        if 'features' in geojson_data:
                            for feature in geojson_data['features']:
                                if 'properties' not in feature:
                                    feature['properties'] = {}
                                
                                # Add submission metadata
                                feature['properties']['submission_id'] = str(submission.id)
                                feature['properties']['submission_date'] = submission.submission_date.strftime('%Y-%m-%d %H:%M')
                                feature['properties']['proponent'] = submission.proponent or ''
                                feature['properties']['description'] = submission.description or ''
                                feature['properties']['username'] = submission.user.username
                                
                                # Add the feature to our collection
                                all_features.append(feature)
                    except Exception as e:
                        logger.error(f"Error reading GeoJSON file {geojson_path}: {str(e)}")
            
            # Create the final GeoJSON feature collection
            feature_collection = {
                'type': 'FeatureCollection',
                'features': all_features
            }
            
            return Response(feature_collection, status=status.HTTP_200_OK)
            
        except Exception as e:
            logger.error(f"Error fetching shapefile submissions: {str(e)}")
            return Response(
                {"message": f"Error fetching shapefile submissions: {str(e)}"}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
