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
        subject = f'Map Template Order #{order.id}'
        message = f"""
        <!DOCTYPE html>
        <html>
        <body style="margin: 0; padding: 0; font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background-color: #15803d; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                    <h1 style="color: white; margin: 0; font-size: 24px;">Map Template Order Confirmation</h1>
                </div>
                
                <div style="background-color: #ffffff; padding: 30px; border: 1px solid #e5e7eb; border-radius: 0 0 8px 8px;">
                    <p style="margin-bottom: 20px; font-weight: bold;">Dear {order.first_name} {order.last_name},</p>
                    
                    <p style="margin-bottom: 20px;">Thank you for your order. Your map templates are attached to this email.</p>

                    <p style="margin-bottom: 20px;">It is advised that digital files (shapefile format) of geohazard maps be provided as long as a formal request (letter or email) is submitted to us, with the purpose of the use of data clearly stated. Upon provision of the file to the requesting party, the following conditions should be in our official response:</p>
                    <ul style="margin-bottom: 20px; font-weight: bold;">
                        <li style="margin-bottom: 10px;">acknowledge and attribute MGB as the data source.</li>
                        <li style="margin-bottom: 10px;">use the data for the purpose indicated in the request, and.</li>
                        <li style="margin-bottom: 10px;">not alter or modify the data in any way.</li>
                    </ul>

                    <div style="background-color: #f3f4f6; padding: 20px; border-radius: 6px; margin-bottom: 25px;">
                        <h2 style="margin: 0 0 15px 0; color: #1f2937; font-size: 18px;">Order Details</h2>
                        <p style="margin: 5px 0;"><strong>Order ID:</strong> #{order.id}</p>
                        <p style="margin: 5px 0;"><strong>Total Amount:</strong> ₱{order.order_total}</p>
                    </div>

                    <div style="background-color: #ecfdf5; border-left: 4px solid #15803d; padding: 15px; margin-bottom: 25px;">
                        <p style="margin: 0; color: #15803d;"><strong>✓ Success!</strong> Your files are attached to this email.</p>
                    </div>

                    <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 25px 0;">
                    
                    <div style="text-align: center; color: #6b7280; font-size: 14px;">
                        <p style="margin-bottom: 10px;">Need assistance?</p>
                        <p style="margin: 0;">
                            Contact us at <a href="mailto:region10@mgb.gov.ph" style="color: #15803d; text-decoration: none;">region10@mgb.gov.ph</a>
                        </p>
                    </div>
                </div>
            </div>
        </body>
        </html>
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