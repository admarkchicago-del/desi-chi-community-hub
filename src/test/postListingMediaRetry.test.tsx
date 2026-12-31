import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import PostListing from '@/pages/PostListing';

const mocks = vi.hoisted(() => ({
  attach: vi.fn(), navigate: vi.fn(), insert: vi.fn(), update: vi.fn(),
  error: vi.fn(), success: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' }, loading: false }) }));
vi.mock('react-router-dom', async importOriginal => ({ ...await importOriginal<typeof import('react-router-dom')>(), useNavigate: () => mocks.navigate }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock('@/components/layout/Header', () => ({ default: () => null }));
vi.mock('@/components/layout/Footer', () => ({ default: () => null }));
vi.mock('@/components/layout/MobileNav', () => ({ default: () => null }));
vi.mock('@/lib/media/client', () => ({ attachMedia: mocks.attach }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: mocks.insert, update: mocks.update }) } }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (value: string) => void; children: ReactNode }) =>
    <select value={value} onChange={event => onValueChange(event.currentTarget.value)}><option value="" />{children}</select>,
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: ReactNode }) => children,
  SelectItem: ({ value, children }: { value: string; children: ReactNode }) => <option value={value}>{children}</option>,
}));
vi.mock('@/components/media/MediaUploadField', () => ({
  default: ({ role, onChange }: { role: string; onChange: (value: string) => void }) => role === 'cover' ? <>
    <button type="button" onClick={() => onChange('media-asset:denied-cover')}>Choose cover</button>
    <button type="button" onClick={() => onChange('media-asset:replacement-cover')}>Choose replacement</button>
    <button type="button" onClick={() => onChange('')}>Remove cover</button>
  </> : <button type="button" onClick={() => onChange('media-asset:logo')}>Choose logo</button>,
}));

type Listing = { id: string; slug: string; cover_image: string | null; logo: string | null };
const savedListing: Listing = { id: 'listing', slug: 'sample-business', cover_image: 'media-asset:denied-cover', logo: 'media-asset:logo' };

function updateQuery(execute: (conditions: Partial<Listing>) => { data: Listing | null; error?: { message: string } }) {
  const conditions: Partial<Listing> = {};
  const query = {
    eq: vi.fn((column: keyof Listing, value: string) => { conditions[column] = value; return query; }),
    is: vi.fn((column: 'cover_image' | 'logo', value: null) => { conditions[column] = value; return query; }),
    select: () => ({ maybeSingle: async () => execute(conditions) }),
  };
  return query;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: savedListing }) }) });
  mocks.attach.mockImplementation(async (ref: string) => {
    if (ref === savedListing.cover_image) throw new Error('A cover image is not included in your current plan');
  });
});

async function submitDeniedCover() {
  render(<PostListing />, { wrapper: MemoryRouter });
  fireEvent.change(screen.getByLabelText('Business name *'), { target: { value: 'Sample Business' } });
  fireEvent.change(screen.getByRole('option', { name: 'Restaurants' }).closest('select')!, { target: { value: 'Restaurants' } });
  fireEvent.click(screen.getByRole('button', { name: 'Choose logo' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose cover' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('A cover image is not included in your current plan'));
  expect(mocks.navigate).not.toHaveBeenCalled();
  expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ cover_image: savedListing.cover_image }));
}

it('clears a denied cover on the saved listing and preserves the logo when the owner submits again', async () => {
  await submitDeniedCover();
  const query = updateQuery(() => ({ data: { ...savedListing, cover_image: null } }));
  mocks.update.mockReturnValue(query);
  fireEvent.click(screen.getByRole('button', { name: 'Remove cover' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business'));
  expect(mocks.update).toHaveBeenCalledWith({ cover_image: null });
  expect(query.eq).toHaveBeenCalledWith('id', 'listing');
  expect(query.eq).toHaveBeenCalledWith('cover_image', savedListing.cover_image);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it('persists a replacement cover only after attaching it and waits for a confirmed update before leaving', async () => {
  await submitDeniedCover();
  const replacement = 'media-asset:replacement-cover';
  mocks.update.mockReturnValueOnce(updateQuery(() => ({ data: null, error: { message: 'Try saving again' } })))
    .mockReturnValueOnce(updateQuery(() => ({ data: { ...savedListing, cover_image: replacement } })));
  fireEvent.click(screen.getByRole('button', { name: 'Choose replacement' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Try saving again'));
  expect(mocks.navigate).not.toHaveBeenCalled();
  expect(mocks.attach).toHaveBeenCalledWith(replacement, 'listing');
  expect(mocks.update).toHaveBeenCalledWith({ cover_image: replacement });
  expect(mocks.attach.mock.invocationCallOrder[2]).toBeLessThan(mocks.update.mock.invocationCallOrder[0]);

  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business'));
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it('preserves a staff-assigned cover when the stale owner retries without the denied cover', async () => {
  await submitDeniedCover();
  const staffCover = 'media-asset:staff-replacement';
  let storedListing = { ...savedListing };
  const execute = vi.fn();
  mocks.update.mockImplementation((patch: Partial<Listing>) => updateQuery(conditions => {
    execute();
    if (!Object.entries(conditions).every(([column, expected]) => storedListing[column as keyof Listing] === expected)) {
      return { data: null };
    }
    storedListing = { ...storedListing, ...patch };
    return { data: storedListing };
  }));

  storedListing.cover_image = staffCover;
  fireEvent.click(screen.getByRole('button', { name: 'Remove cover' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.error).toHaveBeenLastCalledWith(
    'This listing changed while you were retrying. Open the saved listing to see its current images.',
    { action: { label: 'Open listing', onClick: expect.any(Function) } },
  ));

  expect(execute).toHaveBeenCalledOnce();
  expect(storedListing.cover_image).toBe(staffCover);
  expect(mocks.update).toHaveBeenCalledWith({ cover_image: null });
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.navigate).not.toHaveBeenCalled();
  mocks.error.mock.lastCall![1].action.onClick();
  expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business');
});
