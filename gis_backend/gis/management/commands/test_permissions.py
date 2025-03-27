from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from gis.models import Role, Permission, RolePermission, RequestForm
from datetime import datetime

User = get_user_model()

class Command(BaseCommand):
    help = 'Test RBAC permissions by creating test users with different roles and request forms'

    def handle(self, *args, **options):
        # Create test users
        test_users = {
            'test_admin': ('admin', 'Admin User'),
            'test_staff': ('staff', 'Staff User'),
            'test_user': ('user', 'Regular User'),
        }

        for username, (role_name, display_name) in test_users.items():
            # Create user if not exists
            user, created = User.objects.get_or_create(
                username=username,
                defaults={
                    'email': f'{username}@example.com',
                    'first_name': display_name.split()[0],
                    'last_name': display_name.split()[1],
                    'is_active': True,
                }
            )
            
            if created:
                user.set_password('testpass123')
                user.save()

            # Assign role
            try:
                role = Role.objects.get(name=role_name)
                user.role = role
                user.save()
                self.stdout.write(self.style.SUCCESS(f'Assigned {role_name} role to {username}'))
            except Role.DoesNotExist:
                self.stdout.write(self.style.ERROR(f'Role {role_name} not found'))

        # Create test request forms
        test_user = User.objects.get(username='test_user')
        RequestForm.objects.get_or_create(
            user=test_user,
            defaults={
                'index_code': 'TEST-001',
                'transaction_type': 'CRT',
                'status': 'pending',
                'barangay': 'Test Barangay',
                'municipal': 'Test Municipal',
                'province': 'Test Province',
                'sitio': 'Test Sitio',
                'proponent': 'Test Proponent'
            }
        )

        test_staff = User.objects.get(username='test_staff')
        RequestForm.objects.get_or_create(
            user=test_staff,
            defaults={
                'index_code': 'TEST-002',
                'transaction_type': 'GIR',
                'status': 'approved',
                'barangay': 'Staff Barangay',
                'municipal': 'Staff Municipal',
                'province': 'Staff Province',
                'sitio': 'Staff Sitio',
                'proponent': 'Staff Proponent'
            }
        )

        self.stdout.write(self.style.SUCCESS('Test users created successfully'))
        self.stdout.write('\nTest credentials:')
        for username in test_users.keys():
            self.stdout.write(f'{username}:testpass123')
        self.stdout.write(self.style.SUCCESS('Successfully created test request forms'))
