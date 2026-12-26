import { ListHeading, SectionHeading } from '@/components/layout/SectionFrame';
import Ledger from '@/components/public/Ledger';
import TextLink from '@/components/public/TextLink';
import { isOver } from '@/lib/dates';
import { SESSIONIZE_PROFILE, type SpeakerSession } from '@/lib/sessionize';

type CommunityEvent = {
  id: number;
  title: string;
  date: string;
  role: string;
  topic: string;
  venue: string;
  link?: string;
  type: 'upcoming' | 'recent';
};

const communityEvents: CommunityEvent[] = [
  {
    id: 9,
    title: 'E2 (Educator Exchange) Sabah',
    date: 'November 2025',
    role: 'Speaker & Organizer',
    topic: 'Agritech and AI in Education',
    venue: 'Royale Borneo Hotel Tawau',
    link: 'https://www.e2sabah.com/',
    type: 'upcoming'
  },
  {
    id: 8,
    title: 'aMP KL 2025 Thriving Through Tech: Innovation, Security & AI',
    date: 'October 2025',
    role: 'Speaker',
    topic: 'Generate Video with AI with Azure Sora 2 model',
    venue: 'Microsoft Malaysia Office',
    link: 'https://ampkl.com/2025',
    type: 'upcoming'
  },
  {
    id: 7,
    title: 'Microsoft Global AI 2025 Malaysia',
    date: 'April 2025',
    role: 'Speaker',
    topic: 'Creating your own ChatGPT using Azure AI Foundry and Open Web UI',
    venue: 'Microsoft Malaysia',
    link: 'https://globalai.community/bootcamp/malaysia-kuala-lumpur/',
    type: 'upcoming'
  },
  {
    id: 6,
    title: 'Let’s get technical - Regression Model Values Forecasting',
    date: 'June 2024',
    role: 'Speaker',
    topic: 'Regression Model Values Forecasting using Azure Machine Learning',
    venue: 'Online',
    link: 'https://developer.microsoft.com/en-us/reactor/events/22587/',
    type: 'recent'
  },
  {
    id: 5,
    title: 'Microsoft MEET & GREET - Elevate your career in tech',
    date: 'June 2024',
    role: 'Speaker',
    topic: 'Career / Experience Sharing in the IT industry',
    venue: 'Microsoft Malaysia Office',
    link: 'https://developer.microsoft.com/en-us/reactor/events/22794/',
    type: 'recent'
  },
  {
    id: 4,
    title: 'Microsoft AI Developer tools and Azure Symposium',
    date: 'May 2024',
    role: 'Organizer',
    topic: 'Keynote Speaker - event organizer',
    venue: 'Microsoft Malaysia Office',
    link: 'https://developer.microsoft.com/en-us/reactor/events/22814/',
    type: 'recent'
  },
  {
    id: 3,
    title: 'Microsoft MEET & GREET - Empowering the next generation',
    date: 'March 2024',
    role: 'Speaker',
    topic: 'Introduction to Azure Open AI Services',
    venue: 'Microsoft Malaysia Office',
    link: 'https://developer.microsoft.com/en-us/reactor/events/22181/',
    type: 'recent'
  },
  {
    id: 2,
    title: 'The Power of Artificial Intelligence in real world',
    date: 'March 2024',
    role: 'Speaker & Organizer',
    topic: 'Introduction to Microsoft Learn Student Ambassadors program',
    venue: 'UniKL MIIT',
    type: 'recent'
  },
  {
    id: 1,
    title: 'Microsoft Global AI 2024 Malaysia',
    date: 'March 2024',
    role: 'Speaker & Organizer',
    topic: 'Deep dive into Azure OpenAI services',
    venue: 'Microsoft Malaysia Office',
    link: 'https://globalai.community/bootcamp/malaysia-kuala-lumpur/',
    type: 'recent'
  }
];

const mlsaInvolvements = [
  { title: 'Student Ambassadors Cloud Skills Challenge: Azure AI Fundamentals', date: 'April 2024', link: 'https://learn.microsoft.com/en-gb/training/challenges?id=99c290a1-3310-4751-adb4-a08c6bbdc94e&WT.mc_id=cloudskillschallenge_99c290a1-3310-4751-adb4-a08c6bbdc94e&wt.mc_id=studentamb_58170', type: 'challenge' },
  { title: 'Azure onboarding collection contributor on Postman', date: 'November 2023', link: 'https://www.postman.com/devrel/workspace/cloud-onboarding-collections/collection/13191452-4c08a2b9-ed49-435e-824e-3981c7439a5e', type: 'content' },
  { title: 'Microsoft Reactor Azure OpenAI video creator', date: 'August 2023', link: 'https://www.youtube.com/watch?v=YKTswlRENeQ&t=5s', type: 'video' },
  { title: 'Microsoft Student Trainer (AZ-900)', date: 'August 2023', link: 'https://www.credly.com/badges/22860ff8-d68d-4471-9922-f1f2a6cd1668/public_url', type: 'badge' },
  { title: 'Imagine Cup Junior Judge', date: 'May 2023', link: 'https://www.linkedin.com/posts/suzarilshah_certificate-of-appreciation-2023-imagine-activity-7110724980669087746-JxCx?utm_source=share&utm_medium=member_desktop', type: 'judge' },
  { title: 'MLSA Cloud Skills Challenge Event Host', link: 'https://www.credly.com/badges/e2a37749-c005-4b4e-aebb-06dbf5d9c407/public_url', type: 'badge' },
  { title: 'Microsoft Learn Student Ambassadors Mentor', date: 'January 2023', link: 'https://www.credly.com/badges/01f1b153-9b7c-4ac4-93c3-8eefb74da95a/public_url', type: 'badge' },
  { title: 'Cyber-Security Architect track exam Challenge', date: 'December 2022', link: 'https://learn.microsoft.com/en-gb/training/challenges?id=b53153ff-7cc6-4a9e-ab46-3c289233bf10&wt.mc_id=studentamb_58170', type: 'challenge' },
  { title: 'Imagine Cup Mentor - e-Drishti', date: 'December 2022', link: 'https://www.credly.com/badges/36c1b4e9-81ea-4b4a-8345-437e58c2b269/public_url', type: 'badge' },
  { title: 'Microsoft Ignite After Party Host', date: 'November 2022', link: 'https://www.credly.com/badges/d7499cd8-a267-4062-9f46-f244ac06367f/public_url', type: 'badge' }
];

const pastEvents = [
  { title: 'Azure Fundamentals & Microsoft for Startup Founders Hub Introductions', date: 'June 2024' },
  { title: 'Benefits of Microsoft Certifications to Students and Professionals', date: 'June 2023' },
  { title: 'Build Applications in Minutes with Power Apps', date: 'December 2022' },
  { title: 'Microsoft Ignite After Party @ UniKL', date: 'November 2022' },
  { title: 'Getting Started with Development Containers in VS Code', date: 'September 2022' },
  { title: 'Azure Fundamentals (AZ-900)', date: 'March 2022' },
  { title: 'Managing Security with Microsoft 365', date: 'February 2022' },
  { title: 'Building a Simple Chatbot with Virtual Power Agent', date: 'October 2021' },
  { title: 'Event Hosting and Management for MLSA UniKL', date: 'October 2021' },
  { title: 'Building & Hosting Website on Github & Microsoft Azure', date: 'February 2021' },
  { title: 'Microsoft Learn Student Ambassadors Q&A', date: 'December 2020' },
  { title: 'Breaking the Ice with Student Ambassadors', date: 'November 2020' },
  { title: 'Introduction to Cloud - Azure Fundamentals', date: 'October 2020' }
];

interface Involvement {
  title: string;
  date?: string;
  link?: string;
}

/** A line of a short list: what it was, and a link when there is one. */
const involvementRow = ({ title, date, link }: Involvement) => ({
  when: date,
  body: (
    <p className="text-pretty text-ink [overflow-wrap:anywhere]">
      {link ? <TextLink href={link}>{title}</TextLink> : title}
    </p>
  ),
});

export default function CommunitySection({
  content,
  sessions = [],
  today,
}: {
  content?: any;
  sessions?: SpeakerSession[];
  /** When the server built the page, so the browser does not decide differently. */
  today?: string;
}) {
  const events: CommunityEvent[] = content?.communityEvents || communityEvents;
  const ambassador: Involvement[] = content?.mlsaInvolvements || mlsaInvolvements;
  const past: Involvement[] = content?.pastEvents || pastEvents;
  const now = today ? new Date(today) : undefined;

  return (
    <section id="community" className="river py-12 sm:py-16">
      <SectionHeading
        title={content?.title || 'Community & Speaking'}
        standfirst={
          content?.subtitle || 'Mentorship, speaking and community leadership across the regional tech ecosystem.'
        }
      />

      {events.length > 0 && (
        <Ledger
          noun="events"
          visible={5}
          items={events.map(({ title, date, role, topic, venue, link, type }) => {
            const part = [role, venue].filter(Boolean).join(', ');
            return {
              when: date,
              body: (
                <>
                  <h3 className="max-w-[60ch] text-pretty font-semibold text-ink [overflow-wrap:anywhere]">
                    {link ? <TextLink href={link}>{title}</TextLink> : title}
                    {/* The CMS keeps the word "upcoming" until someone changes it. */}
                    {type === 'upcoming' && !isOver(date, now) && (
                      <span className="ml-2 inline-block rounded-full bg-accent-soft px-2.5 text-note font-semibold text-accent">
                        Upcoming
                      </span>
                    )}
                  </h3>
                  {topic && <p className="mt-0.5 max-w-[65ch] text-pretty">{topic}</p>}
                </>
              ),
              aside: part && <p className="text-note text-muted">{part}</p>,
            };
          })}
        />
      )}

      {sessions.length > 0 && (
        <div className="mt-14">
          <ListHeading>Talks I can give</ListHeading>
          <ul className="grid gap-x-16 gap-y-2 lg:grid-cols-2">
            {sessions.map((session) => (
              <li key={session.link} className="text-pretty text-ink">
                <TextLink href={session.link}>{session.title}</TextLink>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-note">
            <TextLink href={SESSIONIZE_PROFILE}>Speaker profile on Sessionize</TextLink>
          </p>
        </div>
      )}

      {(past.length > 0 || ambassador.length > 0) && (
        <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-2">
          {past.length > 0 && (
            <div>
              <ListHeading>Earlier talks</ListHeading>
              <Ledger items={past.map(involvementRow)} visible={4} noun="talks" narrow />
            </div>
          )}
          {ambassador.length > 0 && (
            <div>
              <ListHeading>Microsoft Learn Student Ambassadors</ListHeading>
              <Ledger items={ambassador.map(involvementRow)} visible={4} noun="activities" narrow />
            </div>
          )}
        </div>
      )}
    </section>
  );
}
