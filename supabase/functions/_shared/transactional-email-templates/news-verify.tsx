/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  /** Absolute confirmation URL carrying the single-use token. */
  verifyUrl?: string
  siteUrl?: string
}

const NewsVerifyEmail = ({
  verifyUrl = 'https://desiherald.lovable.app/news/confirm',
  siteUrl = 'https://desiherald.lovable.app',
}: Props) => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>Confirm your DesiHerald News subscription</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>DesiHerald</Text>
        <Heading style={h1}>Confirm your subscription</Heading>
        <Text style={text}>
          You asked to receive news updates from DesiHerald. Confirm your email
          address and we will start sending you our reporting on South Asian
          America.
        </Text>
        <Button style={button} href={verifyUrl}>
          Confirm my subscription
        </Button>
        <Text style={small}>
          If the button does not work, paste this link into your browser:
          <br />
          <Link href={verifyUrl} style={link}>
            {verifyUrl}
          </Link>
        </Text>
        <Hr style={hr} />
        <Text style={footer}>
          If you did not request this, you can safely ignore this email — no
          subscription is created until you confirm.
          <br />
          <Link href={`${siteUrl}/news`} style={link}>
            DesiHerald News
          </Link>
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: NewsVerifyEmail,
  subject: 'Confirm your DesiHerald News subscription',
  displayName: 'News — confirm subscription',
  previewData: {
    verifyUrl: 'https://desiherald.lovable.app/news/confirm?token=example',
    siteUrl: 'https://desiherald.lovable.app',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
}
const container = {
  padding: '32px 28px',
  maxWidth: '560px',
  border: '1px solid #e2e5ec',
  borderRadius: '14px',
}
const brand = {
  fontSize: '15px',
  fontWeight: 'bold' as const,
  color: 'hsl(22, 95%, 54%)',
  letterSpacing: '0.04em',
  textTransform: 'uppercase' as const,
  margin: '0 0 18px',
}
const h1 = {
  fontSize: '22px',
  fontWeight: 'bold' as const,
  color: 'hsl(222, 45%, 11%)',
  margin: '0 0 16px',
}
const text = { fontSize: '14px', color: 'hsl(220, 10%, 40%)', lineHeight: '1.6', margin: '0 0 22px' }
const small = { fontSize: '12px', color: 'hsl(220, 10%, 50%)', lineHeight: '1.6', margin: '22px 0 0', wordBreak: 'break-all' as const }
const link = { color: 'hsl(22, 95%, 44%)' }
const hr = { borderColor: '#e2e5ec', margin: '26px 0 16px' }
const footer = { fontSize: '12px', color: '#8b90a0', lineHeight: '1.6', margin: 0 }
const button = {
  backgroundColor: 'hsl(22, 95%, 54%)',
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: 'bold' as const,
  borderRadius: '12px',
  padding: '13px 22px',
  textDecoration: 'none',
}
