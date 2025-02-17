from rest_framework import serializers
from gis.models import User
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from djoser.serializers import UserCreateSerializer
from djoser.serializers import UserCreateSerializer as BaseUserCreateSerializer, UserSerializer as BaseUserSerializer
from rest_framework.exceptions import AuthenticationFailed
from django.contrib.auth import get_user_model

User = get_user_model()


class CustomUserCreateSerializer(UserCreateSerializer):
    class Meta(UserCreateSerializer.Meta):
        model = User
        fields = ('id', 'first_name', 'middle_name', 'last_name', 
                  'username', 'email', 'password')  
        extra_kwargs = {
            'password': {'write_only': True},
            'email': {'required': True}
        }

    def create(self, validated_data):
        user = User(**validated_data)
        user.set_password(validated_data['password'])
        user.is_active = False  
        user.save()
        return user
    
class UserSerializer(BaseUserSerializer):
    class Meta(BaseUserSerializer.Meta):
        model = User  
        fields = [
            'id', 'first_name', 'last_name', 'email', 
            'username', 'is_active', 'is_deactivated'
        ]
        read_only_fields = ['is_active']  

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

        return validated_attr

class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)

        user = self.user  

        if not user.is_active:
            raise AuthenticationFailed("Account Not Activated", code="account_not_activated")  

        if user.is_deactivated:
            raise AuthenticationFailed("Account Deactivated", code="account_deactivated")  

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
