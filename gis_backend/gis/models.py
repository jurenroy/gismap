from django.db import models
from django.contrib.gis.db import models
from django.contrib.auth.models import AbstractUser
import uuid
import logging
from django.core.validators import MinValueValidator, MaxValueValidator
import datetime

from django.db.models.functions import Now
from django.utils.timezone import now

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
            
        # Remove superuser and staff flags
        self.is_superuser = False
        self.is_staff = False
            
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

class Proponent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, null=True, blank=True)

    def __str__(self):
        return self.name

class Type(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, null=True, blank=True)

    def __str__(self):
        return self.name

class AreaAssessment(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    assessedBy = models.ForeignKey(User, null=True, blank=True,  on_delete=models.CASCADE)
    proponent = models.ForeignKey(Proponent, null=True, blank=True, on_delete=models.CASCADE)
    type = models.ForeignKey(Type, on_delete=models.CASCADE)

    shape_length = models.FloatField()
    shape_area = models.FloatField()
    sitio = models.CharField(max_length=255, null=True, blank=True)
    barangay = models.CharField(max_length=255, null=True, blank=True)
    municipality = models.CharField(max_length=255, null=True, blank=True)
    index_code = models.CharField(max_length=255, null=True, blank=True)
    province = models.CharField(max_length=255, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.proponent.name} - {self.type.name} - {self.sitio} - {self.barangay} - {self.municipality} - {self.province}"


class Document(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=255, null=True, blank=True)
    document = models.FileField(upload_to='documents/')
    area_assessment = models.ForeignKey(AreaAssessment, on_delete=models.CASCADE)

class Polygons(models.Model):
    fid = models.AutoField(primary_key=True, unique=True)
    geometry = models.PolygonField()  # Stores polygon geometry
    shape_length = models.FloatField()
    shape_area = models.FloatField()
    sitio = models.CharField(max_length=255, blank=True, null=True)
    barangay = models.CharField(max_length=255)
    municipal = models.CharField(max_length=255)
    assessed_by = models.CharField(max_length=255, blank=True, null=True)
    index_code = models.CharField(max_length=50, default='DEFAULT_CODE')
    proponent = models.CharField(max_length=255, blank=True, null=True)
    province = models.CharField(max_length=255)
    type = models.CharField(max_length=100)

    # Ensure month is between 1-12
    month = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    
    # Ensure year is reasonable (e.g., 1900 - Current Year)
    year = models.IntegerField(
        validators=[MinValueValidator(1900), MaxValueValidator(datetime.datetime.now().year)]
    )

    def __str__(self):
        return f"{self.municipal}, {self.province} - {self.index_code} ({self.month}/{self.year})"


class ShapefileSubmission(models.Model):
    """
    Model to track shapefile submissions from users
    """
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='shapefile_submissions')
    submission_date = models.DateTimeField(auto_now_add=True)
    proponent = models.CharField(max_length=255, blank=True, null=True)
    description = models.TextField(blank=True, null=True)
    file_path = models.CharField(max_length=500)  # Path to the stored files
    
    # File formats available for download
    SHAPEFILE = 'shp'
    KML = 'kml'
    GPX = 'gpx'
    GEOJSON = 'geojson'
    
    FORMAT_CHOICES = [
        (SHAPEFILE, 'Shapefile'),
        (KML, 'KML'),
        (GPX, 'GPX'),
        (GEOJSON, 'GeoJSON'),
    ]
    
    available_formats = models.JSONField(default=list)  # List of available formats
    
    def __str__(self):
        return f"Submission by {self.user.username} on {self.submission_date.strftime('%Y-%m-%d %H:%M')}"


class Marker(models.Model):
    """
    Model for storing map markers with geographic point data
    """
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    location_name = models.CharField(max_length=255)
    latitude = models.FloatField()
    longitude = models.FloatField()
    geom = models.PointField(srid=4326)  # SRID 4326 corresponds to WGS84
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Marker: {self.location_name} ({self.latitude}, {self.longitude})"