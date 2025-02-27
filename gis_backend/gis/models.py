from django.db import models
from django.contrib.gis.db import models
from django.contrib.auth.models import AbstractUser
import uuid
import logging
from django.core.validators import MinValueValidator, MaxValueValidator
import datetime

logger = logging.getLogger(__name__)

# Create your models here.
class User(AbstractUser):
    middle_name = models.CharField(max_length=150, null=True, blank=True)
    is_deactivated = models.BooleanField(default=False)
    is_activated = models.BooleanField(default=False)
    email = models.EmailField(unique=True)  # Make email field unique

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

class Admin(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(User, on_delete=models.CASCADE)

    def __str__(self):
        return self.user.get_full_name()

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


# class PolygonModel(models.Model):
#     polygon_id = models.CharField(max_length=100, unique=True)
#     barangay = models.CharField(max_length=255)
#     location = models.CharField(max_length=255)
#     shape_area = models.FloatField()
#     geometry = models.PolygonField()  # This must match `geo_field` in your serializer


#     def __str__(self):
#         return f"{self.barangay} - {self.location}"