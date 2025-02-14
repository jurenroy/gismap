from djoser.email import ActivationEmail

class CustomActivationEmail(ActivationEmail):
    template_name = "email/activation.html"  # Ensure this file exists

    def get_context_data(self):
        context = super().get_context_data()
        context["subject"] = "Activate Your Account"  # Set custom subject
        return context
