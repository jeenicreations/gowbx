import React from 'react';
import { Phone, MessageSquare, MessageCircle, Mail } from 'lucide-react';
import { toWhatsAppUrl } from '../utils/format';

interface ContactIconsProps {
  phone: string;
  whatsapp?: string;
  email?: string;
  name?: string;
}

export const ContactIcons: React.FC<ContactIconsProps> = ({ phone, whatsapp, email, name }) => {
  const cleanPhone = phone.replace(/\s+/g, '');
  const waNum = whatsapp || phone;
  return (
    <div className="contact-icons" aria-label={`Contact ${name || 'staff'}`}>
      <a
        className="contact-icon-btn phone"
        href={`tel:${cleanPhone}`}
        title="Call"
        aria-label="Call"
      >
        <Phone size={15} />
      </a>
      <a
        className="contact-icon-btn sms"
        href={`sms:${cleanPhone}`}
        title="SMS"
        aria-label="SMS"
      >
        <MessageSquare size={15} />
      </a>
      <a
        className="contact-icon-btn wa"
        href={toWhatsAppUrl(waNum)}
        target="_blank"
        rel="noopener noreferrer"
        title="WhatsApp"
        aria-label="WhatsApp"
      >
        <MessageCircle size={15} />
      </a>
      {email ? (
        <a
          className="contact-icon-btn mail"
          href={`mailto:${email}`}
          title="Email"
          aria-label="Email"
        >
          <Mail size={15} />
        </a>
      ) : null}
    </div>
  );
};
