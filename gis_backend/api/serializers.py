import pytz
from rest_framework_gis.serializers import GeoFeatureModelSerializer
from rest_framework import serializers, generics
from gis.models import User, Polygons, Staff, RequestForm, Role, ActivityLog, GeoHazardCertificates, RequestFile, MapTemplate, TemplateReceipt, GuestOrder
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from djoser.serializers import UserCreateSerializer as BaseUserCreateSerializer, UserSerializer as BaseUserSerializer
from rest_framework.serializers import ModelSerializer, SerializerMethodField
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model
import logging
from django.contrib.auth.hashers import make_password
import pytz

logger = logging.getLogger(__name__)

User = get_user_model()

class SimpleUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'role_id']

class CustomUserCreateSerializer(BaseUserCreateSerializer):
    class Meta(BaseUserCreateSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'middle_name', 'last_name', 
                  'username', 'email', 'password', 'phone_number', 'is_active', 'is_deactivated', 'role_id')
        extra_kwargs = {
            'password': {'write_only': True},
            'email': {'required': True},
            'first_name': {'required': True},
            'middle_name': {'required': False},
            'last_name': {'required': True},
            'phone_number': {'required': True},
            'is_active': {'read_only': True},
            'is_deactivated': {'read_only': True},
            'role_id': {'required': False}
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
            phone_number = validated_data['phone_number'].strip()
            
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
            
            # Set role based on role_id
            role_id = validated_data.get('role_id')
            logger.info(f"Setting role_id: {role_id}")
            
            try:
                # Convert role_id to int if it's a string
                role_id = int(role_id) if role_id else 3
                role = Role.objects.get(id=role_id)
                user.role = role
                logger.info(f"Role set to: {role.name} (id: {role.id})")
            except (Role.DoesNotExist, ValueError) as e:
                logger.error(f"Error setting role: {str(e)}")
                # Default to user role (id=3) only if role_id was not specified
                if not role_id:
                    user.role = Role.objects.get(id=3)
                    logger.info("Defaulted to user role (id: 3)")
                else:
                    # If role_id was specified but invalid, raise the error
                    raise serializers.ValidationError(f"Invalid role_id: {role_id}")
            
            # Save the changes
            user.save()
            
            # Verify the data was saved
            user.refresh_from_db()
            logger.info(f"User created and verified - username: {user.username}")
            logger.info(f"Saved fields - first_name: '{user.first_name}', middle_name: '{user.middle_name}', last_name: '{user.last_name}', phone_number: '{user.phone_number}', role: {user.role}")
            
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
            'is_deactivated': instance.is_deactivated,
            'role_id': instance.role_id
        }
        logger.info(f"Returning user data: {data}")
        return data

class StaffUserCreateSerializer(CustomUserCreateSerializer):
    class Meta(CustomUserCreateSerializer.Meta):
        model = User
        fields = tuple(User.REQUIRED_FIELDS) + (
            User.USERNAME_FIELD,
            "password",
            "first_name",
            "last_name",
            "email",
            "phone_number",
            "role_id",
        )

    def perform_create(self, validated_data):
        # Always set role_id to 2 (staff) for staff registration
        validated_data['role_id'] = 2
        return super().perform_create(validated_data)

class UserSerializer(BaseUserSerializer):
    class Meta(BaseUserSerializer.Meta):
        model = User  
        fields = ('id', 'username', 'email', 'first_name', 'middle_name', 'last_name', 'phone_number', 'is_active', 'is_deactivated', 'is_staff', 'role_id')
        read_only_fields = ('id', 'is_active', 'is_deactivated', 'is_staff', 'role_id')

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
            'is_staff': instance.is_staff,
            'role_id': instance.role_id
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
    def validate(self, attrs):
        data = super().validate(attrs)
        user = self.user
        is_admin_login = self.context['request'].data.get('is_admin_login', False)

        if not user.is_active:
            raise AuthenticationFailed("Account Not Activated", code="account_not_activated")

        if user.is_deactivated:
            raise AuthenticationFailed("Account Deactivated", code="account_deactivated")

        # For admin login, verify staff status
        if is_admin_login:
            if not user.is_staff:
                raise AuthenticationFailed("Access denied: Staff privileges required", code="not_staff")
            data['is_admin'] = True
        else:
            # For regular user login, verify they're not trying to access admin resources
            if user.is_staff:
                raise AuthenticationFailed("Please use admin login for staff accounts", code="use_admin_login")
            data['is_admin'] = False

        # Add user info to response data
        data['is_staff'] = user.is_staff
        data['username'] = user.username
        data['user_id'] = user.id
        return data

    def get_token(self, user):
        token = super().get_token(user)
        is_admin_login = self.context['request'].data.get('is_admin_login', False)
        
        # Add custom claims
        token['is_staff'] = user.is_staff
        token['is_admin_session'] = is_admin_login  # Add this to distinguish admin sessions
        token['username'] = user.username
        token['user_id'] = user.id
        return token

class PolygonsSerializer(serializers.ModelSerializer):
    class Meta:
        model = Polygons
        fields = '__all__'

class GuestOrderSerializer(serializers.ModelSerializer):
    templates = serializers.SerializerMethodField()

    class Meta:
        model = GuestOrder
        fields = ['id', 'first_name', 'last_name', 'email', 'order_total', 'payment_method', 'payment_reference', 'created_at', 'templates']

    def get_templates(self, obj):
        return [template.name for template in obj.templates.all()]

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

class GeoHazardDocumentSerializer(serializers.ModelSerializer):
    is_enabled = serializers.BooleanField()
    
    class Meta:
        model = GeoHazardCertificates
        fields = ['id', 'file', 'document_type', 'uploaded_at', 'uploaded_by', 'opened_at', 
                 'is_enabled', 'enabled_at', 'enabled_by']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get('request')
        if instance.file and request:
            data['file'] = request.build_absolute_uri(instance.file.url)
        if instance.enabled_by:
            data['enabled_by_name'] = instance.enabled_by.get_full_name()
        if instance.opened_at:
            ph_tz = pytz.timezone('Asia/Manila')
            data['opened_at'] = instance.opened_at.astimezone(ph_tz).strftime("%Y-%m-%d %I:%M %p")
        if instance.uploaded_by:
            data['uploaded_by'] = instance.uploaded_by.username
        # Explicitly include is_enabled
        data['is_enabled'] = instance.is_enabled
        return data

class RequestFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = RequestFile
        fields = ['id', 'file', 'uploaded_at']

class RequestFormSerializer(serializers.ModelSerializer):
    files = RequestFileSerializer(many=True, read_only=True)
    polygons = PolygonsSerializer(many=True, read_only=True)
    geo_hazard_certificates = GeoHazardDocumentSerializer(many=True, read_only=True)
    approved_by_name = serializers.SerializerMethodField()
    user_name = serializers.SerializerMethodField()
    user_email = serializers.SerializerMethodField()
    user_phone_number = serializers.SerializerMethodField()
    date_submitted = serializers.SerializerMethodField()
    reviewing_staff_name = serializers.SerializerMethodField()
    reviewing_staff_username = serializers.SerializerMethodField()
    reviewing_staff_id = serializers.SerializerMethodField()
    read_by = serializers.SerializerMethodField()
    rejected_by_name = serializers.SerializerMethodField()
    rejected_by_username = serializers.SerializerMethodField()
    rejected_by_id = serializers.SerializerMethodField()

    class Meta:
        model = RequestForm
        fields = ['id', 'transaction_id', 'user', 'transaction_type', 'index_code', 'barangay', 'municipal', 
                  'province', 'sitio', 'proponent', 'status', 'created_at', 'opened_at', 'approved_at', 
                  'review_date', 'rejected_date',  # Added new date fields
                  'approved_by', 'reviewed_by', 'reviewing_staff', 'rejected_by', 'rejection_message', 'files', 
                  'polygons', 'geo_hazard_certificates', 'approved_by_name', 'user_name', 'user_email', 
                  'user_phone_number', 'date_submitted', 'reviewing_staff_name', 'reviewing_staff_username', 
                  'reviewing_staff_id', 'rejected_by_name', 'rejected_by_username', 'rejected_by_id',
                  'other_remarks', 'last_status', 'read_by', 'is_read']
        
    def get_approved_by_name(self, obj):
        if obj.approved_by:
            if obj.approved_by.first_name and obj.approved_by.last_name:
                return f"{obj.approved_by.first_name} {obj.approved_by.last_name}"
            return obj.approved_by.username
        return None
        
    def get_user_name(self, obj):
        if obj.user:
            return f"{obj.user.first_name} {obj.user.last_name}"
        return "Unknown User"
        
    def get_user_email(self, obj):
        return obj.user.email if obj.user else ""
        
    def get_user_phone_number(self, obj):
        return obj.user.phone_number if hasattr(obj.user, 'phone_number') else ""
        
    def get_date_submitted(self, obj):
        if obj.created_at:
            ph_tz = pytz.timezone('Asia/Manila')
            return obj.created_at.astimezone(ph_tz).strftime("%Y-%m-%d %I:%M %p")
        return None
        
    def get_reviewing_staff_name(self, obj):
        if obj.reviewed_by:
            if obj.reviewed_by.first_name and obj.reviewed_by.last_name:
                return f"{obj.reviewed_by.first_name} {obj.reviewed_by.last_name}"
            return obj.reviewed_by.username
        return None
        
    def get_reviewing_staff_username(self, obj):
        return obj.reviewed_by.username if obj.reviewed_by else None
        
    def get_reviewing_staff_id(self, obj):
        return obj.reviewed_by.id if obj.reviewed_by else None

    def get_rejected_by_name(self, obj):
        if obj.rejected_by:
            if obj.rejected_by.first_name and obj.rejected_by.last_name:
                return f"{obj.rejected_by.first_name} {obj.rejected_by.last_name}"
            return obj.rejected_by.username
        return None

    def get_rejected_by_username(self, obj):
        return obj.rejected_by.username if obj.rejected_by else None

    def get_rejected_by_id(self, obj):
        return obj.rejected_by.id if obj.rejected_by else None

    def get_read_by(self, obj):
        # Return list of user IDs who have read this form
        return [user.id for user in obj.read_by.all()]



class PolygonsGeoJSONSerializer(GeoFeatureModelSerializer):
    request_form_user_first_name = serializers.SerializerMethodField()
    request_form_user_last_name = serializers.SerializerMethodField()

    def get_request_form_user_first_name(self, obj):
        if obj.request_form and obj.request_form.user:
            return obj.request_form.user.first_name
        return ''

    def get_request_form_user_last_name(self, obj):
        if obj.request_form and obj.request_form.user:
            return obj.request_form.user.last_name
        return ''

    class Meta:
        model = Polygons
        geo_field = "geometry"
        id_field = "id"
        fields = ("id", "transaction_id", "request_form", "geometry_type", "shape_length", 
                 "shape_area", "latitude", "longitude", "request_form_user_first_name", 
                 "request_form_user_last_name")

    def to_representation(self, instance):
        feature = super().to_representation(instance)
        feature["id"] = str(getattr(instance, "id", None))
        return feature

class ActivityLogSerializer(ModelSerializer):
    staff_first_name = SerializerMethodField()
    staff_last_name = SerializerMethodField()
    details = SerializerMethodField()

    class Meta:
        model = ActivityLog
        fields = ['id', 'staff_first_name', 'staff_last_name', 'action', 'request_form', 'timestamp', 'details']

    def get_staff_first_name(self, obj):
        return obj.staff.first_name if obj.staff else ""

    def get_staff_last_name(self, obj):
        return obj.staff.last_name if obj.staff else ""

    def get_details(self, obj):
        try:
            # Get staff name
            staff_name = f"{obj.staff.first_name} {obj.staff.last_name}" if obj.staff else "Unknown Staff"
            
            # Get request form details
            if obj.request_form:
                index_code = obj.request_form.index_code
                requester = obj.request_form.user
                if requester:
                    requester_name = f"{requester.first_name} {requester.last_name}"
                else:
                    requester_name = "Unknown User"
            else:
                index_code = "Unknown"
                requester_name = "Unknown User"
            
            # Map action to past tense
            action_map = {
                'REVIEW': 'reviewed',
                'APPROVE': 'approved',
                'REJECT': 'rejected'
            }
            action = action_map.get(obj.action, obj.action.lower())
            
            # Format the details string
            return f"{staff_name} {action} {index_code} for {requester_name}"
        except Exception as e:
            logger.warning(f"Error formatting details for ActivityLog {obj.id}: {str(e)}")
            return obj.details or "Action details not available"

class ActivityLogListView(generics.ListAPIView):
    queryset = ActivityLog.objects.all().order_by('-timestamp')
    serializer_class = ActivityLogSerializer

class MapTemplateSerializer(serializers.ModelSerializer):
    is_purchased = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    created_by = SimpleUserSerializer(read_only=True)  # Use nested serializer
    guest_orders_count = serializers.SerializerMethodField()

    class Meta:
        model = MapTemplate
        fields = [
            'id', 'title', 'description', 'price', 'map_file',
            'preview_image', 'created_by', 'created_by_name', 
            'created_at', 'is_purchased', 'guest_orders_count'
        ]
        read_only_fields = ['created_by', 'created_at', 'is_purchased', 'guest_orders_count']

    def get_is_purchased(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return TemplateReceipt.objects.filter(
                template=obj,
                user=request.user,
                status=TemplateReceipt.APPROVED
            ).exists()
        return False

    def get_created_by_name(self, obj):
        return f"{obj.created_by.first_name} {obj.created_by.last_name}"

    def get_guest_orders_count(self, obj):
        return obj.guest_orders.count()

    def to_representation(self, instance):
        representation = super().to_representation(instance)
        request = self.context.get('request')
        if instance.preview_image and request:
            # Get the base URL without /api
            base_url = request.build_absolute_uri('/').rstrip('/')
            representation['preview_image'] = f'{base_url}/media/{instance.preview_image}'
        if instance.map_file and request:
            base_url = request.build_absolute_uri('/').rstrip('/')
            representation['map_file'] = f'{base_url}/media/{instance.map_file}'
        return representation

class TemplateReceiptSerializer(serializers.ModelSerializer):
    template_title = serializers.CharField(source='template.title', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)

    class Meta:
        model = TemplateReceipt
        fields = [
            'id', 'template', 'template_title', 'user', 'user_name',
            'receipt_image', 'status', 'created_at', 'approved_by', 
            'approved_at'
        ]
        read_only_fields = ['user', 'status', 'approved_by', 'approved_at']

    def create(self, validated_data):
        validated_data['user'] = self.context['request'].user
        return super().create(validated_data)
    
   
# Guest Order Serializer 
class GuestOrderSerializer(serializers.ModelSerializer):
    templates = serializers.PrimaryKeyRelatedField(
        queryset=MapTemplate.objects.all(),
        many=True
    )

    class Meta:
        model = GuestOrder
        fields = [
            'id', 'first_name', 'last_name', 'email', 'phone', 'company',
            'address', 'notes', 'payment_method', 'payment_reference',
            'payment_proof', 'order_total', 'is_done', 'templates', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
