from rest_framework_gis.serializers import GeoFeatureModelSerializer
from rest_framework import serializers
from gis.models import User, Polygons, Staff, RequestForm
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from djoser.serializers import UserCreateSerializer as BaseUserCreateSerializer, UserSerializer as BaseUserSerializer
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
import logging
from django.contrib.auth.hashers import make_password

logger = logging.getLogger(__name__)

User = get_user_model()

class CustomUserCreateSerializer(BaseUserCreateSerializer):
    class Meta(BaseUserCreateSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'middle_name', 'last_name', 
                  'username', 'email', 'password', 'phone_number', 'is_active', 'is_deactivated')
        extra_kwargs = {
            'password': {'write_only': True},
            'email': {'required': True},
            'first_name': {'required': True},
            'middle_name': {'required': False},
            'last_name': {'required': True},
            'phone_number': {'required': True},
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
            phone_number = validated_data.get('phone_number', '').strip()
            
            logger.info(f"Cleaned fields:")
            logger.info(f"username: '{username}'")
            logger.info(f"email: '{email}'")
            logger.info(f"first_name: '{first_name}'")
            logger.info(f"middle_name: '{middle_name}'")
            logger.info(f"last_name: '{last_name}'")
            logger.info(f"phone_number: '{phone_number}'")
            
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
            user.phone_number = phone_number
            user.is_active = False
            
            # Save the changes
            user.save(update_fields=['first_name', 'middle_name', 'last_name', 'phone_number', 'is_active'])
            
            # Verify the data was saved
            user.refresh_from_db()
            logger.info(f"User created and verified - username: {user.username}")
            logger.info(f"Saved fields - first_name: '{user.first_name}', middle_name: '{user.middle_name}', last_name: '{user.last_name}', phone_number: '{user.phone_number}'")
            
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
            'phone_number': instance.phone_number,
            'is_active': instance.is_active,
            'is_deactivated': instance.is_deactivated
        }
        logger.info(f"Returning user data: {data}")
        return data

class UserSerializer(BaseUserSerializer):
    class Meta(BaseUserSerializer.Meta):
        model = User  
        fields = ('id', 'username', 'email', 'first_name', 'middle_name', 'last_name', 'phone_number', 'is_active', 'is_deactivated', 'is_staff')
        read_only_fields = ('id', 'is_active', 'is_deactivated', 'is_staff')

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

    def to_representation(self, instance):
        data = {
            'id': instance.id,
            'username': instance.username,
            'email': instance.email,
            'first_name': instance.first_name,
            'middle_name': instance.middle_name,
            'last_name': instance.last_name,
            'phone_number': instance.phone_number,
            'is_active': instance.is_active,
            'is_deactivated': instance.is_deactivated,
            'is_staff': instance.is_staff
        }
        logger.info(f"Returning user data: {data}")
        return data

class StaffSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    class Meta:
        model = Staff
        fields = ('id', 'username', 'email', 'password', 'confirm_password', 
                 'first_name', 'middle_name', 'last_name', 'is_active')
        read_only_fields = ('id', 'is_active')

    def validate(self, attrs):
        if attrs.get('password') != attrs.get('confirm_password'):
            raise serializers.ValidationError("Passwords do not match")
        return attrs

    def create(self, validated_data):
        validated_data.pop('confirm_password')
        validated_data['password'] = make_password(validated_data['password'])
        return super().create(validated_data)

class StaffLoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        try:
            # Get the staff user
            try:
                staff = Staff.objects.get(username=attrs['username'])
            except Staff.DoesNotExist:
                raise AuthenticationFailed("Invalid username or password")

            if not staff.is_active:
                raise AuthenticationFailed("Account is inactive")

            # Verify password
            from django.contrib.auth.hashers import check_password
            if not check_password(attrs['password'], staff.password):
                raise AuthenticationFailed("Invalid username or password")

            # Generate token
            from rest_framework_simplejwt.tokens import RefreshToken
            refresh = RefreshToken()
            
            # Add custom claims
            refresh['staff_id'] = str(staff.id)
            refresh['username'] = staff.username
            refresh['is_staff'] = True

            data = {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'id': str(staff.id),
                'username': staff.username,
                'email': staff.email,
                'first_name': staff.first_name,
                'middle_name': staff.middle_name,
                'last_name': staff.last_name,
                'is_active': staff.is_active
            }

            logger.info(f"Staff login successful: {staff.username}")
            return data
        except Exception as e:
            logger.error(f"Staff login error: {str(e)}")
            raise

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def get_token(self, user):
        token = super().get_token(user)
        # Add custom claims
        token['is_staff'] = user.is_staff
        token['username'] = user.username
        token['user_id'] = user.id
        return token

    def validate(self, attrs):
        try:
            data = super().validate(attrs)
            user = self.user

            if not user.is_active:
                raise AuthenticationFailed("Account Not Activated", code="account_not_activated")

            if user.is_deactivated:
                raise AuthenticationFailed("Account Deactivated", code="account_deactivated")

            # Check if this is an admin login attempt
            is_admin_login = self.context['request'].data.get('is_admin_login', False)
            if is_admin_login and not user.is_staff:
                raise AuthenticationFailed("Access Denied: Staff Only", code="staff_only")
            elif not is_admin_login and user.is_staff:
                raise AuthenticationFailed("Please use the admin login page", code="use_admin_login")

            # Add custom claims to access token
            token = self.get_token(user)
            
            # Get the access token and add is_staff claim directly to it
            from rest_framework_simplejwt.tokens import AccessToken
            access_token = AccessToken().for_user(user)
            access_token['is_staff'] = user.is_staff
            access_token['username'] = user.username
            access_token['user_id'] = user.id
            
            # Replace the access token with our modified one
            data['access'] = str(access_token)
            data['refresh'] = str(token)

            # Add user data to response
            data.update({
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "middle_name": user.middle_name,
                "last_name": user.last_name,
                "phone_number": user.phone_number,
                "is_active": user.is_active,
                "is_deactivated": user.is_deactivated,
                "is_staff": user.is_staff
            })

            logger.info(f"Login successful for user {user.username} (staff: {user.is_staff})")
            return data

        except Exception as e:
            logger.error(f"Error in token validation: {str(e)}")
            raise

class PolygonsSerializer(serializers.ModelSerializer):
    class Meta:
        model = Polygons
        fields = '__all__'

    def to_representation(self, instance):
        """Convert model instance to GeoJSON feature format"""
        data = super().to_representation(instance)
        return {
            'type': 'Feature',
            'geometry': data.pop('geometry'),
            'properties': data
        }

    def create(self, validated_data):
        """Create a new polygon"""
        # Get request form ID from the URL or request data
        request = self.context.get('request')
        if request:
            # First try to get request_form from validated_data
            request_form = validated_data.get('request_form')
            
            # If not in validated_data, check request data
            if not request_form and 'request_form_id' in request.data:
                try:
                    request_form_id = request.data.get('request_form_id')
                    request_form = RequestForm.objects.get(id=request_form_id)
                    validated_data['request_form'] = request_form
                except RequestForm.DoesNotExist:
                    pass
        
        # Create the polygon with or without request_form
        polygon = super().create(validated_data)
        print(f"Created polygon with request_form: {getattr(polygon, 'request_form', None)}")
        return polygon
