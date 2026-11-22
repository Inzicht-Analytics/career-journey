/**
 * Discovery source contracts.
 *
 * Live search across job boards requires a server-side provider or board-specific
 * public API. Browser-side scraping is deliberately avoided: it is unreliable
 * (CORS / anti-bot restrictions) and can expose the user to unsafe page content.
 * Add trusted provider adapters here and call them from a Supabase Edge Function.
 */
export interface JobSearchQuery {
  keywords: string[];
  regions: string[];
  remoteOnly: boolean;
  seniority: string[];
}

export interface DiscoveredJob {
  externalId: string;
  title: string;
  company: string;
  location: string;
  sourceName: string;
  sourceUrl: string;
  description?: string;
  publishedAt?: string;
}

export interface JobSourceAdapter {
  id: string;
  label: string;
  search(query: JobSearchQuery): Promise<DiscoveredJob[]>;
}

export const initialSearchProfile: JobSearchQuery = {
  keywords: ['Technical Business Analyst', 'Business Systems Analyst', 'Technical Product Analyst'],
  regions: ['South Africa', 'United Kingdom', 'Europe', 'Remote worldwide'],
  remoteOnly: true,
  seniority: ['Senior', 'Lead', 'Principal'],
};
