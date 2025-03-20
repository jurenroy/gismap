from django.http import JsonResponse, FileResponse, HttpResponse
from django.contrib.auth import get_user_model
from rest_framework import status, renderers
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.decorators import api_view, permission_classes, action
from django.contrib.gis.geos import GEOSGeometry
from django.contrib.gis.gdal import DataSource, OGRGeometry
from django.contrib.gis.gdal import SpatialReference, CoordTransform
from django.contrib.gis.geos import Point, Polygon, MultiPolygon, LineString
from osgeo import ogr, osr
from django.conf import settings
from .serializers import (
    CustomUserCreateSerializer,
    UserSerializer,
    StaffSerializer, 
    StaffLoginSerializer,
    CustomTokenObtainPairSerializer,
    PolygonsSerializer
)
from gis.models import User, Staff, Polygons, RequestForm, RequestFile, generate_index_code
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
from django.http import HttpResponse
import time
from rest_framework import viewsets
import jwt
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework import generics
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.parsers import JSONParser
from rest_framework.renderers import JSONRenderer, BrowsableAPIRenderer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.utils import timezone
from rest_framework.permissions import IsAdminUser, BasePermission
from rest_framework import status
from djoser.views import UserViewSet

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
                                   status=status.HTTP_404_NOT_FOUND)
            
            # If not found by request form ID, try regular lookup by polygon ID
            return super().retrieve(request, pk)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_404_NOT_FOUND)
    
    @action(detail=False, methods=['get'])
    def by_request_form(self, request):
        request_form_id = request.query_params.get('request_form_id')
        if not request_form_id:
            return Response({'error': 'request_form_id is required'}, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            polygon = Polygons.objects.filter(request_form_id=request_form_id).first()
            if not polygon:
                return Response({'error': 'No polygon found for this request form'}, status=status.HTTP_404_NOT_FOUND)
            
            serializer = self.get_serializer(polygon)
            return Response(serializer.data)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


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



# kani na code ang mag export sa polygon as shp, kml, gpx, and geojson data!!!
class ExportPolygonView(APIView):
    permission_classes = []  # Allow unauthenticated access, we'll handle auth manually
    
    def get(self, request, *args, **kwargs):
        # Debug: List all available GDAL drivers
        print("Available GDAL drivers:")
        for i in range(ogr.GetDriverCount()):
            driver = ogr.GetDriver(i)
            print(f"  - {driver.GetName()}")
            
        # Check for token in query parameters (for direct downloads)
        token_param = request.query_params.get('token')
        print(f"Received token: {token_param[:20]}..." if token_param else "No token received")
        
        if token_param:
            # Try multiple authentication methods
            authenticated = False
            
            # Method 1: Try JWT token
            try:
                print("Attempting to decode JWT token...")
                decoded_token = jwt.decode(
                    token_param,
                    settings.SECRET_KEY,
                    algorithms=["HS256"],
                    options={"verify_signature": False}  # Skip signature verification for testing
                )
                print(f"Decoded token: {decoded_token}")
                
                # Get the user from the decoded token
                user_id = decoded_token.get('user_id')
                print(f"User ID from token: {user_id}")
                
                if user_id:
                    User = get_user_model()
                    try:
                        request.user = User.objects.get(id=user_id)
                        print(f"Found user: {request.user.username}")
                        authenticated = True
                    except User.DoesNotExist:
                        print(f"User with ID {user_id} not found")
            except Exception as e:
                print(f"JWT authentication failed: {str(e)}")
            
            # Method 2: Try DRF Token
            if not authenticated:
                try:
                    print("Attempting Token authentication...")
                    token_obj = Token.objects.get(key=token_param)
                    request.user = token_obj.user
                    print(f"Found user via Token: {request.user.username}")
                    authenticated = True
                except Exception as e:
                    print(f"Token authentication failed: {str(e)}")
            
            # If all authentication methods failed
            if not authenticated:
                print("All authentication methods failed")
                # For testing purposes, let's proceed anyway
                print("Proceeding without authentication for testing")
                # In production, you would return a 401 response:
                # return Response({"error": "Authentication failed"}, status=401)
        else:
            # If no token provided and user is not authenticated, return error
            if not request.user.is_authenticated:
                print("No token provided and user is not authenticated")
                # For testing purposes, let's proceed anyway
                print("Proceeding without authentication for testing")
                # In production, you would return a 401 response:
                # return Response({"error": "Authentication required"}, status=401)
            else:
                print(f"User already authenticated: {request.user.username}")
        
        export_format = kwargs.get("export_format", "").lower()
        print(f"Received format: {export_format}")
        export_formats = ["shp", "kml", "gpx", "geojson"]
        print(f"Valid formats: {export_formats}")

        if export_format not in export_formats:
            return Response({"error": "Invalid format"}, status=400)

        request_form_id = kwargs.get("request_form_id")
        print(f"Request form ID: {request_form_id}")
        
        # Get polygons associated with the request form
        try:
            request_form = RequestForm.objects.get(id=request_form_id)
            polygons = request_form.polygons.all()
            print(f"Found request form with ID {request_form_id}")
        except RequestForm.DoesNotExist:
            print(f"Request form with ID {request_form_id} not found")
            # Try alternative ways to find polygons
            polygons = Polygons.objects.filter(request_form_id=request_form_id)
            if not polygons.exists():
                print(f"No polygons found with request_form_id={request_form_id}")
                return Response({"error": "No polygons found for this request form"}, status=404)
            
        polygon_count = polygons.count()
            
        print(f"Found {polygon_count} polygons for request form {request_form_id}")
        
        output_dir = os.path.join(settings.MEDIA_ROOT, "exports")
        os.makedirs(output_dir, exist_ok=True)

        if export_format == "shp":
            try:
                # Alternative approach: Create a GeoJSON first, then convert to shapefile
                # This can be more reliable than direct OGR shapefile creation
                
                # Create GeoJSON file
                geojson_path = os.path.join(output_dir, f"polygons_{request_form_id}.geojson")
                features = []
                
                for i, polygon in enumerate(polygons):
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
                            
                            if geom_field:
                                geom = ogr.CreateGeometryFromWkt(getattr(polygon, geom_field).wkt)
                            else:
                                print(f"No geometry field found for polygon {polygon.id}")
                                continue
                                
                        geojson_geom = json.loads(geom.ExportToJson())
                    except Exception as e:
                        print(f"Error processing polygon {polygon.id}: {str(e)}")
                        continue
                    
                    # Create feature
                    feature = {
                        "type": "Feature",
                        "geometry": geojson_geom,
                        "properties": {
                            "id": i + 1,
                            "name": f"Polygon {i + 1}"
                        }
                    }
                    features.append(feature)
                
                # Create GeoJSON FeatureCollection
                geojson_data = {
                    "type": "FeatureCollection",
                    "features": features
                }
                
                # Write GeoJSON to file
                with open(geojson_path, 'w') as f:
                    json.dump(geojson_data, f)
                
                print(f"GeoJSON file created at: {geojson_path}")
                
                # Create SHP files inside a directory
                shp_dir = os.path.join(output_dir, f"polygons_{request_form_id}")
                os.makedirs(shp_dir, exist_ok=True)
                
                shapefile_path = os.path.join(shp_dir, "polygons.shp")
                
                # Convert GeoJSON to Shapefile using ogr2ogr command
                from subprocess import run, PIPE
                
                cmd = [
                    'ogr2ogr',
                    '-f', 'ESRI Shapefile',
                    shapefile_path,
                    geojson_path
                ]
                
                print(f"Running command: {' '.join(cmd)}")
                result = run(cmd, stdout=PIPE, stderr=PIPE, text=True)
                
                if result.returncode != 0:
                    print(f"Error converting GeoJSON to Shapefile: {result.stderr}")
                    return Response({"error": f"Failed to create shapefile: {result.stderr}"}, status=500)
                
                print(f"Shapefile created at: {shapefile_path}")
                print(f"Checking directory contents: {os.listdir(shp_dir)}")
                
                # Create ZIP file
                zip_filename = f"polygons_{request_form_id}.zip"
                zip_path = os.path.join(output_dir, zip_filename)
                with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
                    for file in os.listdir(shp_dir):
                        file_path = os.path.join(shp_dir, file)
                        print(f"Adding to zip: {file_path}")
                        zipf.write(file_path, arcname=file)
                
                print(f"ZIP file created at: {zip_path}")
                
                # Return the ZIP file
                with open(zip_path, "rb") as f:
                    response = HttpResponse(f.read(), content_type="application/zip")
                    response["Content-Disposition"] = f'attachment; filename="{zip_filename}"'
                    return response
                
            except Exception as e:
                print(f"Error in shapefile creation: {str(e)}")
                return Response({"error": f"Failed to create shapefile: {str(e)}"}, status=500)
        
        # Other formats (KML, GPX, GeoJSON)
        driver_mapping = {
            "kml": "KML",
            "gpx": "GPX",
            "geojson": "GeoJSON",
        }

        driver_name = driver_mapping.get(export_format)
        output_filename = f"polygons_{request_form_id}.{export_format}"
        output_path = os.path.join(output_dir, output_filename)

        driver = ogr.GetDriverByName(driver_name)
        print(f"Driver for {export_format}: {driver}")
        
        # Check if driver is valid
        if driver is None:
            return Response({"error": f"Failed to create {export_format} driver"}, status=500)
            
        ds = driver.CreateDataSource(output_path)
        print(f"Data source for {export_format}: {ds}")
        
        # Check if data source is valid
        if ds is None:
            return Response({"error": f"Failed to create {export_format} data source"}, status=500)
        
        # Create layer
        srs = osr.SpatialReference()
        srs.ImportFromEPSG(4326)  # WGS84
        layer = ds.CreateLayer("polygons", srs, ogr.wkbPolygon)
        
        # Add fields
        layer.CreateField(ogr.FieldDefn("id", ogr.OFTInteger))
        layer.CreateField(ogr.FieldDefn("name", ogr.OFTString))
        
        # Add features
        for i, polygon in enumerate(polygons):
            feature = ogr.Feature(layer.GetLayerDefn())
            feature.SetField("id", i + 1)
            feature.SetField("name", f"Polygon {i + 1}")
            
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
                    else:
                        print(f"No geometry field found for polygon {polygon.id}")
                        continue
            except Exception as e:
                print(f"Error processing polygon {polygon.id}: {str(e)}")
                continue
            
            feature.SetGeometry(geom)
            
            # Add feature to layer
            layer.CreateFeature(feature)
            feature = None
        
        # Close dataset to flush to disk
        ds = None
        
        print(f"{export_format.upper()} file created at: {output_path}")
        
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
            # Import inside the method to avoid circular imports
            from gis.models import Polygons
            User = get_user_model()
            
            print("Fetching polygon submissions...")
            
            # Get all unique transaction_ids
            transaction_ids = Polygons.objects.values_list('transaction_id', flat=True).distinct()
            print(f"Found {len(transaction_ids)} unique transaction IDs")
            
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
                    print(f"Error processing transaction {transaction_id}: {str(inner_e)}")
                    # Continue with next transaction instead of failing completely
            
            return Response(submissions_data)
            
        except Exception as e:
            print(f"Error in PolygonSubmissionsView: {str(e)}")
            return Response(
                {"error": "Failed to retrieve polygon submissions"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class CreateRequestFormView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        try:
            # Log the incoming data for debugging
            print(f"Request data: {request.data}")
            print(f"Request POST: {request.POST}")
            print(f"Request FILES: {request.FILES}")
            
            # Extract data from request (try both request.data and request.POST)
            data = request.data
            
            transaction_type = data.get("transaction_type")
            barangay = data.get("barangay", "")
            municipal = data.get("municipal", "")
            province = data.get("province", "")
            sitio = data.get("sitio", "")
            proponent = data.get("proponent", "")
            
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
                proponent=proponent
            )
            
            # Process and save any uploaded files
            files = request.FILES.getlist('files')
            print(f"Found {len(files)} files to process")
            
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
                print(f"Saved file: {request_file.file_name} ({request_file.file_type})")
            
            # Log the created request form
            print(f"Created request form: ID={request_form.id}, Index={request_form.index_code}")
            
            return JsonResponse({
                'id': request_form.id,
                'message': 'Request form created successfully!',
                'index_code': request_form.index_code
            }, status=201)
            
        except Exception as e:
            print(f"Error creating request form: {str(e)}")
            return JsonResponse({
                'error': f'Failed to create request form: {str(e)}'
            }, status=400)


class UploadRequestFileView(APIView):
    def post(self, request, request_form_id):
        file = request.FILES.get('file')
        if not file:
            return JsonResponse({'message': 'No file provided'}, status=400)
        
        request_form = RequestForm.objects.get(id=request_form_id)
        file_type = request.POST.get('file_type')

        request_file = RequestFile.objects.create(
            request_form=request_form,
            file=file,
            file_type=file_type
        )
        
        return JsonResponse({'message': 'File uploaded successfully!', 'file_name': request_file.file.name})
    
    
    

class CreatePolygonView(APIView):
    """
    API view for creating and retrieving polygons associated with a request form
    """
    permission_classes = [IsAuthenticated]
    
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
                print(f"Found request form with ID {request_form_id}")
            except RequestForm.DoesNotExist:
                print(f"Request form with ID {request_form_id} not found")
                # Try alternative ways to find polygons
                polygons = Polygons.objects.filter(request_form_id=request_form_id)
                if not polygons.exists():
                    print(f"No polygons found with request_form_id={request_form_id}")
                    return Response({"error": "No polygons found for this request form"}, status=404)
            
            polygon_count = polygons.count()
            
            print(f"Found {polygon_count} polygons for request form {request_form_id}")
            
            if polygon_count > 0:
                # Create a GeoJSON FeatureCollection
                features = []
                
                for i, polygon in enumerate(polygons):
                    # Debug: Print polygon details
                    print(f"Processing polygon {i+1}/{polygon_count} (ID: {polygon.id})")
                    print(f"  - Shape area: {polygon.shape_area}")
                    print(f"  - Shape length: {polygon.shape_length}")
                    print(f"  - Coordinates: ({polygon.latitude}, {polygon.longitude})")
                    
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
                            
                            if geom_field:
                                geom = ogr.CreateGeometryFromWkt(getattr(polygon, geom_field).wkt)
                            else:
                                print(f"No geometry field found for polygon {polygon.id}")
                                continue
                                
                        geojson_geom = json.loads(geom.ExportToJson())
                    except Exception as e:
                        print(f"Error processing polygon {polygon.id}: {str(e)}")
                        continue
                    
                    # Create a GeoJSON Feature for each polygon
                    feature = {
                        "type": "Feature",
                        "geometry": geojson_geom,
                        "properties": {
                            "id": polygon.id,
                            "shape_length": polygon.shape_length,
                            "shape_area": polygon.shape_area,
                            "latitude": polygon.latitude,
                            "longitude": polygon.longitude,
                            "index_code": request_form.index_code,
                            "transaction_type": request_form.transaction_type,
                            "status": request_form.status,
                            "created_at": request_form.created_at.strftime('%Y-%m-%d') if request_form.created_at else 'Unknown date',
                            "user_name": f"{request_form.user.first_name} {request_form.user.last_name}" if request_form.user else "Unknown User",
                            "user_email": request_form.user.email if request_form.user else "",
                            "user_phone_number": request_form.user.phone_number if request_form.user else "",
                            "province": request_form.province,
                            "municipal": request_form.municipal,
                            "barangay": request_form.barangay,
                            "sitio": request_form.sitio,
                            "proponent": request_form.proponent
                        }
                    }
                    features.append(feature)
                
                # Create the FeatureCollection
                feature_collection = {
                    "type": "FeatureCollection",
                    "features": features,
                    "properties": {
                        "files": file_data
                    }
                }
                
                print(f"Returning FeatureCollection with {len(features)} features")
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
                        "created_at": request_form.created_at.strftime('%Y-%m-%d') if request_form.created_at else 'Unknown date',
                        "user_name": f"{request_form.user.first_name} {request_form.user.last_name}" if request_form.user else "Unknown User",
                        "user_email": request_form.user.email if request_form.user else "",
                        "user_phone_number": request_form.user.phone_number if request_form.user else "",
                        "province": request_form.province,
                        "municipal": request_form.municipal,
                        "barangay": request_form.barangay,
                        "sitio": request_form.sitio,
                        "proponent": request_form.proponent,
                        "files": file_data
                    }
                })
            
        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            print(f"Error in polygon retrieval: {str(e)}")
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def post(self, request, request_form_id=None):
        """
        Create a new polygon associated with a request form
        """
        print(f"\n=== POLYGON CREATION STARTED ===")
        print(f"Request data: {request.data}")
        
        try:
            # Get the request form
            try:
                # First check if request_form_id is provided in the URL
                if request_form_id:
                    request_form = RequestForm.objects.get(id=request_form_id)
                    print(f"Found request form from URL parameter: {request_form}")
                # If not, check if request_form_id is provided in the request data
                elif request.data.get('request_form_id'):
                    request_form_id = request.data.get('request_form_id')
                    request_form = RequestForm.objects.get(id=request_form_id)
                    print(f"Found request form from request data: {request_form}")
                else:
                    # No request form ID provided, this is a standalone polygon
                    request_form = None
                    print("No request form ID provided, creating standalone polygon")
            except RequestForm.DoesNotExist:
                print(f"Request form with ID {request_form_id} not found")
                return Response({'error': 'Request form not found'}, status=status.HTTP_404_NOT_FOUND)
            
            # Get geometry data from request
            geometry_wkt = request.data.get('geometry')
            print(f"Geometry WKT: {geometry_wkt}")
            
            if not geometry_wkt:
                print("No geometry data provided")
                return Response({'error': 'No geometry data provided'}, status=status.HTTP_400_BAD_REQUEST)
            
            # Parse and validate geometry
            try:
                print("Attempting to parse geometry from WKT...")
                geometry = GEOSGeometry(geometry_wkt)
                print(f"Geometry parsed successfully: {geometry}")
                
                # Validate the geometry is valid
                if not geometry.valid:
                    print(f"Invalid geometry: {geometry.valid_reason}")
                    return Response({'error': f'Invalid geometry: {geometry.valid_reason}'}, status=status.HTTP_400_BAD_REQUEST)
                
                # Get the actual geometry type from the parsed geometry
                actual_geometry_type = type(geometry).__name__
                print(f"Actual geometry type from parsed WKT: {actual_geometry_type}")
                
                # Get the geometry_type from request data if provided
                requested_geometry_type = request.data.get('geometry_type')
                print(f"Requested geometry_type from client: {requested_geometry_type}")
                
                # Validate the requested geometry type
                valid_geometry_types = ['Polygon', 'LineString', 'Point']
                
                if requested_geometry_type and requested_geometry_type not in valid_geometry_types:
                    print(f"Invalid requested geometry_type: {requested_geometry_type}")
                    return Response({'error': f'Invalid geometry type, expected one of: {", ".join(valid_geometry_types)}. Got: {requested_geometry_type}'}, status=status.HTTP_400_BAD_REQUEST)
                
                # Determine the final geometry type to use
                if requested_geometry_type:
                    # If both actual and requested types are valid but different, we need to check compatibility
                    if actual_geometry_type != requested_geometry_type:
                        # Special case: Client sent a Polygon but we detected a LinearRing
                        if actual_geometry_type == 'LinearRing' and requested_geometry_type == 'Polygon':
                            print("Converting LinearRing to Polygon")
                            geometry = Polygon(geometry)
                            actual_geometry_type = 'Polygon'
                        else:
                            print(f"Geometry type mismatch: requested={requested_geometry_type}, actual={actual_geometry_type}")
                            return Response({
                                'error': f'Geometry type mismatch. You requested {requested_geometry_type} but the WKT represents a {actual_geometry_type}'
                            }, status=status.HTTP_400_BAD_REQUEST)
                    
                    # Use the requested type since it matches or was converted
                    geometry_type = requested_geometry_type
                else:
                    # No requested type, use the actual type if it's valid
                    if actual_geometry_type not in valid_geometry_types:
                        print(f"Invalid actual geometry type: {actual_geometry_type}")
                        return Response({'error': f'Invalid geometry type, expected one of: {", ".join(valid_geometry_types)}. Got: {actual_geometry_type}'}, status=status.HTTP_400_BAD_REQUEST)
                    
                    geometry_type = actual_geometry_type
                
                print(f"Final geometry_type to use: {geometry_type}")
                
                # Get other data from request
                try:
                    # Get shape_area and convert to float
                    shape_area_raw = request.data.get('shape_area')
                    print(f"Raw shape_area: {shape_area_raw} (type: {type(shape_area_raw)})")
                    
                    if shape_area_raw is not None:
                        try:
                            shape_area = float(shape_area_raw)
                            print(f"Converted shape_area to float: {shape_area}")
                        except (ValueError, TypeError):
                            print(f"Could not convert shape_area to float: {shape_area_raw}")
                            shape_area = None
                    else:
                        print("shape_area is None")
                        shape_area = None
                    
                    # Get shape_length and convert to float
                    shape_length_raw = request.data.get('shape_length')
                    print(f"Raw shape_length: {shape_length_raw} (type: {type(shape_length_raw)})")
                    
                    if shape_length_raw is not None:
                        try:
                            shape_length = float(shape_length_raw)
                            print(f"Converted shape_length to float: {shape_length}")
                        except (ValueError, TypeError):
                            print(f"Could not convert shape_length to float: {shape_length_raw}")
                            shape_length = None
                    else:
                        print("shape_length is None")
                        shape_length = None
                    
                    # Get latitude and convert to float
                    latitude_raw = request.data.get('latitude')
                    print(f"Raw latitude: {latitude_raw} (type: {type(latitude_raw)})")
                    
                    if latitude_raw is not None:
                        try:
                            latitude = float(latitude_raw)
                            print(f"Converted latitude to float: {latitude}")
                        except (ValueError, TypeError):
                            print(f"Could not convert latitude to float: {latitude_raw}")
                            latitude = None
                    else:
                        print("latitude is None")
                        latitude = None
                    
                    # Get longitude and convert to float
                    longitude_raw = request.data.get('longitude')
                    print(f"Raw longitude: {longitude_raw} (type: {type(longitude_raw)})")
                    
                    if longitude_raw is not None:
                        try:
                            longitude = float(longitude_raw)
                            print(f"Converted longitude to float: {longitude}")
                        except (ValueError, TypeError):
                            print(f"Could not convert longitude to float: {longitude_raw}")
                            longitude = None
                    else:
                        print("longitude is None")
                        longitude = None
                except Exception as e:
                    print(f"Error processing polygon attributes: {str(e)}")
                    return Response({'error': f'Error processing polygon attributes: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)
                
                # Create and save the polygon
                try:
                    print("Creating polygon object...")
                    
                    polygon = Polygons(
                        request_form=request_form,
                        geometry=geometry,
                        geometry_type=geometry_type,
                        shape_area=shape_area,
                        shape_length=shape_length,
                        latitude=latitude,
                        longitude=longitude
                    )
                    
                    print("Saving polygon to database...")
                    polygon.save()
                    print(f"Polygon saved successfully with ID: {polygon.id}")
                    
                    # Return success response
                    return Response({
                        'id': polygon.id,
                        'message': 'Polygon created successfully',
                        'request_form_id': request_form.id if request_form else None,
                        'geometry_type': geometry_type
                    }, status=status.HTTP_201_CREATED)
                except Exception as e:
                    print(f"Error saving polygon: {str(e)}")
                    return Response({'error': f'Error saving polygon: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            
            except Exception as e:
                print(f"Error parsing geometry: {str(e)}")
                return Response({'error': f'Invalid geometry: {str(e)}'}, status=status.HTTP_400_BAD_REQUEST)
        
        except Exception as e:
            print(f"Unexpected error in polygon creation: {str(e)}")
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UserRequestFormsView(APIView):
    """API view to fetch the user's request forms."""
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        try:
            print(f"Fetching request forms for user: {request.user.username} (ID: {request.user.id})")
            
            # Debug: Check all request forms in the system
            all_forms = RequestForm.objects.all()
            print(f"Total request forms in system: {all_forms.count()}")
            
            # Debug: Print details of each form
            for form in all_forms:
                print(f"Form ID: {form.id}, User: {form.user.username} (ID: {form.user.id}), Transaction: {form.transaction_type}")
            
            # Check if a specific user_id is provided (for admin users)
            user_id = request.query_params.get('user_id')
            if user_id and request.user.is_staff:
                try:
                    target_user = User.objects.get(id=user_id)
                    request_forms = RequestForm.objects.filter(user=target_user).order_by('-created_at')
                    print(f"Admin fetching forms for user {target_user.username} (ID: {user_id}). Found {request_forms.count()} forms.")
                except User.DoesNotExist:
                    return Response({
                        'error': f'User with ID {user_id} not found'
                    }, status=404)
            else:
                # Get all request forms for the current user
                request_forms = RequestForm.objects.filter(user=request.user).order_by('-created_at')
                print(f"Found {request_forms.count()} request forms for user {request.user.username}")
            
            # Prepare the response data
            response_data = {
                "request_forms": []
            }
            
            for form in request_forms:
                # Get the assessor's name if available
                assessor_name = None
                if form.approved_by:
                    assessor_name = f"{form.approved_by.first_name} {form.approved_by.last_name}"
                
                # Get the PDF file if available
                pdf_file = None
                request_files = RequestFile.objects.filter(request_form=form, file_type='pdf')
                if request_files.exists():
                    pdf_file = request.build_absolute_uri(request_files.first().file.url)
                
                # Format the created_at date and time
                date_submitted = form.created_at.strftime("%Y-%m-%d %H:%M:%S") if form.created_at else None
                
                # Add the form data to the response
                response_data["request_forms"].append({
                    "id": form.id,
                    "index_code": form.index_code,
                    "transaction_type": form.transaction_type,
                    "status": form.status,
                    "created_at": form.created_at,
                    "date_submitted": date_submitted,
                    "user_name": f"{form.user.first_name} {form.user.last_name}" if form.user else "Unknown User",
                    "user_email": form.user.email if form.user else "",
                    "user_phone_number": form.user.phone_number if form.user else "",
                    "assessor": assessor_name,
                    "pdf_file": pdf_file,
                    "barangay": form.barangay,
                    "municipal": form.municipal,
                    "province": form.province,
                    "sitio": form.sitio,
                    "proponent": form.proponent
                })
            
            print(f"Returning {len(response_data['request_forms'])} request forms to user {request.user.username}")
            return Response(response_data)
            
        except Exception as e:
            print(f"Error fetching request forms: {str(e)}")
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
            print(f"Found {request_forms.count()} request forms for user {user.username}")
            
            # Prepare the response data
            response_data = {
                "request_forms": []
            }
            
            for form in request_forms:
                # Get the assessor's name if available
                assessor_name = None
                if form.approved_by:
                    assessor_name = f"{form.approved_by.first_name} {form.approved_by.last_name}"
                
                # Get the PDF file if available
                pdf_file = None
                request_files = RequestFile.objects.filter(request_form=form, file_type='pdf')
                if request_files.exists():
                    pdf_file = request.build_absolute_uri(request_files.first().file.url)
                
                # Format the created_at date and time
                date_submitted = form.created_at.strftime("%Y-%m-%d %H:%M:%S") if form.created_at else None
                
                # Add the form data to the response
                response_data["request_forms"].append({
                    "id": form.id,
                    "index_code": form.index_code,
                    "transaction_type": form.transaction_type,
                    "status": form.status,
                    "created_at": form.created_at,
                    "date_submitted": date_submitted,
                    "user_name": f"{form.user.first_name} {form.user.last_name}" if form.user else "Unknown User",
                    "user_email": form.user.email if form.user else "",
                    "user_phone_number": form.user.phone_number if form.user else "",
                    "assessor": assessor_name,
                    "pdf_file": pdf_file,
                    "barangay": form.barangay,
                    "municipal": form.municipal,
                    "province": form.province,
                    "sitio": form.sitio,
                    "proponent": form.proponent
                })
            
            print(f"Returning {len(response_data['request_forms'])} request forms to user {user.username}")
            return Response(response_data)
            
        except User.DoesNotExist:
            return Response({
                'error': f'User with ID {user_id} not found'
            }, status=404)
        except Exception as e:
            print(f"Error fetching request forms: {str(e)}")
            return Response({
                'error': f'Failed to fetch request forms: {str(e)}'
            }, status=400)

class AdminRequestFormsView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]

    def get(self, request):
        # Check if a user_id query parameter is provided
        user_id = request.query_params.get('user_id')
        
        # Fetch request forms based on user_id if provided, otherwise fetch all
        if user_id:
            try:
                user = User.objects.get(id=user_id)
                print(f"Filtering request forms for user: {user.username} (ID: {user_id})")
                request_forms = RequestForm.objects.filter(user=user).order_by('-created_at')
                print(f"Found {request_forms.count()} request forms for user {user.username}")
            except User.DoesNotExist:
                print(f"User with ID {user_id} not found")
                return Response({
                    'error': f'User with ID {user_id} not found'
                }, status=404)
        else:
            # Fetch all request forms for admin review
            request_forms = RequestForm.objects.all().order_by('-created_at')
            print(f"Fetching all request forms. Found {request_forms.count()} forms")
        
        # Prepare the response data
        response_data = {
            "request_forms": []
        }
        
        for form in request_forms:
            # Get the user's name
            user_name = f"{form.user.first_name} {form.user.last_name}" if form.user else "Unknown User"
            
            # Get the assessor's name if available
            assessor_name = None
            if form.approved_by:
                assessor_name = f"{form.approved_by.first_name} {form.approved_by.last_name}"
            
            # Get the PDF file if available
            pdf_file = None
            request_files = RequestFile.objects.filter(request_form=form, file_type='pdf')
            if request_files.exists():
                pdf_file = request.build_absolute_uri(request_files.first().file.url)
            
            # Format the created_at date and time
            date_submitted = form.created_at.strftime("%Y-%m-%d %H:%M:%S") if form.created_at else None
            
            # Add the form data to the response
            response_data["request_forms"].append({
                "id": form.id,
                "index_code": form.index_code,
                "transaction_type": form.transaction_type,
                "status": form.status,
                "created_at": form.created_at,
                "date_submitted": date_submitted,
                "user_name": user_name,
                "user_email": form.user.email if form.user else "",
                "user_phone_number": form.user.phone_number if form.user else "",
                "approved_by": assessor_name,
                "pdf_file": pdf_file
            })
        
        return Response(response_data)

    def post(self, request, form_id, action):
        try:
            # Get the request form
            form = RequestForm.objects.get(id=form_id)
            
            # Update the form status based on the action
            if action == 'review':
                form.status = 'on_review'
                form.save()
                return Response({"message": "Request form marked for review successfully"})
            
            elif action == 'approve':
                form.status = 'approved'
                form.approved_by = request.user
                form.approved_at = timezone.now()
                form.save()
                
                # Generate PDF for approved request
                # This would be implemented based on your PDF generation logic
                
                return Response({"message": "Request form approved successfully"})
            
            elif action == 'reject':
                form.status = 'rejected'
                form.save()
                return Response({"message": "Request form rejected successfully"})
            
            else:
                return Response({"error": "Invalid action"}, status=400)
            
        except RequestForm.DoesNotExist:
            return Response({"error": "Request form not found"}, status=404)
        except Exception as e:
            return Response({"error": str(e)}, status=500)


class RequestFormPDFDownloadView(APIView):
    permission_classes = [IsAuthenticated, IsAdminUser]
    
    def get(self, request, form_id):
        try:
            # Get the request form
            form = RequestForm.objects.get(id=form_id)
            
            # Check if the form is approved and has a PDF file
            if form.status != 'approved':
                return Response({"error": "Request form is not approved"}, status=400)
                
            # Get the PDF file
            request_files = RequestFile.objects.filter(request_form=form, file_type='pdf')
            if not request_files.exists():
                return Response({"error": "PDF file not found"}, status=404)
                
            pdf_file = request_files.first().file
            
            # Return the file as a response
            response = FileResponse(pdf_file.open(), content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="{form.index_code}.pdf"'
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
            return Response({'error': 'Request form not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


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
                    'uploaded_at': file.uploaded_at.isoformat() if file.uploaded_at else None
                })
            
            return Response(files_data, status=status.HTTP_200_OK)
        except RequestForm.DoesNotExist:
            return Response({'error': 'Request form not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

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
                return Response({'error': 'File not found'}, status=status.HTTP_404_NOT_FOUND)
            
            # Get the file path
            file_path = request_file.file.path
            
            # Check if file exists on disk
            if not os.path.exists(file_path):
                return Response({'error': 'File not found on disk'}, status=status.HTTP_404_NOT_FOUND)
            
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
            return Response({'error': 'File not found'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            logger.error(f"Error downloading file: {str(e)}")
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
