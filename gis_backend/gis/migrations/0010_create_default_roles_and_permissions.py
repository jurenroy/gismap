# gis_backend/gis/migrations/0010_create_default_roles_and_permissions.py

from django.db import migrations

def create_default_roles_and_permissions(apps, schema_editor):
    Role = apps.get_model('mgb_gis', 'Role')
    Permission = apps.get_model('mgb_gis', 'Permission')
    RolePermission = apps.get_model('mgb_gis', 'RolePermission')

    # Create roles
    admin_role = Role.objects.create(
        name='admin',
        description='Administrator with full access'
    )
    staff_role = Role.objects.create(
        name='staff',
        description='Staff member with limited access'
    )
    user_role = Role.objects.create(
        name='user',
        description='Regular user'
    )

    # Create permissions
    permissions = {
        'view_requests': 'Can view request forms',
        'create_requests': 'Can create request forms',
        'approve_requests': 'Can approve request forms',
        'review_requests': 'Can review request forms',
        'manage_users': 'Can manage users'
    }

    permission_objects = {}
    for codename, description in permissions.items():
        permission_objects[codename] = Permission.objects.create(
            name=codename.replace('_', ' ').title(),
            codename=codename,
            description=description
        )

    # Assign permissions to roles
    # Admin gets all permissions
    for perm in permission_objects.values():
        RolePermission.objects.create(role=admin_role, permission=perm)

    # Staff gets all except manage_users
    staff_permissions = [p for name, p in permission_objects.items() if name != 'manage_users']
    for perm in staff_permissions:
        RolePermission.objects.create(role=staff_role, permission=perm)

    # Users get view_requests and create_requests only
    user_permissions = [permission_objects['view_requests'], permission_objects['create_requests']]
    for perm in user_permissions:
        RolePermission.objects.create(role=user_role, permission=perm)

def reverse_default_roles_and_permissions(apps, schema_editor):
    Role = apps.get_model('mgb_gis', 'Role')
    Permission = apps.get_model('mgb_gis', 'Permission')
    Role.objects.all().delete()
    Permission.objects.all().delete()

class Migration(migrations.Migration):

    dependencies = [
        ('mgb_gis', '0009_permission_role_user_role_rolepermission'),
    ]

    operations = [
        migrations.RunPython(
            create_default_roles_and_permissions,
            reverse_default_roles_and_permissions
        ),
    ]