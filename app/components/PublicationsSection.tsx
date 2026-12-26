import { ListHeading, SectionHeading } from '@/components/layout/SectionFrame';
import Ledger from '@/components/public/Ledger';
import TextLink from '@/components/public/TextLink';
import type { BlogPost } from '@/lib/blog';
import { newestFirst } from '@/lib/dates';

interface Publication {
  title: string;
  publisher?: string;
  date?: string;
  year?: string;
  link?: string;
  doi?: string;
}

const defaultArticles: Publication[] = [
  {
    title: 'Deploying GPT-4o AI Chat app on Azure via Azure AI Services – a step-by-step guide',
    publisher: 'Microsoft Tech Community',
    date: '2024',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/deploying-gpt-4o-ai-chat-app-on-azure-via-azure-ai-services-%e2%80%93-a-step-by-step-gui/4179472'
  },
  {
    title: 'Vulnerability Assessment on Azure Container Registry with Microsoft Defender and Docker Scout',
    publisher: 'Microsoft Tech Community',
    date: '2024',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/vulnerability-assessment-on-azure-container-registry-with-microsoft-defender-and/4169136'
  },
  {
    title: 'Host and Deploy Images on Azure Container Registries (ACR) via App Service - A step-by-step guide',
    publisher: 'Microsoft Tech Community',
    date: '2024',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/host-and-deploy-images-on-azure-container-registries-acr-via-app-service---a-ste/4148105'
  },
  {
    title: 'Setting up Azure API on Postman and Azure CLI – Step-by-step guide',
    publisher: 'Microsoft Tech Community',
    date: '2024',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/setting-up-azure-api-on-postman-and-azure-cli-%E2%80%93-step-by-step-guide/4137250'
  },
  {
    title: 'Deploy Open Web UI on Azure VM via Docker: A Step-by-Step Guide with Custom Domain Setup',
    publisher: 'Microsoft Tech Community',
    date: '2025',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/deploy-open-web-ui-on-azure-vm-via-docker-a-step-by-step-guide-with-custom-domai/4387717'
  },
  {
    title: 'Step-by-step: Integrate Ollama Web UI to use Azure Open AI API with LiteLLM Proxy',
    publisher: 'Microsoft Tech Community',
    date: '2025',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/step-by-step-integrate-ollama-web-ui-to-use-azure-open-ai-api-with-litellm-proxy/4386612'
  },
  {
    title: 'Power Up Your Open WebUI with Azure AI Speech: Quick STT & TTS Integration',
    publisher: 'Microsoft Tech Community',
    date: '2025',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/power-up-your-open-webui-with-azure-ai-speech-quick-stt--tts-integration/4412985'
  },
  {
    title: 'Configure Embedding Models on Azure AI Foundry with Open Web UI',
    publisher: 'Microsoft Tech Community',
    date: '2025',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/configure-embedding-models-on-azure-ai-foundry-with-open-web-ui/4420304'
  },
  {
    title: 'Create Stunning AI Videos with Sora on Azure AI Foundry!',
    publisher: 'Microsoft Tech Community',
    date: '2025',
    link: 'https://techcommunity.microsoft.com/blog/educatordeveloperblog/create-stunning-ai-videos-with-sora-on-azure-ai-foundry/4426442'
  }
];

const defaultJournals: Publication[] = [
  {
    title: 'LoRa Network-Based Wearable Tracker - A Preliminary Work',
    publisher: 'IEEE',
    date: '2022',
    link: 'https://ieeexplore.ieee.org/document/10033340',
    doi: '10.1109/IVIT55443.2022.10033340'
  },
  {
    title: 'Automated Aquaponics Systems to Support Sustainable Development Goals',
    publisher: 'SpringerLink',
    date: '2024',
    link: 'https://link.springer.com/chapter/10.1007/978-3-031-67437-2_11',
    doi: '10.1007/978-3-031-67437-2_11'
  }
];

const heading = ({ title, link }: Publication) => (
  <p className="max-w-[60ch] text-pretty font-semibold text-ink [overflow-wrap:anywhere]">
    {link ? <TextLink href={link}>{title}</TextLink> : title}
  </p>
);

const source = ({ publisher, doi }: Publication) =>
  (publisher || doi) && (
    <p className="mt-0.5 text-note text-muted [overflow-wrap:anywhere] lg:mt-0">
      {[publisher, doi && `DOI ${doi}`].filter(Boolean).join(', ')}
    </p>
  );

const articleRow = (item: Publication) => ({ when: item.date || item.year, body: heading(item), aside: source(item) });

const paperRow = (item: Publication) => ({
  when: item.date || item.year,
  body: (
    <>
      {heading(item)}
      {source(item)}
    </>
  ),
});

const postMonth = (date: string) =>
  Number.isNaN(Date.parse(date))
    ? ''
    : new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(date));

export default function PublicationsSection({ content, posts = [] }: { content?: any; posts?: BlogPost[] }) {
  const articles = newestFirst<Publication>(content?.articles ?? defaultArticles);
  const journals = newestFirst<Publication>(content?.journals ?? defaultJournals);
  const latest = posts.slice(0, content?.blog?.maxPosts || 6);
  const showCategories = content?.blog?.showCategories !== false;

  return (
    <section id="publications" className="river py-12 sm:py-16">
      <SectionHeading
        title={content?.title || 'Publications & Thought Leadership'}
        standfirst={
          content?.description || 'Sharing knowledge through technical articles, academic research, and blog posts.'
        }
      />

      {articles.length > 0 && <Ledger items={articles.map(articleRow)} visible={5} noun="articles" />}

      <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-2">
        {journals.length > 0 && (
          <div>
            <ListHeading>Research papers</ListHeading>
            <Ledger items={journals.map(paperRow)} visible={5} noun="papers" narrow />
          </div>
        )}
        {latest.length > 0 && (
          <div>
            <ListHeading>From the blog</ListHeading>
            <Ledger
              narrow
              visible={3}
              noun="posts"
              items={latest.map((post) => ({
                when: postMonth(post.pubDate),
                body: (
                  <>
                    <p className="text-pretty font-semibold text-ink [overflow-wrap:anywhere]">
                      <TextLink href={post.link}>{post.title}</TextLink>
                    </p>
                    {showCategories && post.categories.length > 0 && (
                      <p className="mt-0.5 text-note text-muted">{post.categories.slice(0, 3).join(', ')}</p>
                    )}
                  </>
                ),
              }))}
            />
          </div>
        )}
      </div>
    </section>
  );
}
