from django.db import models
from django.contrib.gis.db import models
from django.contrib.auth.models import AbstractUser
import uuid
import logging
from django.core.validators import MinValueValidator, MaxValueValidator
import datetime
from django.conf import settings
import os

from django.db.models.functions import Now
from django.utils.timezone import now
# from rest_framework.views import APIView
# from rest_framework.response import Response
# from rest_framework import status
# from django.contrib.gis.geos import GEOSGeometry

logger = logging.getLogger(__name__)



class Role(models.Model):
    
    ADMIN = 'admin'
    STAFF = 'staff'
    USER = 'user'

    ROLE_CHOICES = [
        (ADMIN, 'Admin'),
        (STAFF, 'Staff'),
        (USER, 'User'),
    ]
    
    name = models.CharField(max_length=50, unique=True, choices=ROLE_CHOICES)
    description = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

class Permission(models.Model):
    
    VIEW_REQUESTS = 'view_requests'
    CREATE_REQUESTS = 'create_requests'
    APPROVE_REQUESTS = 'approve_requests'
    REVIEW_REQUESTS = 'review_requests'
    MANAGE_USERS = 'manage_users'

    PERMISSION_CHOICES = [
    (VIEW_REQUESTS, 'View Requests'),
    (CREATE_REQUESTS, 'Create Requests'),
    (APPROVE_REQUESTS, 'Approve Requests'),
    (REVIEW_REQUESTS, 'Review Requests'),
    (MANAGE_USERS, 'Manage Users'),
]
    
    name = models.CharField(max_length=50, unique=True)
    codename = models.CharField(max_length=50, unique=True, choices=PERMISSION_CHOICES)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name
    
    
# Create your models here.
class User(AbstractUser):
    TRANSACTION_TYPES = [
        ('CERTIFICATION', 'CERTIFICATION'),
        ('GEOHAZARD IDENTIFICATION SURVEY', 'GEOHAZARD IDENTIFICATION SURVEY'),
        ('MEGASCOPIC ANALYSIS', 'MEGASCOPIC ANALYSIS'),
        ('EGGAR REVIEW', 'EGGAR REVIEW'),
    ]
    
    middle_name = models.CharField(max_length=150, null=True, blank=True)
    is_deactivated = models.BooleanField(default=False)
    is_activated = models.BooleanField(default=False)
    email = models.EmailField(unique=True)
    phone_number = models.CharField(max_length=11, default="")
    role = models.ForeignKey(Role, on_delete=models.SET_NULL, null=True)
    assigned_transaction_types = models.JSONField(default=list, blank=True, help_text="List of transaction types this staff member can handle")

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
    
class RolePermission(models.Model):
    role = models.ForeignKey(Role, on_delete=models.CASCADE)
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('role', 'permission')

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
        
        
        
        
        
        
        
# Mapping for index code generation
TRANSACTION_TYPE_CODES = {
    'CERTIFICATION': 'CERT',
    'GEOHAZARD IDENTIFICATION SURVEY': 'GIR',
    'MEGASCOPIC ANALYSIS': 'MEGA',
    'EGGAR REVIEW': 'EGGA'
}

class RequestForm(models.Model):
    """Model for request forms submitted by users."""
    TRANSACTION_TYPES = [
        ('CERTIFICATION', 'CERTIFICATION'),
        ('GEOHAZARD IDENTIFICATION SURVEY', 'GEOHAZARD IDENTIFICATION SURVEY'),
        ('MEGASCOPIC ANALYSIS', 'MEGASCOPIC ANALYSIS'),
        ('EGGAR REVIEW', 'EGGAR REVIEW'),
    ]

    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('on_review', 'On Review'),
        ('release', 'Release'),
        ('lacking', 'Lacking'),
    ]

    transaction_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="requests")
    transaction_type = models.CharField(max_length=100, choices=TRANSACTION_TYPES)
    index_code = models.CharField(max_length=50, unique=True, blank=True)  # Auto-generated
    barangay = models.CharField(max_length=255)
    municipal = models.CharField(max_length=255)
    province = models.CharField(max_length=255)
    sitio = models.CharField(max_length=255, blank=True, null=True)  # Optional
    proponent = models.CharField(max_length=255, blank=True, null=True)
    other_remarks = models.TextField(null=True, blank=True)  # New field for other remarks
    status = models.CharField(max_length=15, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    opened_at = models.DateTimeField(null=True, blank=True)  # Track when PDF is first downloaded
    approved_at = models.DateTimeField(null=True, blank=True)
    review_date = models.DateTimeField(null=True, blank=True)  # Track when status changes to "on_review"
    rejected_date = models.DateTimeField(null=True, blank=True)  # Track when status changes to "rejected"
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, 
                                   null=True, blank=True, related_name="approved_requests")
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                                   null=True, blank=True, related_name="reviewed_requests")
    reviewing_staff = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                                       null=True, blank=True, related_name="reviewing_forms")
    rejected_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL,
                                   null=True, blank=True, related_name="rejected_requests")
    rejection_message = models.TextField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    read_by = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="read_forms", blank=True)
    is_read = models.BooleanField(default=False)
    last_status = models.CharField(max_length=15, choices=STATUS_CHOICES, null=True, blank=True)

    def save(self, *args, **kwargs):
        # Auto-generate index_code if not provided
        if not self.index_code:
            self.index_code = generate_index_code(self.transaction_type)
        
        # Track status changes
        if self.pk:  # Only for existing objects
            old_instance = RequestForm.objects.get(pk=self.pk)
            if old_instance.status != self.status:
                # Reset read status for all staff on status change
                super().save(*args, **kwargs)  # Save first so m2m clear works
                self.read_by.clear()
                self.is_read = False
                if self.status == 'on_review':
                    self.review_date = now()
                elif self.status == 'rejected':
                    self.rejected_date = now()
                self.last_status = old_instance.status
        super().save(*args, **kwargs)

    def mark_as_read(self, user):
        """Mark the form as read by a user."""
        if user not in self.read_by.all():
            self.read_by.add(user)
            self.read_at = now()
            self.is_read = True
            self.save()

    def mark_as_unread(self, user=None):
        """Mark the form as unread (optionally for a user)."""
        if user:
            self.read_by.remove(user)
        # If no users have read, set is_read False
        if self.read_by.count() == 0:
            self.is_read = False
            self.read_at = None
            self.save()

    def __str__(self):
        return f"{self.index_code} - {self.user.username} - {self.status}"


def upload_to(instance, filename):
    """Organizes file uploads into folders based on request ID or template ID"""
    # For MapTemplate files
    if isinstance(instance, MapTemplate):
        return f"map_templates/{instance.id if instance.id else 'new'}/{filename}"
    # For request files
    elif hasattr(instance, 'request_form') and instance.request_form and hasattr(instance.request_form, 'transaction_id'):
        return f"request_files/{instance.request_form.transaction_id}/{filename}"
    # Fallback
    else:
        return f"uploads/{filename}"


class RequestFile(models.Model):
    FILE_TYPES = [
        ('pdf', 'PDF'),
        ('shp', 'SHP'),
        ('kml', 'KML'),
        ('gpx', 'GPX'),
        ('jpeg', 'JPEG'),
        ('png', 'PNG'),
    ]

    request_form = models.ForeignKey(RequestForm, on_delete=models.CASCADE, related_name="files")
    file = models.FileField(upload_to=upload_to)
    file_name = models.CharField(max_length=255, blank=True, null=True)
    file_type = models.CharField(max_length=10, choices=FILE_TYPES)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        # If file_name is not set, use the original filename from the uploaded file
        if not self.file_name and self.file:
            self.file_name = os.path.basename(self.file.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.file_type} - {self.file_name or self.file.name}"
    

class Polygons(models.Model):
    GEOMETRY_TYPES = [
        ('Polygon', 'Polygon'),
        ('LineString', 'LineString'),
        ('Point', 'Point'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False, blank=True)
    transaction_id = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, null=True, blank=True)
    request_form = models.ForeignKey(RequestForm, on_delete=models.CASCADE, related_name="polygons", null=True, blank=True)
    geometry = models.GeometryField(srid=4326)  # Stores actual geometry (polygon, line, or point)
    geometry_type = models.CharField(max_length=20, choices=GEOMETRY_TYPES, default='Polygon')
    shape_length = models.FloatField(null=True, blank=True)
    shape_area = models.FloatField(null=True, blank=True)
    latitude = models.FloatField(null=True, blank=True)  # Centroid or point latitude
    longitude = models.FloatField(null=True, blank=True)  # Centroid or point longitude

    def __str__(self):
        """String representation of the polygon"""
        if self.request_form:
            return f"{self.geometry_type} for {self.request_form.index_code}"
        return f"Standalone {self.geometry_type}"

    def save(self, *args, **kwargs):
        """Override save to calculate shape area, length, and centroid if geometry exists"""
        if self.geometry:
            # Convert to a projected CRS for accurate measurements (using UTM Zone 51N - EPSG:32651)
            geom_utm = self.geometry.transform(32651, clone=True)
            
            # Calculate area and length in square meters and meters
            if self.geometry_type == 'Polygon':
                self.shape_area = geom_utm.area
                self.shape_length = geom_utm.length
            elif self.geometry_type == 'LineString':
                self.shape_area = None
                self.shape_length = geom_utm.length
            elif self.geometry_type == 'Point':
                self.shape_area = None
                self.shape_length = None

            # Calculate centroid for latitude and longitude
            centroid = self.geometry.centroid
            self.latitude = centroid.y
            self.longitude = centroid.x

        super().save(*args, **kwargs)
    
    


def generate_index_code(transaction_type):
    """Auto-generate index code based on transaction type and date."""
    from datetime import datetime
    year_month = datetime.now().strftime("%Y%m")  # Format as YYYYMM without slashes
    count = RequestForm.objects.filter(transaction_type=transaction_type).count() + 1
    # Get the abbreviated code from TRANSACTION_TYPE_CODES
    type_code = TRANSACTION_TYPE_CODES.get(transaction_type)
    if not type_code:
        raise ValueError(f"Invalid transaction type: {transaction_type}")
    return f"{type_code}-{year_month}{count:04d}"  # Example: CERT-2025030001


# Activity Log Model this is an additional table in the database
class ActivityLog(models.Model):
    ACTION_CHOICES = (
        ('REVIEW', 'Reviewed Request'),
        ('APPROVE', 'Approved Request'),
        ('REJECT', 'Rejected Request'),
    )
    staff = models.ForeignKey(User, on_delete=models.CASCADE, related_name='activity_logs')
    action = models.CharField(max_length=50, choices=ACTION_CHOICES)
    request_form = models.ForeignKey(RequestForm, on_delete=models.CASCADE, related_name='activity_logs', null=True)
    timestamp = models.DateTimeField(auto_now_add=True)
    details = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.staff.get_full_name()} {self.get_action_display()} at {self.timestamp}"

    @property
    def formatted_action(self):
        if self.request_form:
            return self.action.replace(str(self.request_form.id), self.request_form.index_code)
        return self.action

class MapTemplate(models.Model):
    title = models.CharField(max_length=255)
    description = models.TextField()
    price = models.DecimalField(max_digits=12, decimal_places=2)  # Increased to 12 digits to support up to 999,999,999.99
    map_file = models.FileField(upload_to=upload_to)
    preview_image = models.ImageField(upload_to=upload_to, null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='created_templates')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title

class TemplateReceipt(models.Model):
    PENDING = 'pending'
    APPROVED = 'approved'
    REJECTED = 'rejected'

    STATUS_CHOICES = [
        (PENDING, 'Pending'),
        (APPROVED, 'Approved'),
        (REJECTED, 'Rejected'),
    ]

    template = models.ForeignKey(MapTemplate, on_delete=models.CASCADE, related_name='receipts')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='template_purchases')
    receipt_image = models.ImageField(upload_to=upload_to)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='approved_receipts'
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ['template', 'user']

    def __str__(self):
        return f"Receipt for {self.template.title} by {self.user.username}"

class GeoHazardCertificates(models.Model):
    request_form = models.ForeignKey(RequestForm, on_delete=models.CASCADE, related_name="geo_hazard_certificates")
    file = models.FileField(upload_to=upload_to)
    document_type = models.CharField(max_length=50, choices=[('geohazard_certificate', 'Geohazard Certificate'), ('reject', 'Reject')])
    uploaded_at = models.DateTimeField(auto_now_add=True)
    opened_at = models.DateTimeField(null=True, blank=True)  # Track when PDF is first downloaded
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    is_enabled = models.BooleanField(default=False)  # For GIR certificates, defaults to False
    enabled_at = models.DateTimeField(null=True, blank=True)  # When the certificate was enabled
    enabled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='enabled_certificates')

    def __str__(self):
        return f"{self.document_type} document for {self.request_form}"

    def save(self, *args, **kwargs):
        # For GIR, SLF, and CRT transactions, default is_enabled to False
        if not self.pk and self.request_form.transaction_type in ['GIR', 'SLF', 'CRT']:
            self.is_enabled = False
        super().save(*args, **kwargs)
    
class GuestOrder(models.Model):
    PAYMENT_METHOD_CHOICES = [
        ('gcash', 'GCash'),
        ('bank', 'Bank Transfer'),
    ]

    # Customer Info
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=30)
    company = models.CharField(max_length=255, blank=True, null=True)
    address = models.TextField()
    notes = models.TextField(blank=True, null=True)

    # Payment Info
    payment_method = models.CharField(max_length=10, choices=PAYMENT_METHOD_CHOICES)
    payment_reference = models.CharField(max_length=100)
    payment_proof = models.ImageField(upload_to='order_payment_proofs/')
    order_total = models.DecimalField(max_digits=16, decimal_places=2)  # Increased to 16 digits to allow larger amounts

    is_done = models.BooleanField(default=False)

    # Connection to MapTemplate
    templates = models.ManyToManyField('MapTemplate', related_name='guest_orders')

    # Order Meta
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # Optionally, you can add a status field for order tracking

    def __str__(self):
        return f"Order #{self.id} by {self.first_name} {self.last_name}"
