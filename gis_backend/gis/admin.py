from django.contrib import admin
from .models import User, Proponent, Type, AreaAssessment
from django.contrib.auth.admin import UserAdmin as DefaultUserAdmin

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
            'fields': ('username', 'email', 'first_name', 'middle_name', 'last_name', 'password1', 'password2'),
        }),
    )

admin.site.register(User, UserAdmin)
admin.site.register(Proponent)
admin.site.register(Type)
admin.site.register(AreaAssessment)
