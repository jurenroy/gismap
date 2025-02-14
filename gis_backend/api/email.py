from django.contrib.auth.tokens import default_token_generator
from django.conf import settings
from djoser.email import ActivationEmail
from djoser import utils
from djoser.conf import settings as djoser_settings

class CustomActivationEmail(ActivationEmail):
    template_name = "email/activation.html"

    def get_context_data(self):
        context = super().get_context_data()
        user = context.get("user")

        context["uid"] = utils.encode_uid(user.pk)
        context["token"] = default_token_generator.make_token(user)

        # ✅ Correctly access DJOSER settings
        activation_url_template = djoser_settings.ACTIVATION_URL
        context["url"] = activation_url_template.format(uid=context["uid"], token=context["token"])

        return context
