from django.contrib import admin
from .models import User, Proponent, Type, AreaAssessment, Polygons, Staff, ShapefileSubmission
from django.contrib.auth.admin import UserAdmin as DefaultUserAdmin
from django.contrib.gis.admin import GISModelAdmin

# Register your models here.
class UserAdmin(DefaultUserAdmin):
    list_display = ('username', 'email', 'first_name', 'middle_name', 'last_name', 'is_staff', 'is_active', 'is_deactivated', 'date_joined', 'last_login')
    
    # Add middle_name to the personal info fieldset
    fieldsets = (
        (None, {'fields': ('username', 'password')}),
        ('Personal info', {'fields': ('first_name', 'middle_name', 'last_name', 'email')}),
        ('Permissions', {'fields': ('is_active', 'is_deactivated', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
        ('Important dates', {'fields': ('last_login', 'date_joined')}),
    )
    
    # Add middle_name to the fields shown when adding a new user
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('username', 'email', 'password1', 'password2', 'first_name', 'middle_name', 'last_name'),
        }),
    )

class PolygonModelAdmin(GISModelAdmin):
    list_display = ('fid', 'index_code', 'municipal', 'province', 'type', 'shape_area')
    search_fields = ('index_code', 'municipal', 'province', 'type')

class StaffAdmin(admin.ModelAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'is_active', 'created_at')
    search_fields = ('username', 'email', 'first_name', 'last_name')
    list_filter = ('is_active',)
    fieldsets = (
        (None, {'fields': ('username', 'password')}),
        ('Personal info', {'fields': ('first_name', 'middle_name', 'last_name', 'email')}),
        ('Status', {'fields': ('is_active',)}),
    )

@admin.register(ShapefileSubmission)
class ShapefileSubmissionAdmin(admin.ModelAdmin):
    list_display = ('user', 'submission_date', 'proponent', 'description')
    list_filter = ('submission_date', 'user')
    search_fields = ('user__username', 'proponent', 'description')
    readonly_fields = ('submission_date', 'available_formats')
    
    def get_readonly_fields(self, request, obj=None):
        if obj:  # editing an existing object
            return self.readonly_fields + ('user', 'file_path')
        return self.readonly_fields

admin.site.register(User, UserAdmin)
admin.site.register(Proponent)
admin.site.register(Type)
admin.site.register(AreaAssessment)
admin.site.register(Polygons, PolygonModelAdmin)
admin.site.register(Staff, StaffAdmin)
