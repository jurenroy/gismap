from django.db import migrations

class Migration(migrations.Migration):
    dependencies = [
        ('mgb_gis', '0002_proponent_type_areaassessment'),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            state_operations=[],
            database_operations=[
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
            ],
        ),
    ]
