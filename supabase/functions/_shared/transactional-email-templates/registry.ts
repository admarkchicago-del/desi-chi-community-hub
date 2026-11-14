import type * as React from 'npm:react@18.3.1'

import { template as newsVerify } from './news-verify.tsx'
import { template as newsCampaign } from './news-campaign.tsx'

export interface TemplateEntry {
  /** React Email component rendered with `templateData` as props. */
  component: React.ComponentType<any>
  /** Static subject, or a function of the template data. */
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient (site-owner notifications). Overrides recipientEmail. */
  to?: string
}

export const TEMPLATES: Record<string, TemplateEntry> = {
  'news-verify': newsVerify,
  'news-campaign': newsCampaign,
}
