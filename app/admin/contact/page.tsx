'use client';

import SectionEditor from '../components/SectionEditor';
import { Calendar, Github, Linkedin, Twitter, Globe } from 'lucide-react';
import { DEFAULT_CONTACT } from '@/app/components/ContactSection';

type ContactContent = typeof DEFAULT_CONTACT;

// The form starts from what the page shows for a link that was never saved.
const defaultContact: ContactContent = { ...DEFAULT_CONTACT };

export default function ContactPage() {
  return (
    <SectionEditor<ContactContent>
      sectionKey="contact"
      title="Contact Section"
      description="Manage your contact information and social links."
      defaultContent={defaultContact}
      renderForm={(content, onChange) => (
        <div className="space-y-8">
          <p className="text-[13px] leading-relaxed text-[var(--muted)]">
            Empty a field to remove that link from the page. Without an email address, the page
            shows no email card and no message form.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
                <h3 className="text-sm font-bold text-[var(--text)] border-b border-[var(--line)] pb-2 flex items-center gap-2">
                    <Calendar size={16} /> Booking & Email
                </h3>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)]">Booking URL (YouCanBook.me)</label>
                    <input 
                        type="text" 
                        value={content.bookingUrl} 
                        onChange={(e) => onChange({ ...content, bookingUrl: e.target.value })}
                        className="studio-input"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)]">Email Address</label>
                    <input 
                        type="email" 
                        value={content.email} 
                        onChange={(e) => onChange({ ...content, email: e.target.value })}
                        className="studio-input"
                    />
                </div>
            </div>

            <div className="space-y-4">
                <h3 className="text-sm font-bold text-[var(--text)] border-b border-[var(--line)] pb-2 flex items-center gap-2">
                    <Globe size={16} /> Social Profiles
                </h3>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)] flex items-center gap-2"><Linkedin size={12} /> LinkedIn URL</label>
                    <input 
                        type="text" 
                        value={content.linkedin} 
                        onChange={(e) => onChange({ ...content, linkedin: e.target.value })}
                        className="studio-input"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)] flex items-center gap-2"><Github size={12} /> GitHub URL</label>
                    <input 
                        type="text" 
                        value={content.github} 
                        onChange={(e) => onChange({ ...content, github: e.target.value })}
                        className="studio-input"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)] flex items-center gap-2"><Twitter size={12} /> Twitter/X URL</label>
                    <input 
                        type="text" 
                        value={content.twitter} 
                        onChange={(e) => onChange({ ...content, twitter: e.target.value })}
                        className="studio-input"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-xs font-medium text-[var(--faint)] flex items-center gap-2"><Globe size={12} /> Website/Blog URL</label>
                    <input 
                        type="text" 
                        value={content.website} 
                        onChange={(e) => onChange({ ...content, website: e.target.value })}
                        className="studio-input"
                    />
                </div>
            </div>
          </div>
        </div>
      )}
    />
  );
}
