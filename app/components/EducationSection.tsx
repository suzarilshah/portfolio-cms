import { SectionHeading } from '@/components/layout/SectionFrame';
import Ledger from '@/components/public/Ledger';

const education = [
  {
    degree: 'Master of Information Technology',
    institution: 'Universiti Kuala Lumpur (UniKL)',
    period: '2023 - 2025',
    specialization: 'Smart Agriculture & AI',
    details: 'Research on Automated Aquaponics Systems using Azure AI'
  },
  {
    degree: 'Bachelor of Computer Engineering Technology (Networking Systems)',
    institution: 'Universiti Kuala Lumpur (UniKL)',
    period: '2018 - 2022',
    specialization: 'Networking & Systems',
    details: 'First Class Honours'
  },
  {
    degree: 'Foundation in Science and Technology',
    institution: 'Universiti Kuala Lumpur (UniKL)',
    period: '2017 - 2018',
    specialization: 'Computer Science Fundamentals',
    details: "Dean's List"
  }
];

export default function EducationSection({ content }: { content?: any }) {
  return (
    <section id="education" className="river py-12 sm:py-16">
      <SectionHeading
        title={content?.title || 'Academic Foundation'}
        standfirst={
          content?.subtitle ||
          'Theoretical computer science and practical engineering, with research as a pillar rather than an afterthought.'
        }
      />
      <Ledger
        noun="degrees"
        items={(content?.items || education).map((item: any) => ({
          when: item.period || item.year,
          body: (
            <>
              <h3 className="max-w-[45ch] text-pretty text-heading font-bold text-ink">{item.degree}</h3>
              <p className="mt-0.5 font-semibold text-ink">{item.institution || item.school}</p>
              {item.specialization && <p className="mt-1 text-pretty">{item.specialization}</p>}
              {(item.details || item.description) && (
                <p className="max-w-[65ch] text-pretty text-muted">{item.details || item.description}</p>
              )}
            </>
          ),
        }))}
      />
    </section>
  );
}
