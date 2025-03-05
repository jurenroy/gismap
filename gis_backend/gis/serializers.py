from rest_framework import serializers
from .models import Polygons, ShapefileSubmission
from django.contrib.auth.models import User

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name']

class PolygonSerializer(serializers.ModelSerializer):
    class Meta:
        model = Polygons
        fields = '__all__'
        read_only_fields = ['fid']

class ShapefileSubmissionSerializer(serializers.ModelSerializer):
    user_details = UserSerializer(source='user', read_only=True)
    
    class Meta:
        model = ShapefileSubmission
        fields = ['id', 'user', 'user_details', 'submission_date', 'proponent', 'description', 'file_path', 'available_formats']
        read_only_fields = ['id', 'submission_date', 'user_details', 'available_formats']
