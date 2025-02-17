from django.contrib import admin
from .models import User, Proponent, Type, AreaAssessment
from django.contrib.auth.admin import UserAdmin as DefaultUserAdmin

# Register your models here.
class UserAdmin(DefaultUserAdmin):
  list_display = ('username', 'email', 'first_name', 'last_name', 'is_staff', 'is_active', 'is_deactivated', 'date_joined', 'last_login')	

admin.site.register(User, UserAdmin)
admin.site.register(Proponent)
admin.site.register(Type)
admin.site.register(AreaAssessment)
