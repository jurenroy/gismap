from django.apps import AppConfig


class GisConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'gis'
    label = 'mgb_gis'  # Adding a unique label for our GIS app
