from django.db import migrations

def update_content_types(apps, schema_editor):
    ContentType = apps.get_model('contenttypes', 'ContentType')
    ContentType.objects.filter(app_label='gis').update(app_label='mgb_gis')

def reverse_content_types(apps, schema_editor):
    ContentType = apps.get_model('contenttypes', 'ContentType')
    ContentType.objects.filter(app_label='mgb_gis').update(app_label='gis')

class Migration(migrations.Migration):

    dependencies = [
        ('mgb_gis', '0006_alter_user_email'),
    ]

    operations = [
        migrations.RunPython(update_content_types, reverse_content_types),
        migrations.AlterModelTable(
            name='user',
            table='mgb_gis_user',
        ),
        migrations.AlterModelTable(
            name='proponent',
            table='mgb_gis_proponent',
        ),
        migrations.AlterModelTable(
            name='type',
            table='mgb_gis_type',
        ),
        migrations.AlterModelTable(
            name='areaassessment',
            table='mgb_gis_areaassessment',
        ),
    ]
