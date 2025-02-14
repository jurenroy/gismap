from rest_framework import serializers
from gis.models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from djoser.serializers import UserCreateSerializer
from djoser.serializers import UserCreateSerializer as BaseUserCreateSerializer, UserSerializer as BaseUserSerializer


class CustomUserCreateSerializer(UserCreateSerializer):
    class Meta(UserCreateSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'middle_name', 'last_name', 'username', 'email', 'password', 'is_active','is_deactivated',)	
        extra_kwargs = {'password': {'write_only': True}}

    def create(self, validated_data):
        user = User(**validated_data)
        user.set_password(validated_data['password'])
        user.save()
        return user
    
class UserSerializer(BaseUserSerializer):
    class Meta(BaseUserSerializer.Meta):  # Fix: Use BaseUserSerializer.Meta
        fields = [
            'id', 'first_name', 'last_name', 'email', 
            'username', 'is_active', 'is_deactivated'
        ]

    def validate(self, attrs):
        validated_attr = super().validate(attrs)
        username = validated_attr.get('username')

        try:
            user = User.objects.get(username=username)  # Fix: Capitalize "User"
        except User.DoesNotExist:
            raise serializers.ValidationError("User not found")  # Handle missing user properly

        if user.is_deactivated:
            raise serializers.ValidationError("Account deactivated")  # Fix: Proper error message

        if not user.is_active:
            raise serializers.ValidationError("Account not activated")  # Fix: Proper error message

        return validated_attr

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        username = attrs.get("username")
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            raise serializers.ValidationError({"detail": "Invalid username or password"})

        # Prevent login if the account is not activated
        if not user.is_active:
            raise serializers.ValidationError({"detail": "Account Not Activated"})  # ✅ Custom message

        # Prevent login if the account is deactivated
        if user.is_deactivated:
            raise serializers.ValidationError({"detail": "Account Deactivated"})  # ✅ Custom message

        data = super().validate(attrs)

        data.update({
            "id": user.id,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "username": user.username,
            "is_active": user.is_active,
            "is_deactivated": user.is_deactivated,
        })

        return data
