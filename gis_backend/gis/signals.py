from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import RequestForm, ActivityLog
import logging

logger = logging.getLogger(__name__)

@receiver(post_save, sender=RequestForm)
def log_request_form_action(sender, instance, created, update_fields, **kwargs):
    if created:
        return

    action = None
    staff = None
    if instance.status == 'on_review' and instance.reviewing_staff:
        action = 'REVIEW'
        staff = instance.reviewing_staff
    elif instance.status == 'approved' and instance.approved_by:
        action = 'APPROVE'
        staff = instance.approved_by
    elif instance.status == 'rejected' and instance.rejected_by:
        action = 'REJECT'
        staff = instance.rejected_by

    if action and staff:
        try:
            requester = instance.user  # Adjust if field is different
            staff_name = f"{staff.first_name} {staff.last_name}"
            requester_name = f"{requester.first_name} {requester.last_name}"
            details = f"{staff_name} {action.lower()}ed request {instance.id} for {requester_name}"
            ActivityLog.objects.create(
                staff=staff,
                action=action,
                request_id=instance.id,
                details=details
            )
            logger.info(f"Signal: Created ActivityLog for request {instance.id} - {action}")
        except Exception as e:
            logger.error(f"Signal: Failed to create ActivityLog for request {instance.id}: {str(e)}", exc_info=True)