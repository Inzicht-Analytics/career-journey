import type { Opportunity } from '../types/opportunity';

export function isActiveOpportunity({ status }: Pick<Opportunity, 'status'>) {
  return status !== 'archived' && status !== 'rejected' && status !== 'withdrawn';
}

export function followUpState(item: Pick<Opportunity, 'status' | 'followUpAt'>, now: Date): 'overdue' | 'today' | 'upcoming' | null {
  if (!item.followUpAt || !isActiveOpportunity(item)) return null;
  const timestamp = Date.parse(item.followUpAt);
  if (!Number.isFinite(timestamp)) return null;

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  if (timestamp < today.getTime()) return 'overdue';

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return timestamp < tomorrow.getTime() ? 'today' : 'upcoming';
}

export function toLocalFollowUpInput(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  const localTime = date.getTime() - date.getTimezoneOffset() * 60_000;
  return new Date(localTime).toISOString().slice(0, 16);
}

export function parseFollowUpInput(value: string, previous: string | null) {
  if (!value) return null;
  if (previous && value === toLocalFollowUpInput(previous)) return previous;

  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || toLocalFollowUpInput(date.toISOString()) !== value) {
    throw new Error('Choose a valid follow-up date and time in your local time zone.');
  }
  return date.toISOString();
}
