# from django.shortcuts import render
# from gis.models import User
# from rest_framework import generics
# from .serializers import UserSerializer, CustomTokenObtainPairSerializer
# from rest_framework.permissions import AllowAny
# from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


# # Create your views here.
# class CreateUserView(generics.CreateAPIView):
#   queryset = User.objects.all()
#   serializer_class = UserSerializer
#   permission_classes = [AllowAny]

# class CustomTokenObtainPairView(TokenObtainPairView):
#     serializer_class = CustomTokenObtainPairSerializer

from django.shortcuts import render
from django.contrib.auth import get_user_model
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status
from decouple import config
import requests
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework import generics
from djoser.serializers import UserCreateSerializer
from .serializers import CustomTokenObtainPairSerializer
from decouple import config
from djoser.views import UserViewSet

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAdminUser

from django.contrib.gis.geos import GEOSGeometry
from gis.models import PolygonModel
from .serializers import PolygonSerializer

from rest_framework import viewsets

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

            # For admin login, check superuser status
            if is_admin_login and not user.is_superuser:
                return Response({'detail': 'Access denied. Superuser privileges required.'}, 
                              status=status.HTTP_403_FORBIDDEN)

            # For regular user login, ensure it's not a superuser trying to use regular login
            if not is_admin_login and user.is_superuser:
                return Response({'detail': 'Please use the admin login page'}, 
                              status=status.HTTP_403_FORBIDDEN)

            # Proceed with token creation
            response = super().post(request, *args, **kwargs)
            
            # Add user role information to the response
            response.data['is_superuser'] = user.is_superuser
            response.data['is_staff'] = user.is_staff
            
            return response

        except Exception as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)


# CreateUserView using Djoser's UserCreateSerializer
class CreateUserView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserCreateSerializer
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



class AdminHomePageView(APIView):
    permission_classes = [IsAdminUser]  # Only allow admin users

    def get(self, request):
        if not request.user.is_superuser:
            return Response({'detail': 'Access denied. Superuser privileges required.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        return Response({'detail': 'Welcome to Admin Dashboard'}, status=status.HTTP_200_OK)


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
    queryset = PolygonModel.objects.all()
    serializer_class = PolygonSerializer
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
        geom = GEOSGeometry(str(request.data["geom"]))
        barangay = request.data["barangay"]
        location = request.data["location"]
        shape_area = request.data["shape_area"]

        polygon = PolygonModel.objects.create(
            geometry=geom,  
            barangay=barangay,
            location=location,
            shape_area=shape_area,
            polygon_id=f"{barangay}-{location}"  
        )
        return Response({"message": "Polygon saved", "id": polygon.id})

class GeoServerWFSView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        try:
            # GeoServer WFS parameters
            wfs_params = {
                'service': 'WFS',
                'version': '2.0.0',
                'request': 'GetFeature',
                'typeName': request.GET.get('layer', ''),  # Layer name from query parameter
                'outputFormat': 'application/json',
                'srsName': 'EPSG:4326'  # Coordinate system
            }

            # Get GeoServer URL from query parameter or use default
            geoserver_url = request.GET.get('url', 'http://localhost:8080/geoserver/wfs')
            
            # Make request to GeoServer
            response = requests.get(geoserver_url, params=wfs_params)
            
            if response.status_code == 200:
                return Response(response.json())
            else:
                return Response({
                    'error': 'Failed to fetch data from GeoServer',
                    'status': response.status_code,
                    'detail': response.text
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        except Exception as e:
            return Response({
                'error': 'Failed to process WFS request',
                'detail': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
