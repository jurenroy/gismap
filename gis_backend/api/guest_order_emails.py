from django.core.mail import EmailMessage
from django.conf import settings
import logging

logger = logging.getLogger(__name__)

def send_guest_order_files(order, templates):
    """Send ordered files to customer via email."""
    logger.info(f"Starting send_guest_order_files for order {order.id}")
    
    if not templates.exists():
        logger.warning(f"No templates found for order {order.id}")
        return False, 'No templates found for this order'

    try:
        subject = f'Your Map Templates Order #{order.id}'
        message = f"""
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #1f2937;">Map Templates Order Confirmation</h2>
            <p>Dear {order.first_name} {order.last_name},</p>
            <p>Thank you for your order. Please find your requested map templates attached.</p>
            <p><strong>Order ID:</strong> {order.id}<br>
            <strong>Total Amount:</strong> ₱{order.order_total}</p>
            <p style="color: #15803d;"><strong>Success! Your files are attached below.</strong></p>
            <hr>
            <p>Need assistance? Email <a href="mailto:region10@mgb.gov.ph">region10@mgb.gov.ph</a></p>
        </div>
        """
        
        # Create email message
        try:
            email = EmailMessage(
                subject=subject,
                body=message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[order.email]
            )
            email.content_subtype = "html"
            logger.info(f"Created email message for order {order.id}")
        except Exception as e:
            logger.error(f"Error creating email: {str(e)}")
            return False, 'Failed to create email message'

        # Attach files
        files_attached = False
        for template in templates:
            if template.map_file:
                try:
                    email.attach_file(template.map_file.path)
                    files_attached = True
                    logger.info(f"Attached file from template {template.id}")
                except Exception as e:
                    logger.error(f'Error attaching file for template {template.id}: {str(e)}')
                    return False, f'Error accessing map file for template {template.title}'

        if not files_attached:
            logger.warning(f"No files attached for order {order.id}")
            return False, 'No map files available to send'

        # Send email
        try:
            email.send()
            logger.info(f"Successfully sent email to {order.email}")
            return True, f'Files sent successfully to {order.email}'
        except Exception as e:
            logger.error(f"Error sending email: {str(e)}")
            return False, 'Failed to send email. Please try again later.'

    except Exception as e:
        logger.error(f'Unexpected error in send_guest_order_files: {str(e)}')
        return False, 'An unexpected error occurred'