/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Story {
  title?: string
  dek?: string | null
  url?: string
}

interface Props {
  subject?: string
  preheader?: string | null
  heading?: string | null
  intro?: string | null
  stories?: Story[]
  manageUrl?: string
  unsubscribeUrl?: string
  siteUrl?: string
  isTest?: boolean
}

const NewsCampaignEmail = ({
  subject = 'DesiHerald News',
  preheader,
  heading,
  intro,
  stories = [],
  manageUrl = 'https://desiherald.lovable.app/news/preferences',
  unsubscribeUrl = 'https://desiherald.lovable.app/news/unsubscribe',
  siteUrl = 'https://desiherald.lovable.app',
  isTest = false,
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>{preheader || subject}</Preview>
    <Body style={main}>
      <Container style={container}>
        {isTest && <Text style={testFlag}>Test send — not delivered to subscribers</Text>}
        <Text style={brand}>DesiHerald News</Text>
        <Heading style={h1}>{heading || subject}</Heading>
        {intro ? <Text style={text}>{intro}</Text> : null}

        {stories.map((s, i) => (
          <Section key={i} style={story}>
            <Link href={s.url} style={storyTitle}>
              {s.title}
            </Link>
            {s.dek ? <Text style={storyDek}>{s.dek}</Text> : null}
          </Section>
        ))}

        <Hr style={hr} />
        <Text style={footer}>
          You are receiving this because you confirmed a subscription to
          DesiHerald News.
          <br />
          <Link href={manageUrl} style={link}>
            Manage your preferences
          </Link>
          {'  ·  '}
          <Link href={unsubscribeUrl} style={link}>
            Unsubscribe
          </Link>
          {'  ·  '}
          <Link href={`${siteUrl}/news`} style={link}>
            DesiHerald News
          </Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: NewsCampaignEmail,
  subject: (data: Record<string, any>) => data?.subject || 'DesiHerald News',
  displayName: 'News — newsletter campaign',
  previewData: {
    subject: 'This week in South Asian America',
    heading: 'This week in South Asian America',
    intro: 'The reporting our newsroom published this week.',
    stories: [{ title: 'Example story', dek: 'A short summary.', url: 'https://desiherald.lovable.app/news' }],
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
}
const container = { padding: '32px 28px', maxWidth: '620px', border: '1px solid #e2e5ec', borderRadius: '14px' }
const testFlag = {
  fontSize: '11px',
  fontWeight: 'bold' as const,
  textTransform: 'uppercase' as const,
  color: '#8b5cf6',
  margin: '0 0 12px',
}
const brand = {
  fontSize: '14px',
  fontWeight: 'bold' as const,
  color: 'hsl(22, 95%, 54%)',
  letterSpacing: '0.04em',
  textTransform: 'uppercase' as const,
  margin: '0 0 14px',
}
const h1 = { fontSize: '23px', fontWeight: 'bold' as const, color: 'hsl(222, 45%, 11%)', margin: '0 0 14px' }
const text = { fontSize: '14px', color: 'hsl(220, 10%, 40%)', lineHeight: '1.6', margin: '0 0 20px' }
const story = { borderTop: '1px solid #eceef3', padding: '16px 0 4px' }
const storyTitle = {
  fontSize: '16px',
  fontWeight: 'bold' as const,
  color: 'hsl(222, 45%, 11%)',
  textDecoration: 'none',
}
const storyDek = { fontSize: '13px', color: 'hsl(220, 10%, 45%)', lineHeight: '1.6', margin: '6px 0 0' }
const hr = { borderColor: '#e2e5ec', margin: '26px 0 16px' }
const footer = { fontSize: '12px', color: '#8b90a0', lineHeight: '1.7', margin: 0 }
const link = { color: 'hsl(22, 95%, 44%)' }
