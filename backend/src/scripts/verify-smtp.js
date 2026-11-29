import { env } from "../config/environment.js";
import { emailService } from "../services/email.service.js";

if (!env.smtpConfigured) {
  console.error("SMTP is not configured. Set the backend SMTP variables before running this check.");
  process.exitCode = 1;
} else if (await emailService.verifySmtp()) {
  console.info("SMTP connection verified. No email was sent.");
} else {
  console.error("SMTP connection could not be verified. Check the server configuration.");
  process.exitCode = 1;
}
