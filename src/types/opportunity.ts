export type OpportunityStatus =
  | 'saved' | 'researching' | 'preparing' | 'applied'
  | 'interviewing' | 'offer' | 'rejected' | 'withdrawn' | 'archived';

export type EmploymentType = 'permanent' | 'contract' | 'temporary' | 'either' | 'unknown';
export type SalaryPeriod = 'hour' | 'day' | 'month' | 'year' | 'unknown';

export interface OpportunityInput {
  title: string;
  company: string;
  sourceUrl: string;
  location: string;
  workArrangement: string;
  employmentType: EmploymentType;
  seniority: string;
  industry: string;
  description: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  salaryPeriod: SalaryPeriod;
  status: OpportunityStatus;
  notes: string;
  followUpAt: string | null;
}

export interface Opportunity extends OpportunityInput {
  id: string;
  createdAt: string;
  updatedAt: string;
  sourceType?: 'manual' | 'url_import' | 'employer_feed';
  externalSource?: string | null;
  externalId?: string | null;
}

export const emptyOpportunity: OpportunityInput = {
  title: '', company: '', sourceUrl: '', location: '',
  workArrangement: 'unknown', employmentType: 'unknown',
  seniority: 'unknown', industry: '', description: '',
  salaryMin: null, salaryMax: null, salaryCurrency: 'ZAR',
  salaryPeriod: 'unknown', status: 'saved', notes: '', followUpAt: null,
};

export const statusLabels: Record<OpportunityStatus, string> = {
  saved: 'Saved', researching: 'Researching', preparing: 'Preparing',
  applied: 'Applied', interviewing: 'Interviewing', offer: 'Offer',
  rejected: 'Not successful', withdrawn: 'Withdrawn', archived: 'Archived',
};
