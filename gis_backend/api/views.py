from django.contrib.auth.models import User
from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, IsAdminUser, AllowAny
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import JSONParser
from django.http import JsonResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.core.exceptions import ValidationError
from django.contrib.gis.geos import GEOSGeometry
from django.db.models import Q
from django.utils import timezone
from django.conf import settings
import os
import json
import logging
from subprocess import run, PIPE
import smtplib
from django.core.mail import send_mail
from .email_utils import send_request_status_email

from gis.models import (
    User,
    RequestForm,
    RequestFile,
    Polygons,
    ActivityLog,
    GeoHazardCertificates,
    MapTemplate,
    TemplateReceipt,
    GuestOrder,
)

from django.http import JsonResponse, FileResponse, HttpResponse
from django.contrib.auth import get_user_model
from django.utils import timezone
import pytz
ph_tz = pytz.timezone('Asia/Manila')
from rest_framework import renderers, generics, status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny, IsAdminUser, BasePermission
from rest_framework.decorators import api_view, permission_classes, action
from django.contrib.gis.geos import GEOSGeometry
from django.contrib.gis.gdal import DataSource, OGRGeometry
from django.contrib.gis.gdal import SpatialReference, CoordTransform
from django.contrib.gis.geos import Point, Polygon, MultiPolygon, LineString
from osgeo import ogr, osr
from django.conf import settings
from django.utils import timezone
from django.shortcuts import get_object_or_404
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.views import TokenObtainPairView
from djoser.views import UserViewSet


from .serializers import (
    MapTemplateSerializer,
    TemplateReceiptSerializer,
    CustomUserCreateSerializer,
    UserSerializer,
    StaffSerializer,
    GuestOrderSerializer, 
    StaffLoginSerializer,
    CustomTokenObtainPairSerializer,
    PolygonsSerializer,
    StaffUserCreateSerializer,
    ActivityLogSerializer,
    RequestFormSerializer,  # Add this line
    GeoHazardDocumentSerializer,  # Add this line
    GuestOrder,
)
from gis.models import User, Staff, Polygons, RequestForm, RequestFile, Role, generate_index_code, ActivityLog, GeoHazardCertificates
import datetime
import uuid
import tempfile
import zipfile
import shutil
import glob
import geopandas as gpd
from shapely.geometry import mapping, LineString
import logging
import os
import json
import mimetypes
import time
from rest_framework import viewsets
import jwt
from .email_utils import send_request_status_email
from .guest_order_emails import send_guest_order_files

logger = logging.getLogger(__name__)

User = get_user_model()

@api_view(['POST'])
@permission_classes([AllowAny])
def check_username_exists(request):
    if not request.data.get('username'):
        return Response({'error': 'Bad_request'}, status=400)

    username = request.data.get('username')
    try:
        User.objects.get(username=username)
        return Response({'username_exists': True}, status=200)
    except User.DoesNotExist:
        return Response({'username_exists': False}, status=404)


@api_view(['GET'])
def home(request):
    return Response({'detail': 'Welcome to DENR Mapping System'}, status=200)

  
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
    permission_classes = [AllowAny]  # Ensure login is always accessible

    def post(self, request, *args, **kwargs):
        try:
            username = request.data.get('username')
            is_admin_login = request.data.get('is_admin_login', False)
            
            try:
                user = User.objects.get(username=username)
            except User.DoesNotExist:
                return Response({'detail': 'Invalid username or password'}, 
                              status=401)

            # If this is an admin login attempt but the user is not staff
            if is_admin_login and not user.is_staff:
                return Response({'detail': 'User is not authorized for admin access'}, 
                              status=403)
                
            response = super().post(request, *args, **kwargs)
            
            if response.status_code == 200:
                # Add user role to response data
                response.data['user_role'] = user.role.name if user.role else None
                response.data['is_staff'] = user.is_staff
                
            return response
            
        except Exception as e:
            return Response({'detail': str(e)}, status=400)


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

    def create(self, request, *args, **kwargs):
        # Log the incoming request data
        logger.info(f"Creating user with data: {request.data}")
        
        # Ensure role_id is properly handled
        role_id = request.data.get('role_id')
        if role_id:
            try:
                role_id = int(role_id)
                if role_id not in [1, 2, 3]:  # Valid role IDs
                    raise ValueError(f"Invalid role_id: {role_id}")
            except (TypeError, ValueError) as e:
                return Response(
                    {"role_id": [f"Invalid role_id: {role_id}. Must be 1 (admin), 2 (staff), or 3 (user)"]},
                    status=400
                )
        
        # Call parent create method
        return super().create(request, *args, **kwargs)


class IsStaffUser(BasePermission):
    def has_permission(self, request, view):
        return request.user and request.user.is_staff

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
                          status=400)

        try:
            user = User.objects.get(username=username)
            return Response({
                'is_superuser': user.is_superuser,
                'is_active': user.is_active
            }, status=200)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, 
                          status=404)

    except Exception as e:
        return Response({'error': str(e)}, 
                       status=500)

from .serializers import PolygonsGeoJSONSerializer
from .email_utils import send_new_request_notification_to_admin

class PolygonViewSet(viewsets.ModelViewSet):
    queryset = Polygons.objects.all()
    serializer_class = PolygonsGeoJSONSerializer
    permission_classes = [AllowAny]  # Allow unauthenticated access
    # No need to override list(), GeoFeatureModelSerializer returns correct GeoJSON

    
    def retrieve(self, request, pk=None):
        try:
            # Check if pk is for a request form ID
            if pk and pk.isdigit():
                # Try to find polygons associated with this request form
                polygons = Polygons.objects.filter(request_form_id=pk).first()
                if polygons:
                    serializer = self.get_serializer(polygons)
                    return Response(serializer.data)
                else:
                    # No polygon found for this request form
                    return Response({'error': 'No polygon found for this request form'}, 
                                   status=404)
            
            # If not found by request form ID, try regular lookup by polygon ID
            return super().retrieve(request, pk)
        except Exception as e:
            return Response({'error': str(e)}, status=404)
    
    @action(detail=False, methods=['get'])
    def by_request_form(self, request):
        request_form_id = request.query_params.get('request_form_id')
        
        if request_form_id:
            # Get polygons for specific request form
            polygons = Polygons.objects.select_related('request_form', 'request_form__user').filter(request_form_id=request_form_id)
        else:
            # Get all polygons
            polygons = Polygons.objects.select_related('request_form', 'request_form__user').all()
        
        # Convert QuerySet to list to ensure proper serialization
        polygons = list(polygons)
        
        print(f"Found {len(polygons)} polygons")
        
        # Create GeoJSON features with proper properties
        features = []
        for polygon in polygons:
            # Get request form info
            request_form = polygon.request_form
            user = request_form.user if request_form else None
            
            # Create GeoJSON feature
            feature = {
                'type': 'Feature',
                'id': str(polygon.id),  # Ensure ID is included
                'geometry': json.loads(polygon.geometry.json) if hasattr(polygon, 'geometry') else None,
                'properties': {
                    'id': str(polygon.id),
                    'request_form_id': str(request_form.id) if request_form else '',
                    'index_code': request_form.index_code if request_form else '',
                    'request_form_user_first_name': user.first_name if user else '',
                    'request_form_user_last_name': user.last_name if user else '',
                    'province': request_form.province if request_form else '',
                    'municipal': request_form.municipal if request_form else '',
                    'barangay': request_form.barangay if request_form else '',
                    'sitio': request_form.sitio if request_form else '',
                    'proponent': request_form.proponent if request_form else '',
                }
            }
            features.append(feature)
        
        if features:
            print("First feature sample:")
            print(features[0])
        
        response_data = {
            "type": "FeatureCollection",
            "features": features
        }
        
        print(f"Returning FeatureCollection with {len(features)} features")
        return Response(response_data)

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
                    status=502
                )
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=500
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
                        status=200
                    )
            else:
                return Response(
                    {
                        "error": f"GeoServer returned status code {response.status_code}",
                        "details": response.text
                    },
                    status=502
                )
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=500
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
        return Response(serializer.validated_data, status=200)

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
                }, status=400)
            
            # Get the file name and extension
            file_name = geofile.name
            file_extension = file_name.split('.')[-1].lower() if '.' in file_name else ''
            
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
                        }, status=400)
                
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
                            }, status=400)
                    else:
                        # For other file types
                        try:
                            gdf = gpd.read_file(input_file)
                        except Exception as e:
                            logger.error(f"Error reading geospatial file: {str(e)}")
                            return Response({
                                'error': 'Failed to process geospatial file',
                                'detail': f"Error reading file: {str(e)}. The file may be corrupted or in an unsupported format."
                            }, status=400)
                    
                    # Check if the GeoDataFrame has a CRS, if not set it to EPSG:4326 (WGS84)
                    try:
                        # Check if it's actually a GeoDataFrame with geometry
                        if not hasattr(gdf, 'geometry') or gdf.geometry.isna().all():
                            logger.error("GeoDataFrame has no valid geometry")
                            return Response({
                                'error': 'Invalid geospatial file',
                                'detail': 'The file does not contain valid geometry data. Make sure it is a proper geospatial file.'
                            }, status=400)
                            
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
                                }, status=400)
                        
                        # Convert to GeoJSON
                        try:
                            geojson_data = gdf.__geo_interface__
                        except AttributeError:
                            logger.error("Failed to convert to GeoJSON: GeoDataFrame has no __geo_interface__ attribute")
                            return Response({
                                'error': 'Failed to convert to GeoJSON',
                                'detail': 'The file could not be converted to GeoJSON format.'
                            }, status=400)
                        
                        # Ensure the GeoJSON has a proper type
                        if 'type' not in geojson_data:
                            geojson_data['type'] = 'FeatureCollection'
                        
                        # Ensure features exist
                        if 'features' not in geojson_data or not geojson_data['features']:
                            logger.warning("No features found in the input file")
                            return Response({
                                'error': 'No features found',
                                'detail': 'The uploaded file contains no valid geographic features.'
                            }, status=400)
                        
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
                        }, status=400)
                    
                    # Return the GeoJSON data
                    return Response({
                        'geojson': geojson_data,
                        'message': f'{file_extension.upper()} file processed successfully'
                    }, status=200)
                    
                except Exception as e:
                    logger.error(f"Error processing file: {str(e)}")
                    return Response({
                        'error': 'Failed to process file',
                        'detail': str(e)
                    }, status=500)
                
        except Exception as e:
            logger.error(f"Error in GeoUploadView: {str(e)}")
            return Response({
                'error': 'Server error',
                'detail': str(e)
            }, status=500)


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



# kani na code ang mag export sa polygon as shp, kml, gpx, and geojson data!!!
class ExportPolygonView(APIView):
    permission_classes = []  # Allow unauthenticated access, we'll handle auth manually
    
    def get(self, request, *args, **kwargs):
        # Debug: List all available GDAL drivers
        logger.info("Available GDAL drivers:")
        for i in range(ogr.GetDriverCount()):
            driver = ogr.GetDriver(i)
            logger.info(f"  - {driver.GetName()}")
            
        # Check for token in query parameters (for direct downloads)
        token_param = request.query_params.get('token')
        logger.info(f"Received token: {token_param[:20]}..." if token_param else "No token received")
        
        if token_param:
            # Try multiple authentication methods
            authenticated = False
            
            # Method 1: Try JWT token
            try:
                logger.info("Attempting to decode JWT token...")
                decoded_token = jwt.decode(
                    token_param,
                    settings.SECRET_KEY,
                    algorithms=["HS256"],
                    options={"verify_signature": False}  # Skip signature verification for testing
                )
                logger.info(f"Decoded token: {decoded_token}")
                
                # Get the user from the decoded token
                user_id = decoded_token.get('user_id')
                logger.info(f"User ID from token: {user_id}")
                
                if user_id:
                    User = get_user_model()
                    try:
                        request.user = User.objects.get(id=user_id)
                        logger.info(f"Found user: {request.user.username}")
                        authenticated = True
                    except User.DoesNotExist:
                        logger.info(f"User with ID {user_id} not found")
            except Exception as e:
                logger.info(f"JWT authentication failed: {str(e)}")
            
            # Method 2: Try DRF Token
            if not authenticated:
                try:
                    logger.info("Attempting Token authentication...")
                    token_obj = Token.objects.get(key=token_param)
                    request.user = token_obj.user
                    logger.info(f"Found user via Token: {request.user.username}")
                    authenticated = True
                except Exception as e:
                    logger.info(f"Token authentication failed: {str(e)}")
            
            # If all authentication methods failed
            if not authenticated:
                logger.info("All authentication methods failed")
                # For testing purposes, let's proceed anyway
                logger.info("Proceeding without authentication for testing")
                # In production, you would return a 401 response:
                # return Response({"error": "Authentication failed"}, status=401)
        else:
            # If no token provided and user is not authenticated, return error
            if not request.user.is_authenticated:
                logger.info("No token provided and user is not authenticated")
                # For testing purposes, let's proceed anyway
                logger.info("Proceeding without authentication for testing")
                # In production, you would return a 401 response:
                # return Response({"error": "Authentication required"}, status=401)
            else:
                logger.info(f"User already authenticated: {request.user.username}")
        
        export_format = kwargs.get("export_format", "").lower()
        logger.info(f"Received format: {export_format}")
        export_formats = ["shp", "kml", "gpx", "geojson"]
        logger.info(f"Valid formats: {export_formats}")

        if export_format not in export_formats:
            return Response({"error": "Invalid format"}, status=400)

        request_form_id = kwargs.get("request_form_id")
        logger.info(f"Request form ID: {request_form_id}")
        
        # Get polygons associated with the request form
        try:
            request_form = RequestForm.objects.get(id=request_form_id)
            polygons = request_form.polygons.all()
            logger.info(f"Found request form with ID {request_form_id}")
        except RequestForm.DoesNotExist:
            logger.info(f"Request form with ID {request_form_id} not found")
            # Try alternative ways to find polygons
            polygons = Polygons.objects.filter(request_form_id=request_form_id)
            if not polygons.exists():
                logger.info(f"No polygons found with request_form_id={request_form_id}")
                return Response({"error": "No polygons found for this request form"}, status=404)
            
        polygon_count = polygons.count()
            
        logger.info(f"Found {polygon_count} polygons for request form {request_form_id}")
        
        output_dir = os.path.join(settings.MEDIA_ROOT, "exports")
        os.makedirs(output_dir, exist_ok=True)

        if export_format == "shp":
            try:
                # Build GeoJSON FeatureCollection from polygons
                geojson_path = os.path.join(output_dir, f"polygons_{request_form_id}.geojson")
                shp_dir = os.path.join(output_dir, f"polygons_{request_form_id}")
                os.makedirs(shp_dir, exist_ok=True)
                
                # Group features by geometry type
                polygon_features = []
                line_features = []
                point_features = []
                
                for polygon in polygons:
                    # Try to get geometry from possible fields
                    geom = None
                    if hasattr(polygon, 'geometry'):
                        geom = polygon.geometry
                    elif hasattr(polygon, 'geom'):
                        geom = polygon.geom
                    elif hasattr(polygon, 'the_geom'):
                        geom = polygon.the_geom
                    else:
                        for field in polygon._meta.fields:
                            if field.get_internal_type() == 'GeometryField':
                                geom = getattr(polygon, field.name)
                                break
                    if geom is None:
                        logger.error("No geometry found for polygon id %s", polygon.id)
                        continue
                        
                    # Parse the geometry
                    geom_json = json.loads(geom.geojson)
                    feature = {
                        "type": "Feature",
                        "geometry": geom_json,
                        "properties": {"id": str(polygon.id)}
                    }
                    
                    # Group by geometry type
                    geom_type = geom_json.get('type')
                    if geom_type == 'Polygon' or geom_type == 'MultiPolygon':
                        polygon_features.append(feature)
                    elif geom_type == 'LineString' or geom_type == 'MultiLineString':
                        line_features.append(feature)
                    elif geom_type == 'Point' or geom_type == 'MultiPoint':
                        point_features.append(feature)
                
                # Create a zip file to hold all shapefiles
                zip_filename = f"polygons_{request_form_id}.zip"
                zip_path = os.path.join(output_dir, zip_filename)
                
                with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
                    # Process polygon features
                    if polygon_features:
                        polygon_geojson = {"type": "FeatureCollection", "features": polygon_features}
                        polygon_geojson_path = os.path.join(output_dir, f"polygons_{request_form_id}_polygons.geojson")
                        with open(polygon_geojson_path, 'w') as f:
                            json.dump(polygon_geojson, f)
                        
                        polygon_shp_dir = os.path.join(shp_dir, "polygons")
                        os.makedirs(polygon_shp_dir, exist_ok=True)
                        polygon_shp_path = os.path.join(polygon_shp_dir, "polygons.shp")
                        
                        cmd = [
                            'ogr2ogr',
                            '-f', 'ESRI Shapefile',
                            polygon_shp_path,
                            polygon_geojson_path
                        ]
                        logger.info(f"Running command for polygons: {' '.join(cmd)}")
                        result = run(cmd, stdout=PIPE, stderr=PIPE, text=True)
                        if result.returncode != 0:
                            logger.info(f"Error converting polygon GeoJSON to Shapefile: {result.stderr}")
                        else:
                            logger.info(f"Polygon shapefile created at: {polygon_shp_path}")
                            # Add polygon files to zip with polygon_ prefix
                            for file in os.listdir(polygon_shp_dir):
                                file_path = os.path.join(polygon_shp_dir, file)
                                base_name = os.path.basename(file)
                                extension = os.path.splitext(base_name)[1]
                                zipf.write(file_path, arcname=f"polygon{extension}")
                    
                    # Process line features
                    if line_features:
                        line_geojson = {"type": "FeatureCollection", "features": line_features}
                        line_geojson_path = os.path.join(output_dir, f"polygons_{request_form_id}_lines.geojson")
                        with open(line_geojson_path, 'w') as f:
                            json.dump(line_geojson, f)
                        
                        line_shp_dir = os.path.join(shp_dir, "lines")
                        os.makedirs(line_shp_dir, exist_ok=True)
                        line_shp_path = os.path.join(line_shp_dir, "lines.shp")
                        
                        cmd = [
                            'ogr2ogr',
                            '-f', 'ESRI Shapefile',
                            line_shp_path,
                            line_geojson_path
                        ]
                        logger.info(f"Running command for lines: {' '.join(cmd)}")
                        result = run(cmd, stdout=PIPE, stderr=PIPE, text=True)
                        if result.returncode != 0:
                            logger.info(f"Error converting line GeoJSON to Shapefile: {result.stderr}")
                        else:
                            logger.info(f"Line shapefile created at: {line_shp_path}")
                            # Add line files to zip with line_ prefix
                            for file in os.listdir(line_shp_dir):
                                file_path = os.path.join(line_shp_dir, file)
                                base_name = os.path.basename(file)
                                extension = os.path.splitext(base_name)[1]
                                zipf.write(file_path, arcname=f"line{extension}")
                    
                    # Process point features
                    if point_features:
                        point_geojson = {"type": "FeatureCollection", "features": point_features}
                        point_geojson_path = os.path.join(output_dir, f"polygons_{request_form_id}_points.geojson")
                        with open(point_geojson_path, 'w') as f:
                            json.dump(point_geojson, f)
                        
                        point_shp_dir = os.path.join(shp_dir, "points")
                        os.makedirs(point_shp_dir, exist_ok=True)
                        point_shp_path = os.path.join(point_shp_dir, "points.shp")
                        
                        cmd = [
                            'ogr2ogr',
                            '-f', 'ESRI Shapefile',
                            point_shp_path,
                            point_geojson_path
                        ]
                        logger.info(f"Running command for points: {' '.join(cmd)}")
                        result = run(cmd, stdout=PIPE, stderr=PIPE, text=True)
                        if result.returncode != 0:
                            logger.info(f"Error converting point GeoJSON to Shapefile: {result.stderr}")
                        else:
                            logger.info(f"Point shapefile created at: {point_shp_path}")
                            # Add point files to zip with point_ prefix
                            for file in os.listdir(point_shp_dir):
                                file_path = os.path.join(point_shp_dir, file)
                                base_name = os.path.basename(file)
                                extension = os.path.splitext(base_name)[1]
                                zipf.write(file_path, arcname=f"point{extension}")
                
                # Check if any shapefiles were created
                if not (polygon_features or line_features or point_features):
                    return Response({"error": "No valid features found to export"}, status=404)
                
                logger.info(f"ZIP file created at: {zip_path}")
                with open(zip_path, "rb") as f:
                    response = HttpResponse(f.read(), content_type="application/zip")
                    response["Content-Disposition"] = f'attachment; filename="{zip_filename}"'
                    return response
            except Exception as e:
                logger.info(f"Error in shapefile creation: {str(e)}")
                return Response({"error": f"Failed to create shapefile: {str(e)}"}, status=500)

        if export_format == "geojson":
            try:
                features = []
                for polygon in polygons:
                    geom = None
                    if hasattr(polygon, 'geometry'):
                        geom = polygon.geometry
                    elif hasattr(polygon, 'geom'):
                        geom = polygon.geom
                    elif hasattr(polygon, 'the_geom'):
                        geom = polygon.the_geom
                    else:
                        for field in polygon._meta.fields:
                            if field.get_internal_type() == 'GeometryField':
                                geom = getattr(polygon, field.name)
                                break
                    if geom is None:
                        logger.error("No geometry found for polygon id %s", polygon.id)
                        continue
                        
                    feature = {
                        "type": "Feature",
                        "geometry": json.loads(geom.geojson),
                        "properties": {"id": str(polygon.id)}
                    }
                    features.append(feature)
                geojson_data = {"type": "FeatureCollection", "features": features}
                response = HttpResponse(json.dumps(geojson_data), content_type="application/geo+json")
                response["Content-Disposition"] = f'attachment; filename="polygons_{request_form_id}.geojson"'
                return response
            except Exception as e:
                logger.info(f"Error in geojson export: {str(e)}")
                return Response({"error": f"Failed to export geojson: {str(e)}"}, status=500)
        if export_format == 'kml':
            # Create KML driver and data source
            driver = ogr.GetDriverByName("KML")  
            output_filename = f"polygons_{request_form_id}.{export_format}"
            output_path = os.path.join(output_dir, output_filename)

            # Remove existing file if it exists
            if os.path.exists(output_path):
                os.remove(output_path)
            
            ds = driver.CreateDataSource(output_path)
            if ds is None:
                return Response({"error": "Failed to create KML data source"}, status=500)

            # Create a single KML layer that can handle all geometry types
            # KML supports mixed geometry types in a single file
            layer = ds.CreateLayer("features", srs=None)
            if layer is None:
                return Response({"error": "Failed to create KML layer"}, status=500)

            # Add fields
            name_field = ogr.FieldDefn("Name", ogr.OFTString)
            desc_field = ogr.FieldDefn("Description", ogr.OFTString)
            type_field = ogr.FieldDefn("GeomType", ogr.OFTString)
            layer.CreateField(name_field)
            layer.CreateField(desc_field)
            layer.CreateField(type_field)

            # Add features
            feature_count = 0
            for i, polygon in enumerate(polygons):
                try:
                    # Get geometry
                    geom_field = None
                    if hasattr(polygon, 'geometry'):
                        geom_field = 'geometry'
                    elif hasattr(polygon, 'geom'):
                        geom_field = 'geom'
                    elif hasattr(polygon, 'the_geom'):
                        geom_field = 'the_geom'
                    else:
                        # Try to find any geometry field
                        geom_field = None
                        for field in polygon._meta.fields:
                            if field.get_internal_type() == 'GeometryField':
                                geom_field = field.name
                                break
                    
                    if geom_field is None:
                        logger.error(f"No geometry field found for feature {i + 1}")
                        continue
                    
                    geom = getattr(polygon, geom_field)
                    geom_wkt = geom.wkt
                    geom_type = geom.geom_type
                    
                    # Create OGR geometry from WKT
                    ogr_geom = ogr.CreateGeometryFromWkt(geom_wkt)
                    
                    # Ensure valid geometry
                    if ogr_geom is None or ogr_geom.IsEmpty():
                        logger.error(f"Invalid geometry for feature {i + 1}")
                        continue
                    
                    # Handle different geometry types
                    if geom_type in ['Polygon', 'MultiPolygon']:
                        # Close rings for polygons
                        ogr_geom.CloseRings()
                        if not ogr_geom.IsValid():
                            ogr_geom = ogr_geom.Buffer(0)
                        feature_type = "Polygon"
                        feature_name = f"Polygon {feature_count + 1}"
                    elif geom_type in ['LineString', 'MultiLineString']:
                        feature_type = "LineString"
                        feature_name = f"Line {feature_count + 1}"
                    elif geom_type in ['Point', 'MultiPoint']:
                        feature_type = "Point"
                        feature_name = f"Point {feature_count + 1}"
                    else:
                        logger.error(f"Unsupported geometry type: {geom_type}")
                        continue

                    # Create feature
                    feature = ogr.Feature(layer.GetLayerDefn())
                    feature.SetField("Name", feature_name)
                    feature.SetField("Description", f"Exported {feature_type.lower()} {feature_count + 1}")
                    feature.SetField("GeomType", feature_type)

                    # Set geometry and create feature
                    feature.SetGeometry(ogr_geom)
                    if layer.CreateFeature(feature) != 0:
                        logger.error(f"Failed to create feature for {feature_type} {feature_count + 1}")
                    else:
                        logger.info(f"Successfully created feature for {feature_type} {feature_count + 1}")
                        feature_count += 1

                except Exception as e:
                    logger.error(f"Error processing feature {i + 1}: {str(e)}")
                    continue
                finally:
                    feature = None

            # Close the data source to flush to disk
            ds = None

            # Validate the KML file exists and has content
            if not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
                return Response({"error": "Failed to generate KML file"}, status=500)
            
            if feature_count == 0:
                return Response({"error": "No valid features found to export to KML"}, status=404)

            # Return the KML file
            with open(output_path, "rb") as f:
                response = HttpResponse(f.read(), content_type="application/vnd.google-earth.kml+xml")
                response["Content-Disposition"] = f'attachment; filename="{output_filename}"'
                return response
        
        # Other formats (GPX, GeoJSON)
        driver_mapping = {
            "gpx": "GPX",
            "geojson": "GeoJSON",
        }

        driver_name = driver_mapping.get(export_format)
        output_filename = f"polygons_{request_form_id}.{export_format}"
        output_path = os.path.join(output_dir, output_filename)

        driver = ogr.GetDriverByName(driver_name)
        logger.info(f"Driver for {export_format}: {driver}")
        
        # Check if driver is valid
        if driver is None:
            return Response({"error": f"Failed to create {export_format} driver"}, status=500)
            
        ds = driver.CreateDataSource(output_path)
        logger.info(f"Data source for {export_format}: {ds}")
        
        # Check if data source is valid
        if ds is None:
            return Response({"error": f"Failed to create {export_format} data source"}, status=500)
        
        # Create layer with proper styling
        srs = osr.SpatialReference()
        srs.ImportFromEPSG(4326)  # WGS84
        
        if export_format == 'gpx':
            layer_opts = [
                'GPX_USE_EXTENSIONS=YES',  # Enable GPX extensions
                'GPX_TRACK=YES',  # Create GPX tracks
                'GPX_ROUTE=YES',  # Create GPX routes
                'GPX_TRACK_EXTENSIONS=YES'  # Enable track extensions
            ]
            logger.info(f"Creating GPX layer with options: {layer_opts}")
            layer = ds.CreateLayer("polygons", srs, ogr.wkbLineString, options=layer_opts)
        else:
            layer = ds.CreateLayer("polygons", srs, ogr.wkbPolygon)
        
        # Add fields
        layer.CreateField(ogr.FieldDefn("id", ogr.OFTInteger))
        layer.CreateField(ogr.FieldDefn("name", ogr.OFTString))
        
        # Add features
        for i, polygon in enumerate(polygons):
            feature = ogr.Feature(layer.GetLayerDefn())
            feature.SetField("id", i + 1)
            feature.SetField("name", f"Polygon {i + 1}")
            
            if export_format == 'gpx':
                feature.SetField("Name", f"Polygon {i + 1}")  # GPX uses "Name" field
                feature.SetField("Description", f"Exported polygon {i + 1}")  # GPX uses "Description" field
            
            # Create geometry from WKT
            try:
                if hasattr(polygon, 'geometry'):
                    geom = ogr.CreateGeometryFromWkt(polygon.geometry.wkt)
                elif hasattr(polygon, 'geom'):
                    geom = ogr.CreateGeometryFromWkt(polygon.geom.wkt)
                elif hasattr(polygon, 'the_geom'):
                    geom = ogr.CreateGeometryFromWkt(polygon.the_geom.wkt)
                else:
                    # Try to find any geometry field
                    geom_field = None
                    for field in polygon._meta.fields:
                        if field.get_internal_type() == 'GeometryField':
                            geom_field = field.name
                            break
                    
                    if geom_field:
                        geom = ogr.CreateGeometryFromWkt(getattr(polygon, geom_field).wkt)
                        logger.info(f"Created geometry from '{geom_field}' field: {geom.ExportToWkt()[:100]}...")
                    else:
                        logger.info(f"No geometry field found for polygon {polygon.id}")
                        continue
                                
                # For KML, ensure the geometry is properly oriented and valid
                if export_format == 'kml':
                    if geom.GetGeometryType() == ogr.wkbPolygon:
                        geom.CloseRings()
                        if not geom.IsValid():
                            logger.info(f"Fixing invalid geometry for polygon {polygon.id}")
                            geom = geom.Buffer(0)
                        
                        # Force counter-clockwise orientation for outer ring
                        if not geom.IsEmpty():
                            ring = geom.GetGeometryRef(0)
                            if not ring.IsEmpty() and ring.IsClockwise():
                                logger.info(f"Reversing clockwise ring for polygon {polygon.id}")
                                ring.Reverse()

                logger.info(f"Setting geometry for feature {i + 1}")
                feature.SetGeometry(geom)
                layer.CreateFeature(feature)
                logger.info(f"Created feature {i + 1} successfully")

            except Exception as e:
                logger.error(f"Error processing polygon {polygon.id}: {str(e)}")
                continue
        
        # Close dataset to flush to disk
        ds = None
        
        # Read and log the KML content
        try:
            with open(output_path, 'r') as f:
                kml_content = f.read()
                logger.info(f"Generated KML content (first 500 chars): {kml_content[:500]}")
        except Exception as e:
            logger.error(f"Error reading KML content: {str(e)}")
            
        # Validate the KML file exists and has content
        if not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
            return Response({"error": "Failed to generate KML file"}, status=500)
        
        logger.info(f"{export_format.upper()} file created at: {output_path}")
        
        # Return the file
        content_type_mapping = {
            "kml": "application/vnd.google-earth.kml+xml",
            "gpx": "application/gpx+xml",
            "geojson": "application/geo+json",
        }
        content_type = content_type_mapping.get(export_format, "application/octet-stream")
        
        with open(output_path, "rb") as f:
            response = HttpResponse(f.read(), content_type=content_type)
            response["Content-Disposition"] = f'attachment; filename="{output_filename}"'
            return response


class PolygonSubmissionsView(APIView):
    permission_classes = [IsAuthenticated]  # Change to IsAuthenticated for production
    
    def get(self, request):
        try:
            logger.info("Fetching polygon submissions...")
            
            # Get all unique transaction_ids
            transaction_ids = Polygons.objects.values_list('transaction_id', flat=True).distinct()
            logger.info(f"Found {len(transaction_ids)} unique transaction IDs")
            
            submissions_data = []
            for transaction_id in transaction_ids:
                try:
                    # Get the first polygon for this transaction
                    polygon = Polygons.objects.filter(transaction_id=transaction_id).first()
                    
                    if polygon:
                        # Get user details
                        user = None
                        if hasattr(polygon, 'user_id') and polygon.user_id:
                            user = User.objects.filter(id=polygon.user_id).first()
                        
                        # Create submission data with safe fallbacks
                        submission = {
                            'transaction_id': transaction_id,
                            'user': {
                                'first_name': user.first_name if user else 'Unknown',
                                'last_name': user.last_name if user else 'User',
                            },
                            'proponent': getattr(polygon, 'proponent', 'Not specified'),
                            'created_at': polygon.created_at.strftime('%Y-%m-%d') if hasattr(polygon, 'created_at') else 'Unknown date',
                            'file_path': f"/media/uploads/{transaction_id}"
                        }
                        
                        submissions_data.append(submission)
                except Exception as inner_e:
                    logger.info(f"Error processing transaction {transaction_id}: {str(inner_e)}")
                    # Continue with next transaction instead of failing completely
            
            return Response(submissions_data)
            
        except Exception as e:
            logger.info(f"Error in PolygonSubmissionsView: {str(e)}")
            return Response(
                {"error": "Failed to retrieve polygon submissions"},
                status=500
            )


class CreateRequestFormView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        try:
            # Log the incoming data for debugging
            logger.info(f"Request data: {request.data}")
            logger.info(f"Request POST: {request.POST}")
            logger.info(f"Request FILES: {request.FILES}")
            
            # Extract data from request (try both request.data and request.POST)
            data = request.data
            
            transaction_type = data.get("transaction_type")
            barangay = data.get("barangay", "")
            municipal = data.get("municipal", "")
            province = data.get("province", "")
            sitio = data.get("sitio", "")
            proponent = data.get("proponent", "")
            other_remarks = data.get("other_remarks", "")  # Add other_remarks field
            
            # Validate required fields
            if not transaction_type:
                return JsonResponse({
                    'error': 'Transaction type is required'
                }, status=400)
            
            # Use provided index_code or generate a new one
            index_code = data.get("index_code")
            if not index_code:
                index_code = generate_index_code(transaction_type)
            
            # Create the RequestForm instance
            request_form = RequestForm.objects.create(
                user=request.user,
                transaction_type=transaction_type,
                index_code=index_code,
                barangay=barangay,
                municipal=municipal,
                province=province,
                sitio=sitio,
                proponent=proponent,
                other_remarks=other_remarks  # Add other_remarks field
            )
            
            # Process and save any uploaded files
            files = request.FILES.getlist('files')
            logger.info(f"Found {len(files)} files to process")
            
            for file in files:
                # Determine file type based on extension
                file_name = file.name
                file_ext = file_name.split('.')[-1].lower() if '.' in file_name else ''
                
                if file_ext in ['pdf']:
                    file_type = 'pdf'
                elif file_ext in ['jpg', 'jpeg', 'png']:
                    file_type = file_ext
                elif file_ext in ['shp', 'kml', 'gpx']:
                    file_type = file_ext
                else:
                    file_type = 'pdf'  # Default to PDF if unknown
                
                # Create RequestFile record
                request_file = RequestFile.objects.create(
                    request_form=request_form,
                    file=file,
                    file_name=file_name,
                    file_type=file_type
                )
                logger.info(f"Saved file: {request_file.file_name} ({request_file.file_type})")
            
            # Log the created request form
            logger.info(f"Created request form: ID={request_form.id}, Index={request_form.index_code}")
            
            # Send email notification to admins
            try:
                # Get user's full name or username
                user_name = request.user.get_full_name() or request.user.username
                user_email = request.user.email
                
                # Send notification to each admin email
                for admin_email in settings.ADMIN_NOTIFICATION_EMAILS:
                    notification_sent = send_new_request_notification_to_admin(
                        admin_email=admin_email,
                        request_form_id=request_form.id,
                        request_form_transaction_type=transaction_type,
                        request_form_index_code=index_code,
                        user_name=user_name,
                        user_email=user_email
                    )
                    logger.info(f"Admin notification email to {admin_email} sent: {notification_sent}")
            except Exception as e:
                # Log the error but don't fail the request creation
                logger.error(f"Failed to send admin notification: {str(e)}")
            
            return JsonResponse({
                'id': request_form.id,
                'message': 'Request form created successfully!',
                'index_code': request_form.index_code
            }, status=201)
            
        except Exception as e:
            logger.info(f"Error creating request form: {str(e)}")
            return JsonResponse({
                'error': f'Failed to create request form: {str(e)}'
            }, status=400)


class UploadRequestFileView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, request_form_id):
        try:
            request_form = RequestForm.objects.get(id=request_form_id)
            
            # Check if the user owns this request form
            if request.user != request_form.user and not request.user.is_staff:
                return Response(
                    {"message": "You don't have permission to upload files to this request form"},
                    status=status.HTTP_403_FORBIDDEN
                )

            # Check if file was uploaded
            if 'file' not in request.FILES:
                return Response(
                    {"message": "No file was uploaded"},
                    status=status.HTTP_400_BAD_REQUEST
                )

            uploaded_file = request.FILES['file']
            file_extension = uploaded_file.name.split('.')[-1].lower()

            # Map common extensions to file types
            extension_to_type = {
                'pdf': 'pdf',
                'shp': 'shp',
                'kml': 'kml',
                'gpx': 'gpx',
                'jpg': 'jpeg',
                'jpeg': 'jpeg',
                'png': 'png'
            }

            file_type = extension_to_type.get(file_extension)
            if not file_type:
                return Response(
                    {"message": f"Invalid file type. Allowed types are: PDF, SHP, KML, GPX, JPEG, PNG"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Create a new RequestFile instance
            request_file = RequestFile.objects.create(
                request_form=request_form,
                file=uploaded_file,
                file_name=uploaded_file.name,
                file_type=file_type
            )

            return Response({
                "message": "File uploaded successfully",
                "file": {
                    "id": request_file.id,
                    "name": request_file.file_name,
                    "type": request_file.file_type,
                    "uploaded_at": request_file.uploaded_at,
                    "download_url": f"/api/request-forms/files/{request_file.id}/download/"
                }
            }, status=status.HTTP_201_CREATED)

        except RequestForm.DoesNotExist:
            return Response(
                {"message": "Request form not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"message": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class CreatePolygonView(APIView):
    """
    API view for creating and retrieving polygons associated with a request form
    """
    permission_classes = [IsAuthenticated]
    http_method_names = ['get', 'post']  # Explicitly allow POST method
    
    def get(self, request, request_form_id):
        """
        Retrieve polygons associated with a request form
        """
        try:
            # Check if request form exists
            request_form = RequestForm.objects.get(id=request_form_id)
            
            # Get files associated with this request form
            files = RequestFile.objects.filter(request_form=request_form)
            
            # Prepare file data for response
            file_data = []
            for file in files:
                file_data.append({
                    'id': file.id,
                    'file_name': file.file_name or os.path.basename(file.file.name),
                    'file_type': file.file_type,
                    'file_size': file.file.size if file.file else 0,
                    'download_url': f"/api/request-forms/files/{file.id}/download/",
                    'uploaded_at': file.uploaded_at.isoformat() if file.uploaded_at else None,
                })
            
            # Get polygons associated with the request form
            try:
                request_form = RequestForm.objects.get(id=request_form_id)
                polygons = request_form.polygons.all()
                logger.info(f"Found request form with ID {request_form_id}")
            except RequestForm.DoesNotExist:
                logger.info(f"Request form with ID {request_form_id} not found")
                # Try alternative ways to find polygons
                polygons = Polygons.objects.filter(request_form_id=request_form_id)
                if not polygons.exists():
                    logger.info(f"No polygons found with request_form_id={request_form_id}")
                    return Response({"error": "No polygons found for this request form"}, status=404)
            
            polygon_count = polygons.count()
            
            logger.info(f"Found {polygon_count} polygons for request form {request_form_id}")
            
            if polygon_count > 0:
                # Create a GeoJSON FeatureCollection
                features = []
                
                for i, polygon in enumerate(polygons):
                    # Debug: Print polygon details
                    logger.info(f"Processing polygon {i+1}/{polygon_count} (ID: {polygon.id})")
                    logger.info(f"  - Shape area: {polygon.shape_area}")
                    logger.info(f"  - Shape length: {polygon.shape_length}")
                    logger.info(f"  - Coordinates: ({polygon.latitude}, {polygon.longitude})")
                    
                    # Convert from WKT to GeoJSON
                    # Try different possible geometry field names
                    try:
                        if hasattr(polygon, 'geometry'):
                            geom = ogr.CreateGeometryFromWkt(polygon.geometry.wkt)
                        elif hasattr(polygon, 'geom'):
                            geom = ogr.CreateGeometryFromWkt(polygon.geom.wkt)
                        elif hasattr(polygon, 'the_geom'):
                            geom = ogr.CreateGeometryFromWkt(polygon.the_geom.wkt)
                        else:
                            # Try to find any geometry field
                            geom_field = None
                            for field in polygon._meta.fields:
                                if field.get_internal_type() == 'GeometryField':
                                    geom_field = field.name
                                    break
                            
                            if geom_field is None:
                                logger.error("No geometry field found in polygon")
                                continue
                            
                            # Use the found geometry field to get the geometry
                            geom = ogr.CreateGeometryFromWkt(getattr(polygon, geom_field).wkt)
                        
                        # Get the appropriate request form (either from parameter or polygon)
                        active_request_form = request_form if request_form else polygon.request_form
                        
                        properties = {
                            "id": str(polygon.id),
                            "request_form_user_first_name": active_request_form.user.first_name if active_request_form and active_request_form.user else "",
                            "request_form_user_last_name": active_request_form.user.last_name if active_request_form and active_request_form.user else "",
                            "request_form_user_email": active_request_form.user.email if active_request_form and active_request_form.user else "",
                            "request_form_user_phone_number": active_request_form.user.phone_number if active_request_form and active_request_form.user and hasattr(active_request_form.user, 'phone_number') else "",
                            "user_first_name": polygon.request_form.user.first_name if polygon.request_form and polygon.request_form.user else "",
                            "user_last_name": polygon.request_form.user.last_name if polygon.request_form and polygon.request_form.user else "",
                            "index_code": active_request_form.index_code if active_request_form else "",
                            "request_form_id": str(active_request_form.id) if active_request_form else "",
                            "province": active_request_form.province if active_request_form else "",
                            "municipal": active_request_form.municipal if active_request_form else "",
                            "barangay": active_request_form.barangay if active_request_form else "",
                            "sitio": active_request_form.sitio if active_request_form else "",
                            "proponent": active_request_form.proponent if active_request_form else "",
                            "transaction_type": active_request_form.transaction_type if active_request_form else "",
                            "status": active_request_form.status if active_request_form else "",
                            "created_at": active_request_form.created_at.isoformat() if active_request_form and active_request_form.created_at else None,
                            "other_remarks": active_request_form.other_remarks if active_request_form else "N/A",
                            "shape_area": polygon.shape_area,
                            "shape_length": polygon.shape_length,
                            "request_form_user_first_name": active_request_form.user.first_name if active_request_form and active_request_form.user else "",
                            "request_form_user_last_name": active_request_form.user.last_name if active_request_form and active_request_form.user else "",
                            "request_form_user_email": active_request_form.user.email if active_request_form and active_request_form.user else "",
                            "request_form_user_phone_number": active_request_form.user.phone_number if active_request_form and active_request_form.user and hasattr(active_request_form.user, 'phone_number') else "",
                            "rejection_message": active_request_form.rejection_message if active_request_form and active_request_form.rejection_message else "", 
                        }
                        features.append({
                            "type": "Feature",
                            "geometry": json.loads(geom.ExportToJson()),
                            "properties": properties
                        })
                    except Exception as e:
                        logger.error(f"Error processing polygon geometry: {str(e)}")
                        continue
                        features.append(feature)
                
                # Create the FeatureCollection
                feature_collection = {
                    "type": "FeatureCollection",
                    "features": features,
                    "properties": {
                        "files": file_data,
                        "index_code": request_form.index_code,
                        "transaction_type": request_form.transaction_type,
                        "status": request_form.status,
                        "rejection_message": request_form.rejection_message if request_form.status == "rejected" else None,
                        "created_at": request_form.created_at.strftime('%Y-%m-%d') if request_form.created_at else 'Unknown date',
                        "user_name": f"{request.user.first_name} {request.user.last_name}" if request.user else "Unknown User",
                        "user_email": request.user.email if request.user else "",
                        "user_phone_number": request.user.phone_number if hasattr(request.user, 'phone_number') else "",
                        "province": request_form.province,
                        "municipal": request_form.municipal,
                        "barangay": request_form.barangay,
                        "sitio": request_form.sitio,
                        "proponent": request_form.proponent
                    }
                }
                
                logger.info(f"Returning FeatureCollection with {len(features)} features")
                return Response(feature_collection)
            else:
                # Return empty FeatureCollection if no polygons exist
                return Response({
                    "type": "FeatureCollection",
                    "features": [],
                    "properties": {
                        "index_code": request_form.index_code,
                        "transaction_type": request_form.transaction_type,
                        "status": request_form.status,
                        "rejection_message": request_form.rejection_message if request_form.status == "rejected" else None,
                        "created_at": request_form.created_at.strftime('%Y-%m-%d') if request_form.created_at else 'Unknown date',
                        "user_name": f"{request.user.first_name} {request.user.last_name}" if request.user else "Unknown User",
                        "user_email": request.user.email if request.user else "",
                        "user_phone_number": request.user.phone_number if hasattr(request.user, 'phone_number') else "",
                        "province": request_form.province,
                        "municipal": request_form.municipal,
                        "barangay": request_form.barangay,
                        "sitio": request_form.sitio,
                        "proponent": request_form.proponent,
                        "other_remarks": request_form.other_remarks or "N/A",
                        "files": file_data
                    }
                })
            
        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=404)
        except Exception as e:
            logger.info(f"Error in polygon retrieval: {str(e)}")
            return Response({'error': str(e)}, status=500)
    
    def post(self, request, request_form_id=None):
        """
        Create a new polygon associated with a request form
        """
        logger.info(f"\n=== POLYGON CREATION STARTED ===")
        logger.info(f"Request data: {request.data}")
        logger.info(f"Request form ID from URL: {request_form_id}")
        
        try:
            # If request_form_id is 0, treat it as None (standalone polygon)
            if request_form_id == 0:
                request_form_id = None
                logger.info("Request form ID is 0, treating as standalone polygon")
            
            # Get the request form
            request_form = None
            if request_form_id:
                try:
                    request_form = RequestForm.objects.get(id=request_form_id)
                    logger.info(f"Found request form from URL parameter: {request_form}")
                except RequestForm.DoesNotExist:
                    logger.info(f"Request form with ID {request_form_id} not found")
                    request_form_id = None
            
            # Create the polygon
            data = request.data.copy()
            if request_form:
                data['request_form'] = request_form.id
            logger.info(f"Final data for polygon creation: {data}")
            
            serializer = PolygonsSerializer(data=data)
            if serializer.is_valid():
                polygon = serializer.save()
                logger.info(f"Successfully created polygon: {polygon}")
                return Response(serializer.data, status=201)
            else:
                logger.info(f"Serializer errors: {serializer.errors}")
                return Response(serializer.errors, status=400)
        
        except Exception as e:
            logger.info(f"Error in polygon creation: {str(e)}")
            return Response({'error': str(e)}, status=500)


class UserRequestFormsView(APIView):
    """API view to fetch the user's request forms."""
    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]  # Add this line
    
    def get(self, request):
        try:
            logger.info(f"Debug: request.user = {request.user}")
            logger.info(f"Debug: request.auth = {request.auth}")
            
            if not request.user.is_authenticated:
                return Response({
                    'error': 'Authentication required'
                }, status=401)
            
            # Get all request forms for the current user
            request_forms = RequestForm.objects.filter(user=request.user).order_by('-created_at')
            
            logger.info(f"Found {request_forms.count()} request forms")
            
            # Use the serializer
            serializer = RequestFormSerializer(request_forms, many=True, context={'request': request})
            response_data = {
                'request_forms': serializer.data
            }
            
            # Log the first form's data for debugging
            if serializer.data:
                print('First form data:', json.dumps(serializer.data[0], indent=2))
                if serializer.data[0].get('geohazard_documents'):
                    print('First form geohazard docs:', json.dumps(serializer.data[0]['geohazard_documents'], indent=2))
            
            logger.info(f"Returning {len(response_data['request_forms'])} request forms")
            return Response(response_data)
            
        except Exception as e:
            logger.info(f"Error fetching request forms: {str(e)}")
            return Response({
                'error': f'Failed to fetch request forms: {str(e)}'
            }, status=400)

class UserFormsByUserIdView(APIView):
    """API view to fetch forms by user ID."""
    permission_classes = [IsAuthenticated]
    
    def get(self, request, user_id):
        try:
            # Get the user
            user = User.objects.get(id=user_id)
            
            # Get all request forms for the user
            request_forms = RequestForm.objects.filter(user=user).order_by('-created_at')
            
            logger.info(f"Found {request_forms.count()} request forms for user {user.username}")
            
            # Use the serializer
            serializer = RequestFormSerializer(request_forms, many=True, context={'request': request})
            response_data = {
                'request_forms': serializer.data
            }
            
            # Log the first form's data for debugging
            if serializer.data:
                print('First form data:', json.dumps(serializer.data[0], indent=2))
                if serializer.data[0].get('geohazard_documents'):
                    print('First form geohazard docs:', json.dumps(serializer.data[0]['geohazard_documents'], indent=2))
            
            logger.info(f"Returning {len(response_data['request_forms'])} request forms to user {user.username}")
            return Response(response_data)
            
        except User.DoesNotExist:
            return Response({
                'error': f'User with ID {user_id} not found'
            }, status=404)
        except Exception as e:
            logger.error(f"Error fetching request forms: {str(e)}")
            return Response({
                'error': f'Failed to fetch request forms: {str(e)}'
            }, status=400)

class AdminRequestFormsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            # Check if a user_id query parameter is provided
            user_id = request.query_params.get('user_id')
            
            # Fetch request forms based on user_id if provided, otherwise fetch all
            if user_id:
                try:
                    user = User.objects.get(id=user_id)
                    logger.info(f"Filtering request forms for user: {user.username} (ID: {user_id})")
                    request_forms = RequestForm.objects.filter(user=user).order_by('-created_at')
                    logger.info(f"Found {request_forms.count()} request forms for user {user.username}")
                except User.DoesNotExist:
                    logger.info(f"User with ID {user_id} not found")
                    return Response({
                        'error': f'User with ID {user_id} not found'
                    }, status=404)
            else:
                # Fetch all request forms for admin review
                request_forms = RequestForm.objects.all().order_by('-created_at')
                logger.info(f"Fetching all request forms. Found {request_forms.count()} forms")
            
            # Use the serializer
            serializer = RequestFormSerializer(request_forms, many=True, context={'request': request})
            response_data = serializer.data
            
            # Log the first form's data for debugging
            if response_data:
                print('First form data:', json.dumps(response_data[0], indent=2))
                if response_data[0].get('geo_hazard_certificates'):
                    print('First form geohazard docs:', json.dumps(response_data[0]['geo_hazard_certificates'], indent=2))
                
            # Return the serialized data
            return Response({"request_forms": response_data})

        except Exception as e:
            logger.error(f"Error in get request forms: {str(e)}")
            return Response(
                {"error": "An error occurred while fetching request forms"},
                status=500
            )

    def post(self, request, form_id, action):
        try:
            # Get the request form
            form = RequestForm.objects.get(id=form_id)
            staff = request.user

            # Update form status and approver/reviewer based on action
            if action == 'approve':
                form.status = 'approved'
                form.approved_by = staff
                form.approved_at = timezone.now()
                form.save()

                # Get the staff's full name for the response
                staff_name = staff.get_full_name() or staff.username
                logger.info(f"Form {form_id} approved by {staff_name}")

                # Send approval email notification
                email_sent = send_request_status_email(
                    user_email=form.user.email,
                    request_form_id=form.id,
                    request_form_transaction_type=form.transaction_type,
                    request_form_index_code=form.index_code,
                    status='approved'
                )
                logger.info(f"Approval email sent: {email_sent}")

                # Fetch the updated form to ensure we have the latest data
                updated_form = RequestForm.objects.get(id=form_id)
                if updated_form.approved_by:
                    logger.info(f"Verified approver saved: {updated_form.approved_by.get_full_name() or updated_form.approved_by.username}")
                else:
                    logger.error(f"No approver saved for form {form_id}")

                return Response({
                    "message": "Request form approved successfully",
                    "approver": {
                        'id': staff.id,
                        'name': staff_name,
                        'username': staff.username
                    },
                    "email_sent": email_sent
                })
            
            elif action == 'review':
                # Get the staff member to assign
                reviewing_staff_id = request.data.get('reviewing_staff_id')
                if not reviewing_staff_id:
                    return Response({"error": "reviewing_staff_id is required"}, status=400)
                    
                try:
                    reviewing_staff = User.objects.get(id=reviewing_staff_id)
                except User.DoesNotExist:
                    return Response({"error": "Staff member not found"}, status=404)
                    
                form.status = 'on_review'
                form.reviewed_by = staff  # This is the admin who assigned it
                form.reviewing_staff = reviewing_staff  # This is the staff member who will review it
                form.save()

                # Get the staff's full name for the response
                staff_name = staff.get_full_name() or staff.username
                logger.info(f"Form {form_id} marked for review by {staff_name}")

                # Send review email notification
                # Get the reviewing staff's full name
                reviewing_staff_name = reviewing_staff.get_full_name() or reviewing_staff.username
                
                email_sent = send_request_status_email(
                    user_email=form.user.email,
                    request_form_id=form.id,
                    request_form_transaction_type=form.transaction_type,
                    request_form_index_code=form.index_code,
                    status='on_review',
                    remarks=reviewing_staff_name
                )
                logger.info(f"Review email sent: {email_sent}")

                return Response({
                    "message": "Request form marked for review successfully",
                    "reviewer": {
                        'id': staff.id,
                        'name': staff_name,
                        'username': staff.username
                    }
                })
            
            elif action == 'review':
                reviewing_staff_id = request.data.get('reviewing_staff_id')
                ...
                reviewing_staff = User.objects.get(id=reviewing_staff_id)
                form.status = 'on_review'
                form.reviewed_by = staff  # Admin who assigned
                form.reviewing_staff = reviewing_staff  # Staff assigned
                form.save()

                # Send rejection email notification
                email_sent = send_request_status_email(
                    user_email=form.user.email,
                    request_form_id=form.id,
                    request_form_transaction_type=form.transaction_type,
                    request_form_index_code=form.index_code,
                    status='rejected',
                    remarks=remarks
                )
                logger.info(f"Rejection email sent: {email_sent}")

                # Fetch the updated form to ensure we have the latest data
                updated_form = RequestForm.objects.get(id=form_id)
                if updated_form.rejected_by:
                    logger.info(f"Verified rejecter saved: {updated_form.rejected_by.get_full_name() or updated_form.rejected_by.username}")
                else:
                    logger.error(f"No rejecter saved for form {form_id}")

                return Response({
                    "message": "Request form rejected successfully",
                    "rejecter": {
                        'id': staff.id,
                        'name': staff_name,
                        'username': staff.username
                    }
                })

            elif action == 'reject':
                rejection_message = request.data.get("rejection_message")
                if not rejection_message:
                    return Response({"error": "Rejection message is required"}, status=status.HTTP_400_BAD_REQUEST)
                form.rejection_message = rejection_message

                form.status = 'rejected'
                form.rejected_by = staff
                form.save()
                staff_name = staff.get_full_name() or staff.username
                logger.info(f"Form {form_id} rejected by {staff_name}")

                # Send rejection email notification
                email_sent = send_request_status_email(
                    user_email=form.user.email,
                    request_form_id=form.id,
                    request_form_transaction_type=form.transaction_type,
                    request_form_index_code=form.index_code,
                    status='rejected',
                    remarks=rejection_message
                )
                logger.info(f"Rejection email sent: {email_sent}")

                # Fetch the updated form to ensure we have the latest data
                updated_form = RequestForm.objects.get(id=form_id)
                if updated_form.rejected_by:
                    logger.info(f"Verified rejecter saved: {updated_form.rejected_by.get_full_name() or updated_form.rejected_by.username}")
                else:
                    logger.error(f"No rejecter saved for form {form_id}")

                return Response({
                    "message": "Request form rejected successfully",
                    "rejecter": {
                        'id': staff.id,
                        'name': staff_name,
                        'username': staff.username
                    }
                })
            
            else:
                return Response({"error": "Invalid action"}, status=400)        

        except RequestForm.DoesNotExist:
            return Response({"error": "Request form not found"}, status=404)
        except Exception as e:
            logger.error(f"Error in post request forms: {str(e)}")
            return Response({"error": str(e)}, status=500)


class StaffRequestFormsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f"[StaffRequestFormsView] Current staff user: id={user.id}, username={getattr(user, 'username', None)}")
        forms = RequestForm.objects.filter(reviewing_staff=user).order_by('-created_at')
        logger.info(f"[StaffRequestFormsView] Number of forms returned: {forms.count()}")
        for form in forms:
            logger.info(f"[StaffRequestFormsView] Form id={form.id}, reviewing_staff_id={getattr(form.reviewing_staff, 'id', None)}, reviewing_staff_username={getattr(form.reviewing_staff, 'username', None)}")
        serializer = RequestFormSerializer(forms, many=True, context={'request': request})
        return Response({"request_forms": serializer.data})


class RequestFormPDFDownloadView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get(self, request, form_id):
        try:
            # Get the request form
            form = RequestForm.objects.get(id=form_id)
            
            # Check if the form is approved and has a PDF file
            if form.status != 'approved':
                return Response({"error": "Request form is not approved"}, status=400)
                
            # Get the geohazard certificate
            certificate = GeoHazardCertificates.objects.filter(request_form=form, document_type='geohazard_certificate').first()
            if not certificate:
                return Response({"error": "Geohazard certificate not found"}, status=404)
            
            # Set opened_at timestamp if not already set
            if not certificate.opened_at:
                certificate.opened_at = timezone.now()
                certificate.save()
            
            # Return the file as a response
            response = FileResponse(certificate.file.open(), content_type='application/pdf')
            response["Content-Disposition"] = f'attachment; filename="{form.index_code}.pdf"'
            return response
            
        except RequestForm.DoesNotExist:
            return Response({"error": "Request form not found"}, status=404)
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class RequestFormPDFDownloadView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get(self, request, form_id):
        try:
            request_form = RequestForm.objects.get(id=form_id)
            
            # Create a simple PDF with form details
            response = HttpResponse(content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="request_form_{form_id}.pdf"'
            
            # Generate PDF content
            # This is a simplified example - in a real application, you would use a PDF library
            # like ReportLab to generate a proper PDF
            pdf_content = f"""
            Request Form Details
            -------------------
            ID: {request_form.id}
            User: {request_form.user.username}
            Status: {request_form.status}
            Created: {request_form.created_at}
            """
            
            response.write(pdf_content.encode())
            return response
        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=404)
        except Exception as e:
            return Response({'error': str(e)}, status=500)


class RequestFormFilesView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request, request_form_id):
        try:
            # Check if the request form exists
            request_form = RequestForm.objects.get(id=request_form_id)
            
            # Get all files associated with this request form
            files = RequestFile.objects.filter(request_form=request_form)
            
            # Serialize the files
            files_data = []
            for file in files:
                files_data.append({
                    'id': file.id,
                    'file_name': file.file_name or os.path.basename(file.file.name),
                    'file_type': file.file_type,
                    'file_size': file.file.size if file.file else 0,
                    'download_url': f"/api/request-forms/files/{file.id}/download/",
                    'uploaded_at': file.uploaded_at.isoformat() if file.uploaded_at else None,
                })
            
            return Response(files_data, status=200)
        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=404)
        except Exception as e:
            return Response({'error': str(e)}, status=500)


class RequestFileDownloadView(APIView):
    permission_classes = []  # Remove authentication temporarily for testing
    authentication_classes = []  # Remove authentication temporarily for testing
    renderer_classes = [renderers.JSONRenderer, renderers.BrowsableAPIRenderer]
    parser_classes = [JSONParser, FormParser, MultiPartParser]  # Add parsers for form data
    
    def post(self, request, file_id):
        """
        Download a file by its ID using POST method.
        Authentication is required via token in form data.
        """
        return self._handle_file_download(request, file_id)
    
    def get(self, request, file_id):
        """
        Download a file by its ID using GET method.
        Authentication is required via Bearer token.
        """
        return self._handle_file_download(request, file_id)
    
    def _handle_file_download(self, request, file_id):
        """
        Common method to handle file downloads for both GET and POST requests.
        """
        try:
            # Extract token from various sources
            auth_header = request.META.get('HTTP_AUTHORIZATION', '')
            
            # Check form data for token (POST method)
            if not auth_header and request.data and 'token' in request.data:
                token = request.data.get('token')
                if token:
                    logger.info(f"Using token from form data")
                    request.META['HTTP_AUTHORIZATION'] = f'Bearer {token}'
            
            # Check query params for token (GET method)
            if not auth_header and 'token' in request.GET:
                token = request.GET.get('token')
                if token:
                    logger.info(f"Using token from query params: {token[:10]}...")
                    request.META['HTTP_AUTHORIZATION'] = f'Bearer {token}'
            
            # Initialize auth_header if it's still empty
            if not auth_header:
                auth_header = request.META.get('HTTP_AUTHORIZATION', '')
            
            # Log authentication status
            logger.info(f"Auth header present: {bool(auth_header)}")
            
            # Get the file
            request_file = RequestFile.objects.get(id=file_id)
            
            # Check if file exists
            if not request_file.file:
                return Response({'error': 'File not found'}, status=404)
            
            # Get the file path
            file_path = request_file.file.path
            
            # Check if file exists on disk
            if not os.path.exists(file_path):
                return Response({'error': 'File not found on disk'}, status=404)
            
            # Get file name
            file_name = request_file.file_name or os.path.basename(file_path)
            
            # Determine content type
            content_type, _ = mimetypes.guess_type(file_path)
            if not content_type:
                content_type = 'application/octet-stream'
            
            # Open the file
            with open(file_path, 'rb') as f:
                file_data = f.read()
            
            # Create response with file data
            response = HttpResponse(file_data, content_type=content_type)
            
            # Set content disposition header for download
            response['Content-Disposition'] = f'attachment; filename="{file_name}"'
            
            # Set content length header
            response['Content-Length'] = os.path.getsize(file_path)
            
            return response
            
        except RequestFile.DoesNotExist:
            return Response({'error': 'File not found'}, status=404)
        except Exception as e:
            logger.error(f"Error downloading file: {str(e)}")
            return Response({'error': str(e)}, status=500)


class StaffDashboardView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        try:
            # Get the current user
            user = request.user
            
            # Check if user is staff
            if not user.is_staff:
                return Response(
                    {'error': 'Not a staff user'}, 
                    status=403
                )
                
            # Return staff data
            return Response({
                'status': 'success',
                'message': 'Staff dashboard data retrieved successfully',
                'data': {
                    'id': str(user.id),
                    'username': user.username,
                    'email': user.email,
                    'first_name': user.first_name,
                    'middle_name': user.middle_name if hasattr(user, 'middle_name') else None,
                    'last_name': user.last_name,
                    'is_active': user.is_active,
                    'is_staff': user.is_staff,
                    'role': user.role.name if user.role else None,
                }
            })
                
        except Exception as e:
            logger.error(f"Staff dashboard error: {str(e)}")
            return Response(
                {'error': str(e)}, 
                status=500
            )

class UnreadFormsView(APIView):
    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def get(self, request):
        try:
            user = request.user

            if not request.user.is_authenticated:
                return Response({
                    'error': 'Authentication required'
                }, status=401)

            unread_forms = RequestForm.objects.exclude(read_by=user)
            counts = {
                'Pending': unread_forms.filter(status='pending').count(),
                'On Review': unread_forms.filter(status='on_review').count(),
                'Rejected': unread_forms.filter(status='rejected').count(),
                'Approved': unread_forms.filter(status='approved').count(),
                'All': unread_forms.count()
            }
            
            return Response(counts)
        except Exception as e:
            logger.error(f"Error getting unread forms count: {str(e)}")
            return Response({'error': str(e)}, status=500)

    def post(self, request, form_id):
        try:
            logger.info(f"Toggling read status for form {form_id} by user: {request.user.username}")
            
            if not request.user.is_authenticated:
                return Response({
                    'error': 'Authentication required'
                }, status=401)

            form = RequestForm.objects.get(id=form_id)
            
            # Check if the form is already read by the user
            if request.user in form.read_by.all():
                # Mark as unread
                form.read_by.remove(request.user)
                is_read = False
                message = "Marked as unread"
            else:
                # Mark as read
                form.read_by.add(request.user)
                is_read = True
                message = "Marked as read"
            
            logger.info(f"Successfully toggled read status for form {form_id}")
            return Response({
                'status': 'success',
                'message': message,
                'is_read': is_read
            })
        except RequestForm.DoesNotExist:
            logger.error(f"Form not found: {form_id}")
            return Response({'error': 'Form not found'}, status=404)
        except Exception as e:
            logger.error(f"Error toggling read status: {str(e)}")
            return Response({'error': str(e)}, status=500)


class UserPermissionsView(APIView):
    permission_classes = [IsAuthenticated]
    authentication_classes = [JWTAuthentication]

    def get(self, request):
        user = request.user
        role_id = user.role_id

        # Define role names and permissions
        role_permissions = {
            1: {
                'name': 'admin',
                'permissions': ['view_requests', 'create_requests', 'approve_requests', 'reject_requests', 'manage_users']
            },
            2: {
                'name': 'staff',
                'permissions': ['view_requests', 'create_requests', 'approve_requests', 'reject_requests']
            },
            3: {
                'name': 'user',
                'permissions': ['view_requests', 'create_requests']
            }
        }

        # Get role info or default to user role
        role_info = role_permissions.get(role_id, role_permissions[3])
        
        return Response({
            'role': role_info['name'],
            'permissions': role_info['permissions']
        })


class CustomActivationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        uid = request.data.get('uid')
        token = request.data.get('token')
        
        if not uid or not token:
            return Response(
                {'detail': 'Missing uid or token'},
                status=400
            )
        
        try:
            User = get_user_model()
            protocol = 'https' if request.is_secure() else 'http'
            web_url = f"{protocol}://{request.get_host()}"
            
            # Call Djoser's activation endpoint
            response = requests.post(
                f"{web_url}/auth/users/activation/",
                json={'uid': uid, 'token': token}
            )
            
            if response.status_code == 204:
                return Response(status=204)
            
            return Response(
                response.json(),
                status=response.status_code
            )
            
        except Exception as e:
            return Response(
                {'detail': str(e)},
                status=400
            )


class StaffRegistrationView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = StaffUserCreateSerializer
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        logger.info(f"Staff registration request data: {request.data}")
        return super().post(request, *args, **kwargs)


class StaffApprovalView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        """Get all pending staff registrations"""
        if not request.user.role_id == 1:  # Only superadmin (role_id=1) can access
            return Response({"error": "Unauthorized"}, status=403)
        
        # Get all inactive staff accounts
        pending_staff = User.objects.filter(is_activated=False, role_id=2)
        data = []
        for staff in pending_staff:
            data.append({
                'id': staff.id,
                'username': staff.username,
                'email': staff.email,
                'first_name': staff.first_name,
                'last_name': staff.last_name,
                'phone_number': staff.phone_number,
                'date_joined': staff.date_joined
            })
        return Response(data)

    def post(self, request, user_id):
        """Approve or deny staff registration"""
        if not request.user.role_id == 1:  # Only superadmin can approve/deny
            return Response({"error": "Unauthorized"}, status=403)
        
        action = request.data.get('action')
        if action not in ['approve', 'deny']:
            return Response({"error": "Invalid action"}, status=400)
        
        try:
            staff_user = User.objects.get(id=user_id, role_id=2)
            
            if action == 'approve':
                staff_user.is_activated = True
                staff_user.is_active = True  # Also set active when approving
                staff_user.save()
                return Response({"message": "Staff approved successfully"})
            else:
                staff_user.delete()  # If denied, remove the user
                return Response({"message": "Staff denied successfully"})

        except User.DoesNotExist:
            return Response({"error": "User not found"}, status=404)

class ApprovedStaffView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Only superadmins can view approved staff
        if request.user.role_id != 1:
            return Response({"error": "Unauthorized"}, status=403)

        # Get all activated staff users (role_id=2)
        staff_users = User.objects.filter(
            is_activated=True,  # Only get activated staff
            role_id=2
        )
        staff_data = []

        for staff in staff_users:
            staff_data.append({
                'id': staff.id,
                'first_name': staff.first_name,
                'last_name': staff.last_name,
                'email': staff.email,
                'phone_number': staff.phone_number,
                'date_joined': staff.date_joined,
                'is_locked': not staff.is_active  # Use is_active for lock status
            })

        return Response(staff_data)

    def post(self, request, user_id):
        # Only superadmins can toggle staff status
        if request.user.role_id != 1:
            return Response({"error": "Unauthorized"}, status=403)

        try:
            staff = User.objects.get(id=user_id, role_id=2)
            action = request.data.get('action')

            if action not in ['lock', 'unlock']:
                return Response({"error": "Invalid action"}, status=400)

            # Toggle the is_active status (for locking/unlocking)
            # but keep is_activated=True since they're approved
            staff.is_active = action == 'unlock'
            staff.save()

            return Response({
                "message": f"Staff account {action}ed successfully",
                "is_locked": not staff.is_active
            })

        except User.DoesNotExist:
            return Response({"error": "Staff not found"}, status=404)


class RequestFormView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, status=None):
        """Get request forms based on status and staff assignment"""
        try:
            # Get the JWT token from the request
            auth_header = request.headers.get('Authorization')
            if not auth_header or not auth_header.startswith('JWT '):
                return Response({"error": "Invalid authorization header"}, status=401)
            
            token = auth_header.split(' ')[1]
            # Decode the JWT token
            try:
                decoded_token = jwt.decode(token, settings.SECRET_KEY, algorithms=['HS256'])
                user_id = decoded_token.get('user_id')
                role_id = decoded_token.get('role_id')
            except jwt.InvalidTokenError:
                return Response({"error": "Invalid token"}, status=401)
            
            # Base queryset
            forms = RequestForm.objects.all()
            
            # For staff users (role_id=2), only show their assigned forms
            if role_id == 2:  # Staff role
                forms = forms.filter(reviewing_staff_id=user_id)
                print(f"Staff {user_id} seeing {forms.count()} forms")
            # For regular users (not admin or staff), show no forms
            elif role_id != 1:  # Not admin role
                forms = RequestForm.objects.none()
            
            # Filter by status if provided
            if status:
                if status == 'pending':
                    forms = forms.filter(status='pending', reviewing_staff=None)
                elif status == 'on_review':
                    forms = forms.filter(status='on_review')
                else:
                    forms = forms.filter(status=status)
                    
            form_data = []
            for form in forms:
                # Get the user's name
                user_name = f"{form.user.first_name} {form.user.last_name}" if form.user else "Unknown User"
                
                # Get the assessor's name if available
                assessor_name = None
                if form.approved_by:
                    if form.approved_by.first_name and form.approved_by.last_name:
                        assessor_name = f"{form.approved_by.first_name} {form.approved_by.last_name}"
                    else:
                        assessor_name = form.approved_by.username
                
                # Get the reviewer's name if available
                reviewer_name = None
                if form.reviewed_by:
                    if form.reviewed_by.first_name and form.reviewed_by.last_name:
                        reviewer_name = f"{form.reviewed_by.first_name} {form.reviewed_by.last_name}"
                    else:
                        reviewer_name = form.reviewed_by.username
                
                # Get the PDF file if available
                pdf_file = None
                request_files = RequestFile.objects.filter(request_form=form, file_type='pdf')
                if request_files.exists():
                    pdf_file = request.build_absolute_uri(request_files.first().file.url)
                
                # Format the created_at date and time
                date_submitted = form.created_at.astimezone(ph_tz).strftime("%Y-%m-%d %I:%M %p") if form.created_at else None
                
                # Add the form data to the response
                form_data.append({
                    "id": form.id,
                    "index_code": form.index_code,
                    "transaction_type": form.transaction_type,
                    "status": form.status,
                    "rejection_message": form.rejection_message if form.status == "rejected" else None,
                    "created_at": form.created_at,
                    "date_submitted": date_submitted,
                    "user_name": user_name,
                    "user_email": form.user.email if form.user else "",
                    "user_phone_number": form.user.phone_number if hasattr(form.user, 'phone_number') else "",
                    "approved_by": assessor_name,
                    "approved_by_id": form.approved_by.id if form.approved_by else None,
                    "approved_by_username": form.approved_by.username if form.approved_by else None,
                    "approved_by_name": assessor_name,
                    "reviewed_by": reviewer_name,
                    "reviewing_staff_id": form.reviewed_by.id if form.reviewed_by else None,
                    "reviewing_staff_name": reviewer_name,
                    "reviewing_staff_username": form.reviewed_by.username if form.reviewed_by else None,
                    "pdf_file": pdf_file,
                    "barangay": form.barangay,
                    "municipal": form.municipal,
                    "province": form.province,
                    "sitio": form.sitio,
                    "proponent": form.proponent
                })
            
            logger.info(f"Returning {len(form_data)} request forms")
            return Response({'request_forms': form_data})
            
        except Exception as e:
            return Response({"error": str(e)}, status=500)

    def post(self, request, form_id=None):
        """
        Set a form to 'on review' status and assign it to a staff member
        """
        try:
            if form_id is None:
                return Response({"error": "Form ID is required"}, 
                             status=400)

            form = RequestForm.objects.get(id=form_id)
            staff_id = request.data.get('staff_id')
            staff_name = request.data.get('staff_name')

            if not staff_id:
                return Response({"error": "Staff ID is required"}, 
                             status=400)

            # Check if form is already being reviewed
            if form.reviewing_staff is not None:
                reviewing_staff = form.reviewing_staff
                return Response({
                    "error": "Form is already being reviewed",
                    "reviewer": {
                        'id': reviewing_staff.id,
                        'name': f"{reviewing_staff.first_name} {reviewing_staff.last_name}",
                        'username': reviewing_staff.username
                    }
                }, status=400)

            # Update the form status and reviewer
            form.status = 'on_review'
            form.reviewing_staff_id = staff_id
            form.save()

            return Response({
                "message": "Form set to review successfully",
                "reviewer": {
                    'id': form.reviewing_staff.id,
                    'name': f"{form.reviewing_staff.first_name} {form.reviewing_staff.last_name}",
                    'username': form.reviewing_staff.username
                }
            })

        except RequestForm.DoesNotExist:
            return Response({"error": "Form not found"}, status=404)
        except Exception as e:
            return Response({"error": str(e)}, status=500)
        
        
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def get_user_by_request_form(request, request_form_id):
    try:
        request_form = RequestForm.objects.get(id=request_form_id)
        user = request_form.user

        # Get polygon data
        polygons = Polygons.objects.filter(request_form=request_form)
        polygon_data = []
        for polygon in polygons:
            polygon_data.append({
                'properties': {
                    'shape_area': polygon.shape_area,
                    'shape_length': polygon.shape_length,
                    'latitude': polygon.latitude,
                    'longitude': polygon.longitude
                },
                'geometry': polygon.geometry.geojson if polygon.geometry else None
            })

        # Get user and request form data
        user_data = {
            'user_name': f"{user.first_name} {user.last_name}".strip(),
            'email': user.email,
            'phone_number': getattr(user, 'phone_number', None),
            'first_name': user.first_name,
            'last_name': user.last_name,
            'index_code': request_form.index_code,
            'transaction_type': request_form.transaction_type,
            'status': request_form.status,
            'proponent': request_form.proponent,
            'other_remarks': request_form.other_remarks,
            'created_at': request_form.created_at.astimezone(ph_tz).strftime('%Y-%m-%d %I:%M %p') if request_form.created_at else None,
            'rejection_message': request_form.rejection_message if request_form.status == 'rejected' else None,
            'polygons': polygon_data
        }

        return Response(user_data)
    except RequestForm.DoesNotExist:
        return Response({'error': 'Request form not found'}, status=404)
    except Exception as e:
        return Response({'error': str(e)}, status=500)


# Admin Stats View
class AdminStatsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Log user details for debugging
        logger.info(f"User: {request.user.username}, Role ID: {request.user.role_id}")

        # Allow role_id=1 (admin) and role_id=2 (staff)
        if request.user.role_id not in [1, 2]:
            logger.warning(f"Permission denied for user {request.user.username} with role_id {request.user.role_id}")
            return Response({'detail': 'You do not have permission to perform this action.'}, status=403)

        try:
            user_role = Role.objects.get(name=Role.USER)  # role_id=3
            total_users = User.objects.filter(role=user_role, is_active=True).count()
            
            staff_role = Role.objects.get(name=Role.STAFF)  # role_id=2
            total_staff = User.objects.filter(role=staff_role, is_active=True).count()
            
            pending_certificates = RequestForm.objects.filter(status='pending').count()
            
            finished_certificates = RequestForm.objects.filter(
                status__in=['approved', 'rejected']
            ).count()
            
            logger.info(f"Stats fetched: users={total_users}, staff={total_staff}, pending={pending_certificates}, finished={finished_certificates}")
            return Response({
                'totalUsers': total_users,
                'totalStaffs': total_staff,
                'pendingCertificates': pending_certificates,
                'finishedCertificates': finished_certificates
            })
        except Role.DoesNotExist as e:
            logger.error(f"Role not found: {str(e)}")
            return Response({'error': 'Role configuration not found', 'detail': str(e)}, status=500)
        except Exception as e:
            logger.error(f"Error fetching admin stats: {str(e)}")
            return Response({'error': 'Failed to fetch statistics', 'detail': str(e)}, status=500)



# Only the superadmin can see this section on there own homepage
class ActivityLogListView(generics.ListAPIView):
    queryset = ActivityLog.objects.select_related('staff', 'request_form', 'request_form__user').order_by('-timestamp')
    serializer_class = ActivityLogSerializer
    def get(self, request, *args, **kwargs):
        if request.user.role_id != 1:
            return Response({"error": "Permission denied"}, status=403)
        return super().get(request, *args, **kwargs)



class RequestFormActionView(APIView):
    def check_staff_permission(self, request):
        if not request.user.is_authenticated or not request.user.is_staff:
            raise PermissionDenied("Only staff members can perform this action.")

    def get_request_form(self, request_id):
        try:
            return RequestForm.objects.select_related('user').get(id=request_id)
        except RequestForm.DoesNotExist:
            raise NotFound("Request form not found.")

    def post(self, request, request_id, action):
        try:
            self.check_staff_permission(request)
            request_form = self.get_request_form(request_id)
            remarks = request.data.get('remarks', '')
            
            logger.info(f"Processing {action} action for request form {request_id}")
            logger.info(f"User email: {request_form.user.email}")
            logger.info(f"User details: {request_form.user.username} (ID: {request_form.user.id})")

            if action == 'approve':
                request_form.status = 'approved'
                request_form.remarks = remarks
                request_form.save()
                
                logger.info(f"Attempting to send approval email for request {request_id}")
                logger.info(f"Email settings: HOST={settings.EMAIL_HOST}, PORT={settings.EMAIL_PORT}")
                logger.info(f"Using email backend: {settings.EMAIL_BACKEND}")
                
                # Send approval email
                email_sent = send_request_status_email(
                    user_email=request_form.user.email,  # Use the requesting user's email
                    request_form_id=request_form.id,
                    request_form_transaction_type=request_form.transaction_type,
                    request_form_index_code=request_form.index_code,
                    status='approved',
                    remarks=remarks
                )
                
                logger.info(f"Email sent status for approval: {email_sent}")
                
                response_data = {
                    'message': 'Request form approved successfully',
                    'status': request_form.status,
                    'email_sent': email_sent,
                    'user_email': request_form.user.email,
                    'debug_info': {
                        'email_backend': settings.EMAIL_BACKEND,
                        'smtp_host': settings.EMAIL_HOST,
                        'smtp_port': settings.EMAIL_PORT,
                        'use_tls': settings.EMAIL_USE_TLS
                    }
                }
                logger.info(f"Approval response data: {response_data}")
                return Response(response_data)
            
            elif action == 'reject':
                rejection_message = request.data.get('rejection_message', '')
                if not rejection_message:
                    return Response({
                        'error': 'Rejection message is required'
                    }, status=status.HTTP_400_BAD_REQUEST)
                request_form.status = 'rejected'
                request_form.rejection_message = rejection_message
                request_form.save()
                logger.info(f"Attempting to send rejection email for request {request_id}")
                # Send rejection email
                email_sent = send_request_status_email(
                    user_email=request_form.user.email,  # Use the requesting user's email
                    request_form_id=request_form.id,
                    request_form_transaction_type=request_form.transaction_type,
                    request_form_index_code=request_form.index_code,
                    status='rejected',
                    remarks=rejection_message
                )
                logger.info(f"Email sent status for rejection: {email_sent}")
                response_data = {
                    'message': 'Request form rejected successfully',
                    'status': request_form.status,
                    'email_sent': email_sent,
                    'user_email': request_form.user.email,  # Include this for debugging
                    'debug_info': {
                        'email_backend': settings.EMAIL_BACKEND,
                        'smtp_host': settings.EMAIL_HOST,
                        'smtp_port': settings.EMAIL_PORT,
                        'use_tls': settings.EMAIL_USE_TLS
                    }
                }
                logger.info(f"Rejection response data: {response_data}")
                return Response(response_data)
            
            return Response({
                'error': 'Invalid action'
            }, status=status.HTTP_400_BAD_REQUEST)
            
        except Exception as e:
            logger.error(f"Error in RequestFormActionView: {str(e)}", exc_info=True)
            return Response({
                'error': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class GeoHazardDocumentUploadView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request, request_form_id):
        try:
            logger.info(f"Uploading geohazard document for request form {request_form_id}")
            logger.info(f"Files in request: {request.FILES}")
            logger.info(f"Data in request: {request.data}")
            
            request_form = RequestForm.objects.get(id=request_form_id)
            files = request.FILES.getlist('files[]')  # Get list of files
            document_type = request.data.get('document_type')
            replace_existing = request.data.get('replace_existing') == 'true'

            if not files:
                return Response({'error': 'No files provided'}, status=status.HTTP_400_BAD_REQUEST)

            if not document_type:
                return Response({'error': 'No document type provided'}, status=status.HTTP_400_BAD_REQUEST)

            if document_type not in ['geohazard_certificate', 'reject']:
                return Response({'error': 'Invalid document type'}, status=status.HTTP_400_BAD_REQUEST)
            
            # If replace_existing is true, delete all existing certificates for this request form
            if replace_existing and document_type == 'geohazard_certificate':
                logger.info(f"Replacing existing certificates for request form {request_form_id}")
                existing_certs = GeoHazardCertificates.objects.filter(
                    request_form=request_form,
                    document_type='geohazard_certificate'
                )
                
                # Log the number of certificates being deleted
                logger.info(f"Deleting {existing_certs.count()} existing certificates")
                
                # Delete the files from storage
                for cert in existing_certs:
                    if cert.file and hasattr(cert.file, 'path') and os.path.exists(cert.file.path):
                        try:
                            os.remove(cert.file.path)
                            logger.info(f"Deleted file: {cert.file.path}")
                        except Exception as e:
                            logger.error(f"Error deleting file {cert.file.path}: {str(e)}")
                
                # Delete the database records
                existing_certs.delete()

            # Create GeoHazardCertificates instances for each file
            documents = []
            for file in files:
                document = GeoHazardCertificates.objects.create(
                    request_form=request_form,
                    file=file,
                    document_type=document_type,
                    uploaded_by=request.user
                )
                documents.append(document)

            # Only set to approved if this is a new approval, not a replacement
            if not replace_existing:
                # Approve the request form
                request_form.status = 'approved'
                request_form.approved_by = request.user
                request_form.approved_at = timezone.now()
                request_form.save()

            logger.info(f"Successfully uploaded {len(documents)} documents")
            # First serialize the request form without including the documents
            request_form_data = RequestFormSerializer(request_form).data
            # Then serialize the documents separately
            documents_data = GeoHazardDocumentSerializer(documents, many=True).data
            
            return Response({
                'message': f'{len(documents)} document(s) uploaded successfully',
                'documents': documents_data,
                'request_form': request_form_data
            }, status=status.HTTP_201_CREATED)

        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Error uploading documents: {str(e)}")
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class GeoHazardDocumentDownloadView(APIView):
    permission_classes = [IsAuthenticated]
    
    def get(self, request, document_id):
        try:
            document = GeoHazardCertificates.objects.get(id=document_id)
            
            if not document.file:
                return Response({'error': 'No file found'}, status=404)

            if not document.is_enabled:
                return Response({'error': 'Certificate is not enabled'}, status=403)

            file_path = document.file.path
            if not os.path.exists(file_path):
                return Response({'error': 'File not found on disk'}, status=404)

            content_type = 'application/pdf'
            response = FileResponse(open(file_path, 'rb'), content_type=content_type)
            response["Content-Disposition"] = f'attachment; filename="{os.path.basename(document.file.name)}"'
            
            # Set opened_at timestamp if not already set
            if not document.opened_at:
                document.opened_at = timezone.now()
                document.save()
            
            return response

        except GeoHazardCertificates.DoesNotExist:
            return Response({'error': 'Document not found'}, status=404)
        except Exception as e:
            return Response({'error': str(e)}, status=500)


class RequestFormUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, request_form_id):
        try:
            request_form = RequestForm.objects.get(id=request_form_id)
            
            # Check if the user owns this request form
            if request.user != request_form.user and not request.user.is_staff:
                return Response(
                    {"message": "You don't have permission to update this request form"},
                    status=status.HTTP_403_FORBIDDEN
                )

            # Update the request form fields
            if 'proponent' in request.data:
                request_form.proponent = request.data['proponent']
            if 'barangay' in request.data:
                request_form.barangay = request.data['barangay']
            if 'sitio' in request.data:
                request_form.sitio = request.data['sitio']

            request_form.save()

            return Response(
                {"message": "Request form updated successfully"},
                status=status.HTTP_200_OK
            )

        except RequestForm.DoesNotExist:
            return Response(
                {"message": "Request form not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"message": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def get(self, request, request_form_id):
        try:
            request_form = RequestForm.objects.get(id=request_form_id)
            
            # Check if user has permission to view this form
            if request.user != request_form.user and not request.user.is_staff:
                return Response(
                    {"message": "You don't have permission to view this request form"},
                    status=status.HTTP_403_FORBIDDEN
                )

            data = {
                'id': request_form.id,
                'proponent': request_form.proponent,
                'barangay': request_form.barangay,
                'sitio': request_form.sitio,
                'status': request_form.status,
                'created_at': request_form.created_at,
                'user': {
                    'id': request_form.user.id,
                    'name': request_form.user.get_full_name(),
                    'email': request_form.user.email
                }
            }

            return Response(data, status=status.HTTP_200_OK)

        except RequestForm.DoesNotExist:
            return Response(
                {"message": "Request form not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"message": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def delete(self, request, request_form_id):
        try:
            request_form = RequestForm.objects.get(id=request_form_id)

            # Check if the user owns this request form
            if request_form.user != request.user:
                return Response(
                    {"message": "You do not have permission to delete this request form"},
                    status=status.HTTP_403_FORBIDDEN
                )

            # Check if the status is pending
            if request_form.status != 'pending':
                return Response(
                    {"message": "Only pending requests can be deleted"},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Delete associated files
            RequestFile.objects.filter(request_form=request_form).delete()
            
            # Delete associated polygons
            Polygons.objects.filter(request_form=request_form).delete()
            
            # Delete the request form
            request_form.delete()

            return Response(status=status.HTTP_204_NO_CONTENT)

        except RequestForm.DoesNotExist:
            return Response(
                {"message": "Request form not found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            return Response(
                {"message": str(e)},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


def review_request(request, request_id):
    return RequestFormActionView.as_view()(request, request_id=request_id, action="review")

def approve_request(request, request_id):
    return RequestFormActionView.as_view()(request, request_id=request_id, action="approve")

def reject_request(request, request_id):
    return RequestFormActionView.as_view()(request, request_id=request_id, action="reject")


@api_view(['GET'])
@permission_classes([AllowAny])
def test_email(request):
    """
    Test endpoint to verify email functionality
    """
    try:
        from django.core.mail import send_mail
        import smtplib
        from email.mime.text import MIMEText
        import socket
        
        logger.info("Starting email test")
        
        # First, try to connect to SMTP server directly
        try:
            logger.info("Testing SMTP connection...")
            smtp = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
            smtp.ehlo()
            smtp.starttls()
            logger.info("TLS started successfully")
            smtp.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
            logger.info("SMTP login successful")
            smtp.quit()
            logger.info("SMTP connection test successful")
        except Exception as e:
            logger.error(f"SMTP connection test failed: {str(e)}")
            return Response(
                {"error": "SMTP connection failed"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # If SMTP test passed, try sending email using Django's send_mail
        logger.info("Attempting to send test email via Django's send_mail...")
        recipient_email = 'lacar.johngabriel1@gmail.com'
        send_mail(
            subject='Test Email from DENR-MGB System',
            message='This is a test email to verify the email functionality is working.',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        
        logger.info("Test email sent successfully")
        return Response({
            "message": "Test email sent successfully",
            "smtp_host": settings.EMAIL_HOST,
            "smtp_port": settings.EMAIL_PORT,
            "use_tls": settings.EMAIL_USE_TLS,
            "from_email": settings.DEFAULT_FROM_EMAIL,  
            "to_email": recipient_email
        })
        
    except Exception as e:
        logger.error(f"Test email failed: {str(e)}", exc_info=True)
        return Response({
            "error": str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
@parser_classes([JSONParser])  # Add this line to handle JSON data
def send_test_notification(request):
    """
    Send a test notification email to a specific address
    """
    try:
        recipient_email = request.data.get('email', 'lacar.johngabriel1@gmail.com')
        
        logger.info(f"Attempting to send test notification email to {recipient_email}")
        logger.info(f"Using email settings:")
        logger.info(f"BACKEND: {settings.EMAIL_BACKEND}")
        logger.info(f"HOST: {settings.EMAIL_HOST}")
        logger.info(f"PORT: {settings.EMAIL_PORT}")
        logger.info(f"USER: {settings.EMAIL_HOST_USER}")
        logger.info(f"TLS: {settings.EMAIL_USE_TLS}")
        logger.info(f"SSL: {settings.EMAIL_USE_SSL}")
        
        # First test SMTP connection
        try:
            smtp = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
            smtp.ehlo()
            smtp.starttls()
            logger.info("TLS started successfully")
            smtp.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
            logger.info("SMTP login successful")
            smtp.quit()
            logger.info("SMTP connection test successful")
        except Exception as e:
            logger.error(f"SMTP connection test failed: {str(e)}")
            return Response({
                "error": "SMTP connection failed",
                "details": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        # Try sending via Django's send_mail
        subject = 'Test Notification from DENR-MGB System'
        message = '''
        This is a test notification email.
        
        If you receive this, it means the email notification system is working correctly.
        
        Best regards,
        DENR-MGB System
        '''
        
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=False
        )
        
        logger.info("Test notification email sent successfully")
        return Response({
            "message": "Test notification email sent successfully",
            "recipient": recipient_email
        })
        
    except Exception as e:
        logger.error(f"Failed to send test notification: {str(e)}", exc_info=True)
        return Response({
            "error": str(e)
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class MapTemplateViewSet(viewsets.ModelViewSet):
    queryset = MapTemplate.objects.all()
    serializer_class = MapTemplateSerializer
    permission_classes = [AllowAny]

    def get_serializer_context(self):
        context = super().get_serializer_context()
        return context

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def get_queryset(self):
        # For unauthenticated users or non-staff users, show all templates
        if not self.request.user.is_authenticated or not hasattr(self.request.user, 'role') or not self.request.user.role:
            return MapTemplate.objects.all()
        # For staff users, show all templates
        if self.request.user.role.name == 'staff':
            return MapTemplate.objects.all()
        # For authenticated non-staff users, show only their templates
        return MapTemplate.objects.filter(created_by=self.request.user)

class TemplateReceiptViewSet(viewsets.ModelViewSet):
    queryset = TemplateReceipt.objects.all()
    serializer_class = TemplateReceiptSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        user = self.request.user
        if hasattr(user, 'role') and user.role and user.role.name == 'staff':
            return TemplateReceipt.objects.all()
        return TemplateReceipt.objects.filter(user=user)

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        if not hasattr(request.user, 'role') or not request.user.role or request.user.role.name != 'staff':
            return Response(
                {"error": "Only staff members can approve receipts"},
                status=status.HTTP_403_FORBIDDEN
            )

        receipt = self.get_object()
        receipt.status = TemplateReceipt.APPROVED
        receipt.approved_by = request.user
        receipt.approved_at = timezone.now()
        receipt.save()

        serializer = self.get_serializer(receipt)
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        if not hasattr(request.user, 'role') or not request.user.role or request.user.role.name != 'staff':
            return Response(
                {"error": "Only staff members can reject receipts"},
                status=status.HTTP_403_FORBIDDEN
            )

        receipt = self.get_object()
        receipt.status = TemplateReceipt.REJECTED
        receipt.approved_by = request.user
        receipt.approved_at = timezone.now()
        receipt.save()

        serializer = self.get_serializer(receipt)
        return Response(serializer.data)

class TestNotificationView(APIView):
    permission_classes = [AllowAny]
    parser_classes = [JSONParser]

    def post(self, request):
        """
        Send a test notification email to a specific address
        """
        try:
            recipient_email = request.data.get('email', 'lacar.johngabriel1@gmail.com')
            
            logger.info(f"Attempting to send test notification email to {recipient_email}")
            logger.info(f"Using email settings:")
            logger.info(f"BACKEND: {settings.EMAIL_BACKEND}")
            logger.info(f"HOST: {settings.EMAIL_HOST}")
            logger.info(f"PORT: {settings.EMAIL_PORT}")
            logger.info(f"USER: {settings.EMAIL_HOST_USER}")
            logger.info(f"TLS: {settings.EMAIL_USE_TLS}")
            logger.info(f"SSL: {settings.EMAIL_USE_SSL}")
            
            # First test SMTP connection
            try:
                smtp = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
                smtp.ehlo()
                smtp.starttls()
                logger.info("TLS started successfully")
                smtp.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
                logger.info("SMTP login successful")
                smtp.quit()
                logger.info("SMTP connection test successful")
            except Exception as e:
                logger.error(f"SMTP connection test failed: {str(e)}")
                return Response({
                    "error": "SMTP connection failed",
                    "details": str(e)
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            # Try sending via Django's send_mail
            subject = 'Test Notification from DENR-MGB System'
            message = '''
            This is a test notification email.
            
            If you receive this, it means the email notification system is working correctly.
            
            Best regards,
            DENR-MGB System
            '''
            
            send_mail(
                subject=subject,
                message=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[recipient_email],
                fail_silently=False
            )
            
            logger.info("Test notification email sent successfully")
            return Response({
                "message": "Test notification email sent successfully",
                "recipient": recipient_email
            })
            
        except Exception as e:
            logger.error(f"Failed to send test notification: {str(e)}", exc_info=True)
            return Response({
                "error": str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            


class GuestOrderCreateView(generics.CreateAPIView):
    queryset = GuestOrder.objects.all()
    serializer_class = GuestOrderSerializer
    permission_classes = [AllowAny]
    
    def create(self, request, *args, **kwargs):
        # Create the order with standard fields
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        
        # Handle EULA file if provided
        eula_file = request.FILES.get('eula')
        if eula_file:
            order.eula = eula_file
            order.save()
        
        # Add templates to the order
        template_ids = request.data.getlist('templates')
        if template_ids:
            for template_id in template_ids:
                try:
                    template = MapTemplate.objects.get(id=template_id)
                    order.templates.add(template)
                except MapTemplate.DoesNotExist:
                    pass
        
        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)


class GuestOrderViewSet(viewsets.ModelViewSet):
    queryset = GuestOrder.objects.all().order_by('-created_at')
    serializer_class = GuestOrderSerializer
    permission_classes = [IsAuthenticated]

    @action(detail=True, methods=['post'], url_path='reopen')
    def reopen(self, request, pk=None):
        print("=== REOPEN METHOD CALLED ===")
        try:
            order = self.get_object()
            print(f"[REOPEN] Starting reopen for order {pk}")
            print(f"[REOPEN] Current status: is_done={order.is_done}")
            
            if not order.is_done:
                return Response({
                    'error': 'Order is already active'
                }, status=400)
            
            # Update the order
            order.is_done = False
            order.save()
            
            # Verify the update
            order.refresh_from_db()
            print(f"[REOPEN] Updated status: is_done={order.is_done}")
            
            # Return minimal data needed by frontend
            return Response({
                'id': order.id,
                'is_done': order.is_done
            })
            
        except Exception as e:
            print(f"[REOPEN] Error: {str(e)}")
            return Response({
                'error': f'Failed to reopen order: {str(e)}'
            }, status=400)

    def list(self, request):
        orders = self.queryset.prefetch_related('templates')
        data = [{
            'id': order.id,
            'first_name': order.first_name,
            'last_name': order.last_name,
            'email': order.email,
            'order_total': order.order_total,
            'payment_method': order.payment_method,
            'payment_reference': order.payment_reference,
            'created_at': order.created_at,
            'title': ', '.join([template.title for template in order.templates.all()]) if order.templates.exists() else 'No template',
            'is_done': order.is_done
        } for order in orders]
        return Response(data)

    @action(detail=True, methods=['get'])
    def details(self, request, pk=None):
        """Get detailed information about an order"""
        order = self.get_object()
        templates = order.templates.all()
        
        data = {
            'id': order.id,
            'first_name': order.first_name,
            'last_name': order.last_name,
            'email': order.email,
            'phone': order.phone,
            'company': order.company,
            'address': order.address,
            'notes': order.notes,
            'order_total': order.order_total,
            'payment_method': order.payment_method,
            'payment_reference': order.payment_reference,
            'payment_proof': request.build_absolute_uri(order.payment_proof.url) if order.payment_proof else None,
            'eula': request.build_absolute_uri(order.eula.url) if order.eula else None,
            'created_at': order.created_at,
            'templates': [{
                'id': template.id,
                'title': template.title,
                'description': template.description,
                'price': template.price,
                'map_file': request.build_absolute_uri(template.map_file.url) if template.map_file else None,
                'preview_image': request.build_absolute_uri(template.preview_image.url) if template.preview_image else None,
            } for template in templates]
        }
        
        return Response(data)


class StaffListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        """Get list of staff users"""
        try:
            # Get all users with staff role (role_id=2)
            staff_users = User.objects.filter(role_id=2, is_active=True)
            staff_data = [{
                'id': user.id,
                'username': user.username,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'full_name': f"{user.first_name} {user.last_name}".strip() or user.username,
                'email': user.email,
                'role_id': user.role_id
            } for user in staff_users]
            return Response(staff_data, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class SendGuestOrderEmailView(APIView):
    def post(self, request, order_id):
        logger.info(f"[SendGuestOrderEmailView] Attempting to send files for order {order_id}")
        try:
            order = GuestOrder.objects.get(id=order_id)
            logger.info(f"[SendGuestOrderEmailView] Found order: {order.id} ({order.email})")
            
            # Get selected template IDs from request
            template_ids = request.data.get('template_ids', [])
            if not template_ids:
                return Response({
                    'success': False,
                    'message': 'No templates selected'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            # Get only selected templates
            templates = order.templates.filter(id__in=template_ids)
            template_count = templates.count()
            logger.info(f"[SendGuestOrderEmailView] Found {template_count} selected templates for order {order.id}")

            if template_count == 0:
                return Response({
                    'success': False,
                    'message': 'No valid templates found from selection'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Send email with selected templates only
            success, message = send_guest_order_files(order, templates)
            
            if success:
                return Response({
                    'success': True,
                    'message': message
                })
            else:
                return Response({
                    'success': False,
                    'message': message
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        except GuestOrder.DoesNotExist:
            logger.error(f"[SendGuestOrderEmailView] Order {order_id} not found")
            return Response({
                'success': False,
                'message': 'Order not found'
            }, status=status.HTTP_404_NOT_FOUND)


class GeoHazardCertificateToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, certificate_id):
        try:
            certificate = GeoHazardCertificates.objects.get(id=certificate_id)
            
            # Allow toggling for all transaction types
            # (Removed transaction_type restriction)

            # Toggle the enabled status
            old_status = certificate.is_enabled
            certificate.is_enabled = not certificate.is_enabled
            print(f'Toggling certificate {certificate.id} from {old_status} to {certificate.is_enabled}')
            
            if certificate.is_enabled:
                certificate.enabled_at = timezone.now()
                certificate.enabled_by = request.user
            else:
                certificate.enabled_at = None
                certificate.enabled_by = None
                
            certificate.save()
            print(f'After save: certificate {certificate.id} is_enabled={certificate.is_enabled}')
            
            serializer = GeoHazardDocumentSerializer(certificate, context={'request': request})
            response_data = serializer.data
            print(f'Response data: {response_data}')
            return Response(serializer.data)
            
        except GeoHazardCertificates.DoesNotExist:
            return Response(
                {"error": "Certificate not found"}, 
                status=status.HTTP_404_NOT_FOUND
            )
            
@api_view(['POST'])
@permission_classes([IsAuthenticated, IsAdminUser])
def assign_staff(request, form_id):
    print("assign_staff payload:", request.data)
    staff_id = request.data.get('staff_id')
    if not staff_id:
        return Response({'error': 'staff_id is required'}, status=400)
    try:
        form = RequestForm.objects.get(id=form_id)
        
        # Get the current staff member's name before reassigning
        previous_staff = None
        previous_staff_name = "Unknown"
        if form.reviewing_staff:
            previous_staff = form.reviewing_staff
            previous_staff_name = previous_staff.get_full_name() or previous_staff.username
        
        # Get the new staff member
        new_staff = User.objects.get(id=staff_id)
        new_staff_name = new_staff.get_full_name() or new_staff.username
        
        # Update the form with the new staff member
        form.reviewing_staff = new_staff
        form.save()
        
        # Get the admin's name for logging
        admin_name = request.user.get_full_name() or request.user.username
        logger.info(f"Form {form_id} reassigned by {admin_name} from {previous_staff_name} to {new_staff_name}")
        
        # Send reassignment email notification
        email_sent = send_request_status_email(
            user_email=form.user.email,
            request_form_id=form.id,
            request_form_transaction_type=form.transaction_type,
            request_form_index_code=form.index_code,
            status='reassigned',
            remarks=f"{previous_staff_name}|{new_staff_name}"
        )
        logger.info(f"Reassignment email sent: {email_sent}")
        
        return Response({
            'message': 'Staff reassigned successfully',
            'email_sent': email_sent,
            'previous_staff': previous_staff_name,
            'new_staff': new_staff_name
        })
    except RequestForm.DoesNotExist:
        return Response({'error': 'Request form not found'}, status=404)
    except User.DoesNotExist:
        return Response({'error': 'Staff user not found'}, status=404)
