from django.core.mail import send_mail
from django.conf import settings
from django.template.loader import render_to_string
from django.utils.html import strip_tags
import logging
import traceback
import smtplib
from email.mime.text import MIMEText
import socket

logger = logging.getLogger(__name__)

def send_new_request_notification_to_admin(admin_email, request_form_id, request_form_transaction_type, request_form_index_code, user_name, user_email):
    """
    Send an email notification to admin when a new request is submitted.
    """
    # First, test SMTP connection
    try:
        logger.info(f"Starting admin notification email for request {request_form_id}")
        logger.info(f"Email details - To: {admin_email}")
        logger.info(f"Email settings: HOST={settings.EMAIL_HOST}, PORT={settings.EMAIL_PORT}, USER={settings.EMAIL_HOST_USER}")
        
        logger.info("Testing SMTP connection...")
        smtp = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
        smtp.ehlo()
        smtp.starttls()
        logger.info("TLS started successfully")
        smtp.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
        logger.info("SMTP login successful")
        smtp.quit()
        logger.info("SMTP connection test successful")
    except Exception as e:
        logger.error(f"SMTP connection test failed: {str(e)}")
        return False

    subject = f'New Request Form Submitted: {request_form_transaction_type}'
    
    try:
        # Create email content
        message = f"""
        <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
            <div style="background-color: #e0f2fe; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                <h2 style="color: #0369a1; font-size: 24px; font-weight: 600; margin: 0;">New Request Submitted</h2>
            </div>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                A new request form has been submitted and requires your attention.
            </p>
            
            <div style="background-color: #e0f2fe; border-left: 4px solid #0369a1; padding: 16px; margin: 0 0 24px; border-radius: 6px;">
                <p style="margin: 0 0 8px; color: #0369a1;">
                    <span style="font-weight: 600;">Request Details:</span>
                </p>
                <p style="margin: 0 0 4px; color: #374151;">
                    <span style="font-weight: 600;">Transaction Type:</span> {request_form_transaction_type}
                </p>
                <p style="margin: 0 0 4px; color: #374151;">
                    <span style="font-weight: 600;">Index Code:</span> {request_form_index_code}
                </p>
                <p style="margin: 0 0 4px; color: #374151;">
                    <span style="font-weight: 600;">Submitted By:</span> {user_name}
                </p>
                <p style="margin: 0; color: #374151;">
                    <span style="font-weight: 600;">User Email:</span> {user_email}
                </p>
            </div>
            
            <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 24px;">
                Please log in to the admin dashboard to review and process this request.
            </p>
            
            <div style="text-align: center; margin: 30px 0;">
                <a href="http://{settings.DJOSER['DOMAIN']}/superadmin/homepage" style="display: inline-block; padding: 14px 30px; background-color: #0369a1; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; transition: background-color 0.3s ease;">
                    View Request
                </a>
            </div>
            
            <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
            
            <div style="margin: 24px 0 0; text-align: left;">
                <p style="color: #374151; font-size: 16px; margin: 0;">
                    <span style="font-weight: 600;">Best regards,</span><br>
                    <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                </p>
            </div>
        </div>
        """

        logger.info(f"Attempting to send admin notification email:")
        logger.info(f"Subject: {subject}")
        logger.info(f"From: {settings.DEFAULT_FROM_EMAIL}")
        logger.info(f"To: {admin_email}")
        
        # Send the email
        send_mail(
            subject=subject,
            message=strip_tags(message),  # Plain text fallback
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[admin_email],
            html_message=message
        )
        
        logger.info("Admin notification email sent successfully")
        return True
    except Exception as e:
        logger.error(f"Failed to send admin notification email: {str(e)}", exc_info=True)
        return False

def send_request_status_email(user_email, request_form_id, request_form_transaction_type, request_form_index_code, status, remarks=None):
    """
    Send an email notification about request form status change.
    """
    # First, test SMTP connection
    try:
        logger.info(f"Starting email send process for request {request_form_id}")
        logger.info(f"Email details - To: {user_email}, Status: {status}")
        logger.info(f"Email settings: HOST={settings.EMAIL_HOST}, PORT={settings.EMAIL_PORT}, USER={settings.EMAIL_HOST_USER}")
        
        logger.info("Testing SMTP connection...")
        smtp = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
        smtp.ehlo()
        smtp.starttls()
        logger.info("TLS started successfully")
        smtp.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
        logger.info("SMTP login successful")
        smtp.quit()
        logger.info("SMTP connection test successful")
    except Exception as e:
        logger.error(f"SMTP connection test failed: {str(e)}")
        return False

    subject = f'Request Form for {request_form_transaction_type} Status Update'
    
    try:
        # Create email content based on status
        if status.lower() == 'approved':
            message = f"""
            <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
                <div style="background-color: #f0fdf4; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                    <h2 style="color: #15803d; font-size: 24px; font-weight: 600; margin: 0;">Request Approved ✓</h2>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                    Your Request Form for <span style="font-weight: 600;">{request_form_transaction_type}</span> with an Index Code <span style="font-weight: 600;">{request_form_index_code}</span> has been <span style="color: #15803d; font-weight: 600;">APPROVED</span>.
                </p>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 24px;">
                    You can now download your file from the website or proceed to the DENR - MGB X Office for your hard copy.
                </p>
                
                <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
                
                <div style="background-color: #f8fafc; padding: 20px; border-radius: 6px;">
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Need assistance?</p>
                    <p style="color: #6b7280; margin: 0 0 16px;">If you have any questions, please contact our support team.</p>
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Mines and Geosciences Bureau Region X</p>
                    <p style="margin: 0 0 4px;"><a href="mailto:region10@mgb.gov.ph" style="color: #2563eb; text-decoration: none;">region10@mgb.gov.ph</a></p>
                    <p style="color: #6b7280; margin: 0;">(088) 856-2110 / (088) 856-1331</p>
                </div>
                
                <div style="margin: 24px 0 0; text-align: left;">
                    <p style="color: #374151; font-size: 16px; margin: 0;">
                        <span style="font-weight: 600;">Best regards,</span><br>
                        <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                    </p>
                </div>
            </div>
            """
        elif status.lower() == 'rejected':
            message = f"""
            <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
                <div style="background-color: #fef2f2; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                    <h2 style="color: #b91c1c; font-size: 24px; font-weight: 600; margin: 0;">Request Disapproved</h2>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                    Your Request Form for <span style="font-weight: 600;">{request_form_transaction_type}</span> with an Index Code <span style="font-weight: 600;">{request_form_index_code}</span> has been <span style="color: #b91c1c; font-weight: 600;">DISAPPROVED</span>.
                </p>
                
                <div style="background-color: #fef2f2; border-left: 4px solid #b91c1c; padding: 16px; margin: 0 0 24px; border-radius: 6px;">
                    <p style="margin: 0; color: #374151;">
                        <span style="font-weight: 600;">Reason for disapproval:</span><br>
                        <span style="color: #6b7280;">{remarks if remarks else 'No specific reason provided'}</span>
                    </p>
                </div>
                
                <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
                
                <div style="background-color: #f8fafc; padding: 20px; border-radius: 6px;">
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Need assistance?</p>
                    <p style="color: #6b7280; margin: 0 0 16px;">If you have any questions, please contact our support team.</p>
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Mines and Geosciences Bureau Region X</p>
                    <p style="margin: 0 0 4px;"><a href="mailto:region10@mgb.gov.ph" style="color: #2563eb; text-decoration: none;">region10@mgb.gov.ph</a></p>
                    <p style="color: #6b7280; margin: 0;">(088) 856-2110 / (088) 856-1331</p>
                </div>
                
                <div style="margin: 24px 0 0; text-align: left;">
                    <p style="color: #374151; font-size: 16px; margin: 0;">
                        <span style="font-weight: 600;">Best regards,</span><br>
                        <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                    </p>
                </div>
            </div>
            """
        elif status.lower() == 'reassigned':
            # Parse the remarks which should contain both previous and new staff names
            staff_names = remarks.split('|') if '|' in remarks else ['Unknown', remarks]
            previous_staff = staff_names[0]
            new_staff = staff_names[1]
            
            message = f"""
            <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
                <div style="background-color: #fef3c7; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                    <h2 style="color: #92400e; font-size: 24px; font-weight: 600; margin: 0;">Request Reassigned</h2>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                    Your Request Form for <span style="font-weight: 600;">{request_form_transaction_type}</span> with an Index Code <span style="font-weight: 600;">{request_form_index_code}</span> has been <span style="color: #92400e; font-weight: 600;">reassigned</span> to a different staff member.
                </p>
                
                <div style="background-color: #fef3c7; border-left: 4px solid #92400e; padding: 16px; margin: 0 0 24px; border-radius: 6px;">
                    <p style="margin: 0; color: #92400e;">
                        <span style="font-weight: 600;">Previously Assigned To:</span> {previous_staff}
                    </p>
                    <p style="margin: 8px 0 0; color: #92400e;">
                        <span style="font-weight: 600;">Now Assigned To:</span> {new_staff}
                    </p>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 24px;">
                    Your request will continue to be processed by the newly assigned staff member.
                </p>
                
                <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
                
                <div style="background-color: #f8fafc; padding: 20px; border-radius: 6px;">
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Need assistance?</p>
                    <p style="color: #6b7280; margin: 0 0 16px;">If you have any questions, please contact our support team.</p>
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Mines and Geosciences Bureau Region X</p>
                    <p style="margin: 0 0 4px;"><a href="mailto:region10@mgb.gov.ph" style="color: #2563eb; text-decoration: none;">region10@mgb.gov.ph</a></p>
                    <p style="color: #6b7280; margin: 0;">(088) 856-2110 / (088) 856-1331</p>
                </div>
                
                <div style="margin: 24px 0 0; text-align: left;">
                    <p style="color: #374151; font-size: 16px; margin: 0;">
                        <span style="font-weight: 600;">Best regards,</span><br>
                        <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                    </p>
                </div>
            </div>
            """
        elif status.lower() == 'on_review':
            message = f"""
            <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
                <div style="background-color: #dbeafe; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                    <h2 style="color: #1e40af; font-size: 24px; font-weight: 600; margin: 0;">Under Review</h2>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                    The status of your Request Form for <span style="font-weight: 600;">{request_form_transaction_type}</span> with an Index Code <span style="font-weight: 600;">{request_form_index_code}</span> has been updated to: <span style="color: #1e40af; font-weight: 600;">On Review</span>
                </p>
                
                <div style="background-color: #dbeafe; border-left: 4px solid #1e40af; padding: 16px; margin: 0 0 24px; border-radius: 6px;">
                    <p style="margin: 0; color: #1e40af;">
                        <span style="font-weight: 600;">Assigned To:</span> {remarks}
                    </p>
                </div>
                
                <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
                
                <div style="background-color: #f8fafc; padding: 20px; border-radius: 6px;">
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Need assistance?</p>
                    <p style="color: #6b7280; margin: 0 0 16px;">If you have any questions, please contact our support team.</p>
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Mines and Geosciences Bureau Region X</p>
                    <p style="margin: 0 0 4px;"><a href="mailto:region10@mgb.gov.ph" style="color: #2563eb; text-decoration: none;">region10@mgb.gov.ph</a></p>
                    <p style="color: #6b7280; margin: 0;">(088) 856-2110 / (088) 856-1331</p>
                </div>
                
                <div style="margin: 24px 0 0; text-align: left;">
                    <p style="color: #374151; font-size: 16px; margin: 0;">
                        <span style="font-weight: 600;">Best regards,</span><br>
                        <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                    </p>
                </div>
            </div>
            """
        else:
            message = f"""
            <div style="font-family: 'Inter', system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1);">
                <div style="background-color: #eff6ff; padding: 16px; border-radius: 6px; margin-bottom: 24px;">
                    <h2 style="color: #1e40af; font-size: 24px; font-weight: 600; margin: 0;">Status Update</h2>
                </div>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 16px;">
                    The status of your Request Form for <span style="font-weight: 600;">{request_form_transaction_type}</span> with an Index Code <span style="font-weight: 600;">{request_form_index_code}</span> has been updated to: <span style="color: #1e40af; font-weight: 600;">{status.title()}</span>
                </p>
                
                <p style="color: #374151; font-size: 16px; line-height: 1.5; margin: 0 0 24px;">
                    Please check your dashboard for more details.
                </p>
                
                <div style="height: 1px; background-color: #e5e7eb; margin: 24px 0;"></div>
                
                <div style="background-color: #f8fafc; padding: 20px; border-radius: 6px;">
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Need assistance?</p>
                    <p style="color: #6b7280; margin: 0 0 16px;">If you have any questions, please contact our support team.</p>
                    <p style="font-weight: 600; color: #374151; margin: 0 0 8px;">Mines and Geosciences Bureau Region X</p>
                    <p style="margin: 0 0 4px;"><a href="mailto:region10@mgb.gov.ph" style="color: #2563eb; text-decoration: none;">region10@mgb.gov.ph</a></p>
                    <p style="color: #6b7280; margin: 0;">(088) 856-2110 / (088) 856-1331</p>
                </div>
                
                <div style="margin: 24px 0 0; text-align: left;">
                    <p style="color: #374151; font-size: 16px; margin: 0;">
                        <span style="font-weight: 600;">Best regards,</span><br>
                        <span style="font-weight: 700; font-size: 18px; color: #1f2937;">DENR-MGB X GeoHub</span>
                    </p>
                </div>
            </div>
            """

        logger.info(f"Attempting to send email:")
        logger.info(f"Subject: {subject}")
        logger.info(f"From: {settings.DEFAULT_FROM_EMAIL}")
        logger.info(f"To: {user_email}")
        logger.info(f"Message: {message}")
        
        # Send the email
        send_mail(
            subject=subject,
            message=strip_tags(message),  # Plain text fallback
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user_email],
            html_message=message
        )
        
        logger.info("Email sent successfully")
        return True
    except Exception as e:
        logger.error(f"Failed to send email: {str(e)}", exc_info=True)
        return False

