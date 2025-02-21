from django.urls import path
from . import views

urlpatterns = [
    path('exists', views.check_username_exists, name='exists'),
    path('home', views.home, name='home'),
    path('validate-superuser/', views.validate_superuser, name='validate-superuser'),
    path('admin/homepage/', views.AdminHomePageView.as_view(), name='admin-homepage'),
]