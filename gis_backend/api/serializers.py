from rest_framework_gis.serializers import GeoFeatureModelSerializer
from rest_framework import serializers
from gis.models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from djoser.serializers import UserCreateSerializer
from djoser.serializers import UserCreateSerializer as BaseUserCreateSerializer, UserSerializer as BaseUserSerializer
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
import logging

from gis.models import Polygons

logger = logging.getLogger(__name__)

User = get_user_model()

class CustomUserCreateSerializer(UserCreateSerializer):
    class Meta(UserCreateSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'middle_name', 'last_name', 
                  'username', 'email', 'password', 'is_active', 'is_deactivated')
        extra_kwargs = {
            'password': {'write_only': True},
            'email': {'required': True},
            'first_name': {'required': True},
            'middle_name': {'required': False},
            'last_name': {'required': True},
            'is_active': {'read_only': True},
            'is_deactivated': {'read_only': True}
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)
        logger.info(f"Validating data: {attrs}")
        
        # Ensure first_name and last_name are not empty
        if not attrs.get('first_name', '').strip():
            raise serializers.ValidationError({'first_name': 'First name is required'})
        if not attrs.get('last_name', '').strip():
            raise serializers.ValidationError({'last_name': 'Last name is required'})
            
        return attrs

    def perform_create(self, validated_data):
        logger.info(f"Creating user with data: {validated_data}")
        
        try:
            # Extract and clean all fields
            username = validated_data['username'].strip()
            email = validated_data['email'].strip()
            password = validated_data['password']
            first_name = validated_data['first_name'].strip()
            middle_name = validated_data.get('middle_name', '').strip()
            last_name = validated_data['last_name'].strip()
            
            logger.info(f"Cleaned fields:")
            logger.info(f"username: '{username}'")
            logger.info(f"email: '{email}'")
            logger.info(f"first_name: '{first_name}'")
            logger.info(f"middle_name: '{middle_name}'")
            logger.info(f"last_name: '{last_name}'")
            
            # Create the user using create_user
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password
            )
            
            # Set additional fields
            user.first_name = first_name
            user.middle_name = middle_name
            user.last_name = last_name
            user.is_active = False
            
            # Save the changes
            user.save(update_fields=['first_name', 'middle_name', 'last_name', 'is_active'])
            
            # Verify the data was saved
            user.refresh_from_db()
            logger.info(f"User created and verified - username: {user.username}")
            logger.info(f"Saved fields - first_name: '{user.first_name}', middle_name: '{user.middle_name}', last_name: '{user.last_name}'")
            
            return user
            
        except Exception as e:
            logger.error(f"Error creating user: {str(e)}")
            raise

    def create(self, validated_data):
        try:
            user = self.perform_create(validated_data)
            logger.info(f"User created successfully: {user.username}")
            return user
        except Exception as e:
            logger.error(f"Error in create method: {str(e)}")
            raise serializers.ValidationError(str(e))

    def to_representation(self, instance):
        data = {
            'id': instance.id,
            'username': instance.username,
            'email': instance.email,
            'first_name': instance.first_name,
            'middle_name': instance.middle_name,
            'last_name': instance.last_name,
            'is_active': instance.is_active,
            'is_deactivated': instance.is_deactivated
        }
        logger.info(f"Returning user data: {data}")
        return data

class UserSerializer(BaseUserSerializer):
    class Meta(BaseUserSerializer.Meta):
        model = User  
        fields = ('id', 'username', 'email', 'first_name', 'middle_name', 'last_name', 'is_active', 'is_deactivated', 'is_superuser')
        read_only_fields = ('id', 'is_active', 'is_deactivated', 'is_superuser')

    def validate(self, attrs):
        validated_attr = super().validate(attrs)
        username = validated_attr.get('username', None)  

        user = self.context["request"].user if "request" in self.context else None

        if not user:
            try:
                user = User.objects.get(username=username)
            except User.DoesNotExist:
                raise serializers.ValidationError({"detail": "User not found"})

        if user.is_deactivated:
            raise serializers.ValidationError({"detail": "Account deactivated"})

        if not user.is_active:
            raise serializers.ValidationError({"detail": "Account not activated"})

        logger.info(f"Validated user data: {validated_attr}")
        return validated_attr

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        # Add custom claims
        token['is_superuser'] = user.is_superuser
        token['username'] = user.username
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        user = self.user  

        if not user.is_active:
            raise AuthenticationFailed("Account Not Activated", code="account_not_activated")  

        if user.is_deactivated:
            raise AuthenticationFailed("Account Deactivated", code="account_deactivated")
        
        # Check if this is an admin login attempt
        is_admin_login = self.context['request'].data.get('is_admin_login', False)
        if is_admin_login and not user.is_superuser:
            raise AuthenticationFailed("Access Denied: Admin Only", code="admin_only")
        elif not is_admin_login and user.is_superuser:
            raise AuthenticationFailed("Please use the admin login page", code="use_admin_login")

        # Add additional user data to response
        data.update({
            "id": user.id,
            "first_name": user.first_name,
            "middle_name": user.middle_name,
            "last_name": user.last_name,
            "email": user.email,
            "username": user.username,
            "is_active": user.is_active,
            "is_deactivated": user.is_deactivated,
            "is_superuser": user.is_superuser
        })

        logger.info(f"Token obtained for user: {user.username}")
        return data


class PolygonsSerializer(serializers.ModelSerializer):
    class Meta:
        model = Polygons
        fields = ("id", "polygon_id", "barangay", "location", "shape_area", "geometry")

    def to_representation(self, instance):
        """Convert model instance to GeoJSON feature format"""
        data = super().to_representation(instance)
        return {
            'type': 'Feature',
            'geometry': data.pop('geometry'),
            'properties': data
        }