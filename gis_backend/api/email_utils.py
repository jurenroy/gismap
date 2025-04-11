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

def send_request_status_email(user_email, request_form_id, request_form_transaction_type, request_form_index_code, status, remarks=None):
    """
    Send an email notification about request form status change.
    """
    try:
        logger.info(f"Starting email send process for request {request_form_id}")
        logger.info(f"Email details - To: {user_email}, Status: {status}")
        logger.info(f"Email settings: HOST={settings.EMAIL_HOST}, PORT={settings.EMAIL_PORT}, USER={settings.EMAIL_HOST_USER}")
        
        # First, test SMTP connection
        try:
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
        
        # Create the email content
        if status.lower() == 'approved':
            message = f"""
            Your Request Form for {request_form_transaction_type} with an Index Code {request_form_index_code} has been APPROVED.
            
            You can now proceed with the next steps in the process.
            
            If you have any questions, please contact our support team.
            
            Mines and Geosciences Bureau Region X
            region10@mgb.gov.ph
            (088) 856-2110 / (088) 856-1331
            
            Best regards,
            DENR-MGB System
            """
        elif status.lower() == 'rejected':
            message = f"""
            Your Request Form for {request_form_transaction_type} with an Index Code {request_form_index_code} has been REJECTED.
            
            Reason for rejection: {remarks if remarks else 'No specific reason provided'}
            
            If you have any questions, please contact our support team.
            
            Mines and Geosciences Bureau Region X
            region10@mgb.gov.ph
            (088) 856-2110 / (088) 856-1331
            
            Best regards,
            DENR-MGB System
            """
        else:
            message = f"""
            The status of your Request Form for {request_form_transaction_type} with an Index Code {request_form_index_code} has been updated to: {status.title()}
            
            Please check your dashboard for more details.
            
            If you have any questions, please contact our support team.
            
            Mines and Geosciences Bureau Region X
            region10@mgb.gov.ph
            (088) 856-2110 / (088) 856-1331
            
            Best regards,
            DENR-MGB System
            """

        logger.info(f"Attempting to send email:")
        logger.info(f"Subject: {subject}")
        logger.info(f"From: {settings.DEFAULT_FROM_EMAIL}")
        logger.info(f"To: {user_email}")
        logger.info(f"Message: {message}")

        # Send the email using the same settings as test_email
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user_email],
            fail_silently=False
        )
        
        logger.info("Email sent successfully")
        return True
        
    except Exception as e:
        logger.error(f"Failed to send email: {str(e)}", exc_info=True)
        return False
