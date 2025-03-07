from django.shortcuts import render
from rest_framework import viewsets, generics, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated, BasePermission
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth import get_user_model
from django.contrib.gis.geos import GEOSGeometry, Point
from django.contrib.gis.gdal import DataSource, OGRGeometry
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.db.models import Q
from django.http import FileResponse

from django.contrib.auth import get_user_model
from rest_framework import status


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
from gis.models import User, Staff, Polygons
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
import math
from django.http import HttpResponse
import time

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



# mao ni code ang mag save sa polygon padulong sa backend
class SavePolygonView(APIView):
    permission_classes = [AllowAny]
    def get_location_name(self, lat, lng):
        """
        Get location name from coordinates using OpenStreetMap Nominatim API
        """
        try:
            # Add a small delay to respect Nominatim usage policy
            time.sleep(1)
            
            # Make request to Nominatim API
            url = f"https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lng}&zoom=18&addressdetails=1"
            headers = {
                "User-Agent": "DENR-MGB-GIS/1.0"  # Identify your application as per Nominatim usage policy
            }
            response = requests.get(url, headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                # Return the display name or a formatted address
                if "display_name" in data:
                    return data["display_name"]
                elif "address" in data:
                    # Try to construct a meaningful address from components
                    addr = data["address"]
                    components = []
                    
                    # Add components in order of specificity
                    for key in ["road", "suburb", "city", "county", "state", "country"]:
                        if key in addr and addr[key]:
                            components.append(addr[key])
                    
                    if components:
                        return ", ".join(components)
            
            return "Unknown location"
        except Exception as e:
            print(f"Error fetching location name: {e}")
            return "Unknown location"

    def post(self, request):
        try:
            # Print the raw request data for debugging
            print("Raw request data:", request.data)
            
            session_id = request.data.get("session_id", str(uuid.uuid4()))
            
            if "geom" not in request.data and request.data.get("geometry_type") != "Marker":
                return Response({"error": "Geometry data is required"}, status=status.HTTP_400_BAD_REQUEST)

            # Get geometry type - this is the key field we need to ensure is set correctly
            geometry_type = request.data.get("geometry_type", "")
            print(f"Received geometry_type: {geometry_type}")
            
            # Ensure geometry_type is properly capitalized and valid
            if geometry_type.lower() == "circle":
                geometry_type = "Circle"
            elif geometry_type.lower() == "marker":
                geometry_type = "Marker"
            elif geometry_type.lower() in ["polygon", "rectangle"]:
                geometry_type = "Polygon"
            elif geometry_type.lower() == "polyline":
                geometry_type = "Polyline"
            
            print(f"Normalized geometry_type: {geometry_type}")
            
            # Get name for the geometry
            name = request.data.get("name", f"{geometry_type}_{session_id}")

            # Initialize marker as None
            marker_point = None
            location_name = None
            
            # Convert geometry and extract lat/lng
            if geometry_type == "Marker":
                latitude = float(request.data.get("latitude"))
                longitude = float(request.data.get("longitude"))
                geom = Point(longitude, latitude, srid=4326)  # Store as Point
                
                # For markers, the geometry and marker are the same
                marker_point = geom
                
                # Get location name for marker
                location_name = self.get_location_name(latitude, longitude)
                
                # For markers, set these fields to blank
                barangay = ""
                municipal = ""
                province = ""
                index_code = ""
                sitio = ""
                proponent = ""
                shape_area = 0
                shape_length = 0
                
            elif geometry_type == "Circle":
                print("Processing Circle geometry")
                # For circles, we need both the circle geometry and the center point as marker
                geom = GEOSGeometry(str(request.data["geom"]))
                latitude = float(request.data.get("latitude", 0))
                longitude = float(request.data.get("longitude", 0))
                
                # Create a marker for the center of the circle
                marker_point = Point(longitude, latitude, srid=4326)
                
                # # Get location name for circle center
                # location_name = self.get_location_name(latitude, longitude)
                
                # Required fields
                barangay = request.data.get("barangay", "Unknown Barangay")
                municipal = request.data.get("municipal", "Unknown Municipality")
                province = request.data.get("province", "Unknown Province")
                sitio = request.data.get("sitio", "")
                proponent = request.data.get("proponent", "")
                shape_area = float(request.data.get("shape_area", 0))
                shape_length = float(request.data.get("shape_length", 0))
                index_code = request.data.get("index_code")
                if index_code == "" or index_code is None:
                    index_code = 'DEFAULT_CODE'
                
            else:
                # Convert to GEOS Geometry
                geom = GEOSGeometry(str(request.data["geom"]))

                # Extract lat/lng based on geometry type
                if geom.geom_type == "Polygon" or geom.geom_type == "MultiPolygon":
                    centroid = geom.centroid
                    latitude, longitude = centroid.y, centroid.x  # Extract centroid coordinates
                    
                    # For polygons, we can use the centroid as the marker
                    marker_point = Point(longitude, latitude, srid=4326)
                    
                    # Get location name for polygon centroid
                    location_name = self.get_location_name(latitude, longitude)

                elif geom.geom_type == "LineString" or geom.geom_type == "MultiLineString":
                    # Fix: Access the first point correctly for LineString
                    # LineString coordinates are accessed differently than polygon coordinates
                    if geom.geom_type == "LineString":
                        # For LineString, get the first coordinate
                        first_point = geom.coords[0]
                    else:
                        # For MultiLineString, get the first coordinate of the first line
                        first_point = geom[0].coords[0]
                    
                    # Extract coordinates from the point tuple (x, y)
                    longitude, latitude = first_point[0], first_point[1]
                    
                    # For lines, we can use the first point as the marker
                    marker_point = Point(longitude, latitude, srid=4326)
                    
                    # Get location name for the first point of the line
                    location_name = self.get_location_name(latitude, longitude)

                else:
                    return Response({"error": "Invalid geometry type"}, status=status.HTTP_400_BAD_REQUEST)
                
                # Required fields for non-marker geometries
                barangay = request.data.get("barangay", "Unknown Barangay")
                municipal = request.data.get("municipal", "Unknown Municipality")
                province = request.data.get("province", "Unknown Province")
                sitio = request.data.get("sitio", "")
                proponent = request.data.get("proponent", "")
                shape_area = request.data.get("shape_area", 0)
                shape_length = request.data.get("shape_length", 0)
                index_code = request.data.get("index_code")
                if index_code == "" or index_code is None:
                    index_code = 'DEFAULT_CODE'

            # Common fields for all geometry types
            polygon_type = request.data.get("type", "User Submitted")
            
            # Default values for month and year
            month = request.data.get("month", datetime.datetime.now().month)
            year = request.data.get("year", datetime.datetime.now().year)
            
            # For assessed_by, use empty string if not provided
            assessed_by = request.data.get("assessed_by", "")

            # Print the geometry_type before saving
            print(f"Saving with geometry_type: {geometry_type}")
            print(f"Request data type: {type(request.data)}")
            print(f"All request.data keys: {request.data.keys()}")
            
            # Create the polygon object but don't save it yet
            polygon = Polygons(
                session_id=session_id,
                geometry=geom,
                marker=marker_point,  # Save the marker point
                barangay=barangay,
                municipal=municipal,
                province=province,
                sitio=sitio,
                proponent=proponent,
                shape_area=float(shape_area),
                shape_length=float(shape_length),
                month=month,
                year=year,
                type=polygon_type,
                index_code=index_code,
                assessed_by=assessed_by,
                geometry_type=geometry_type,  # This is the key field we need to ensure is set correctly
                latitude=latitude,
                longitude=longitude,
                name=name,  # Save the name
                location_name=location_name  # Save the location name
            )
            
            # Print the object's geometry_type before saving
            print(f"Polygon object geometry_type before save: {polygon.geometry_type}")
            
            # Save the object
            polygon.save()
            
            # Print the object's geometry_type after saving
            print(f"Polygon object geometry_type after save: {polygon.geometry_type}")
            print(f"Polygon object ID: {polygon.fid}")
            
            # Verify the saved object by retrieving it from the database
            saved_polygon = Polygons.objects.get(fid=polygon.fid)
            print(f"Retrieved polygon geometry_type: {saved_polygon.geometry_type}")

            return Response({
                "message": f"{geometry_type} saved", 
                "id": polygon.fid, 
                "session_id": session_id,
                "location_name": location_name
            })

        except Exception as e:
            print(f"Error in SavePolygonView: {str(e)}")
            return Response({"error": str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


# kani na code ang mag export sa polygon as shp, kml, gpx, and geojson data!!!
class ExportPolygonView(APIView):
    permission_classes = [AllowAny]
    def get(self, request, *args, **kwargs):
        # Get the format from query parameters
        export_format = request.query_params.get("format", "").lower()

        # Supported formats
        export_formats = ["shp", "kml", "gpx", "geojson"]
        if export_format not in export_formats:
            return Response({"error": "Invalid format"}, status=400)

        # Define the output file path
        output_filename = f"polygons.{export_format}"
        output_path = os.path.join(settings.MEDIA_ROOT, output_filename)

        try:
            # Fetch polygon data - filter by session_id if provided
            session_id = kwargs.get('session_id')
            if session_id:
                polygons = Polygons.objects.filter(session_id=session_id)
            else:
                polygons = Polygons.objects.all()
                
            if not polygons.exists():
                return Response({"error": "No polygons found"}, status=404)

            # Create a new GDAL DataSource for writing
            if export_format == "shp":
                driver_name = "ESRI Shapefile"
            elif export_format == "kml":
                driver_name = "KML"
            elif export_format == "gpx":
                driver_name = "GPX"
            elif export_format == "geojson":
                driver_name = "GeoJSON"
            else:
                return Response({"error": "Unsupported format"}, status=400)
                
            # Import ogr here to avoid potential import issues
            from osgeo import ogr

            driver = ogr.GetDriverByName(driver_name)
            if driver is None:
                return Response({"error": f"Failed to get driver for {driver_name}"}, status=500)

            # Delete file if it exists
            if os.path.exists(output_path):
                os.remove(output_path)

            # Create the file and layer
            ds = driver.CreateDataSource(output_path)
            if ds is None:
                return Response({"error": "Failed to create export file"}, status=500)

            layer = ds.CreateLayer("polygons", None, ogr.wkbPolygon)

            # Add fields to layer
            layer.CreateField(ogr.FieldDefn("name", ogr.OFTString))
            layer.CreateField(ogr.FieldDefn("area", ogr.OFTReal))

            # Write features
            for poly in polygons:
                feature = ogr.Feature(layer.GetLayerDefn())
                feature.SetField("name", poly.index_code)
                feature.SetField("area", poly.shape_area)
                
                # Convert Django geometry to OGR geometry
                geom = ogr.CreateGeometryFromWkt(poly.geometry.wkt)
                feature.SetGeometry(geom)
                
                layer.CreateFeature(feature)
                feature = None  # Clear memory

            ds = None  # Close dataset

            return FileResponse(open(output_path, "rb"), as_attachment=True, filename=output_filename)

        except Exception as e:
            return Response({"error": str(e)}, status=500)






class PolygonSubmissionsView(APIView):
    permission_classes = [AllowAny]
    
    def get(self, request):
        try:
            # Import inside the method to avoid circular imports
            from gis.models import Polygons
            User = get_user_model()
            
            print("Fetching polygon submissions...")
            
            # Get all unique session_ids
            session_ids = Polygons.objects.values_list('session_id', flat=True).distinct()
            print(f"Found {len(session_ids)} unique session IDs")
            
            submissions_data = []
            for session_id in session_ids:
                try:
                    # Get the first polygon for this session
                    polygon = Polygons.objects.filter(session_id=session_id).first()
                    
                    if polygon:
                        # Get user details
                        user = None
                        if hasattr(polygon, 'user_id') and polygon.user_id:
                            user = User.objects.filter(id=polygon.user_id).first()
                        
                        # Create submission data with safe fallbacks
                        submission = {
                            'session_id': session_id,
                            'user': {
                                'first_name': user.first_name if user else 'Unknown',
                                'last_name': user.last_name if user else 'User',
                            },
                            'proponent': getattr(polygon, 'proponent', 'Not specified'),
                            'created_at': polygon.created_at.strftime('%Y-%m-%d') if hasattr(polygon, 'created_at') else 'Unknown date',
                            'file_path': f"/media/uploads/{session_id}"
                        }
                        
                        submissions_data.append(submission)
                except Exception as inner_e:
                    print(f"Error processing session {session_id}: {str(inner_e)}")
                    # Continue with next session instead of failing completely
            
            return Response(submissions_data)
            
        except Exception as e:
            import traceback
            print(f"Error in PolygonSubmissionsView: {str(e)}")
            print(traceback.format_exc())  # Print full traceback for debugging
            return Response(
                {"error": f"Failed to retrieve polygon submissions: {str(e)}"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
