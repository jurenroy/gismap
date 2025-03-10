from django.db import models
from django.contrib.gis.db import models
from django.contrib.auth.models import AbstractUser
import uuid
import logging
from django.core.validators import MinValueValidator, MaxValueValidator
import datetime
from django.conf import settings

from django.db.models.functions import Now
from django.utils.timezone import now
# from rest_framework.views import APIView
# from rest_framework.response import Response
# from rest_framework import status
# from django.contrib.gis.geos import GEOSGeometry

logger = logging.getLogger(__name__)

# Create your models here.
class User(AbstractUser):
    middle_name = models.CharField(max_length=150, null=True, blank=True)
    is_deactivated = models.BooleanField(default=False)
    is_activated = models.BooleanField(default=False)
    email = models.EmailField(unique=True)

    def save(self, *args, **kwargs):
        # Log the incoming data
        logger.info(f"Saving user {self.username} with fields:")
        logger.info(f"First name: '{self.first_name}'")
        logger.info(f"Middle name: '{self.middle_name}'")
        logger.info(f"Last name: '{self.last_name}'")
        
        # Clean the fields
        if self.first_name is not None:
            self.first_name = self.first_name.strip()
        if self.middle_name is not None:
            self.middle_name = self.middle_name.strip()
        if self.last_name is not None:
            self.last_name = self.last_name.strip()
        if self.username is not None:
            self.username = self.username.strip()
        if self.email is not None:
            self.email = self.email.strip()
            
        # Call parent save
        super().save(*args, **kwargs)
        
        # Log the saved data
        logger.info(f"Saved user {self.username} with fields:")
        logger.info(f"First name: '{self.first_name}'")
        logger.info(f"Middle name: '{self.middle_name}'")
        logger.info(f"Last name: '{self.last_name}'")

    def __str__(self):
        return f"{self.get_full_name()}  - {self.email}"

class Staff(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    username = models.CharField(max_length=150, unique=True)
    email = models.EmailField(unique=True)
    password = models.CharField(max_length=128)  # Will store hashed password
    first_name = models.CharField(max_length=150)
    middle_name = models.CharField(max_length=150, null=True, blank=True)
    last_name = models.CharField(max_length=150)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=now)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.username})"

    class Meta:
        verbose_name = 'Staff User'
        verbose_name_plural = 'Staff Users'

class Polygons(models.Model):
    fid = models.AutoField(primary_key=True, unique=True)
    session_id = models.CharField(max_length=255, default=uuid.uuid4, db_index=True)
    geometry = models.GeometryField(srid=4326)
    marker = models.PointField(srid=4326, null=True, blank=True)  
    shape_length = models.FloatField(null=True, blank=True)
    shape_area = models.FloatField(null=True, blank=True)
    sitio = models.CharField(max_length=255, blank=True, null=True)
    barangay = models.CharField(max_length=255)
    municipal = models.CharField(max_length=255)
    assessed_by = models.CharField(max_length=255, blank=True, null=True)
    index_code = models.CharField(max_length=50, default='DEFAULT_CODE')
    proponent = models.CharField(max_length=255, blank=True, null=True)
    province = models.CharField(max_length=255)
    type = models.CharField(max_length=100)
    geometry_type = models.CharField(max_length=50, default='Polygon')
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    month = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(12)])
    year = models.IntegerField(validators=[MinValueValidator(1900), MaxValueValidator(datetime.datetime.now().year)])
    name = models.CharField(max_length=255, default='Unnamed')  
    location_name = models.TextField(blank=True, null=True)  
    created_at = models.DateTimeField(default=now)  
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    def __str__(self):
        return f"{self.geometry_type} - {self.municipal}, {self.province} ({self.index_code})"
