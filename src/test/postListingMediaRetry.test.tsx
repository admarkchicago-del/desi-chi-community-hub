import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import PostListing from '@/pages/PostListing';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(), navigate: vi.fn(), insert: vi.fn(),
  error: vi.fn(), success: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'owner' }, loading: false }) }));
vi.mock('react-router-dom', async importOriginal => ({ ...await importOriginal<typeof import('react-router-dom')>(), useNavigate: () => mocks.navigate }));
vi.mock('sonner', () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock('@/components/layout/Header', () => ({ default: () => null }));
vi.mock('@/components/layout/Footer', () => ({ default: () => null }));
vi.mock('@/components/layout/MobileNav', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({ insert: mocks.insert }), rpc: mocks.rpc } }));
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

beforeEach(() => {
  vi.resetAllMocks();
  mocks.insert.mockReturnValue({ select: () => ({ single: async () => ({ data: savedListing }) }) });
  mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'A cover image is not included in your current plan' } });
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
  mocks.rpc.mockResolvedValueOnce({ data: true, error: null });
  fireEvent.click(screen.getByRole('button', { name: 'Remove cover' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business'));
  expect(mocks.rpc).toHaveBeenLastCalledWith('directory_listing_submit_media_v1', {
    _listing: 'listing', _expected_cover: savedListing.cover_image, _expected_logo: savedListing.logo,
    _cover: null, _logo: savedListing.logo,
  });
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it('waits for the media transaction to succeed before leaving the saved listing', async () => {
  await submitDeniedCover();
  const replacement = 'media-asset:replacement-cover';
  mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'Try saving again' } })
    .mockResolvedValueOnce({ data: true, error: null });
  fireEvent.click(screen.getByRole('button', { name: 'Choose replacement' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith('Try saving again'));
  expect(mocks.navigate).not.toHaveBeenCalled();
  expect(mocks.rpc).toHaveBeenLastCalledWith('directory_listing_submit_media_v1', expect.objectContaining({
    _listing: 'listing', _expected_cover: savedListing.cover_image, _cover: replacement,
  }));

  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business'));
  expect(mocks.insert).toHaveBeenCalledTimes(1);
});

it('opens the saved listing only when the owner chooses to after a retry conflict', async () => {
  await submitDeniedCover();
  mocks.rpc.mockResolvedValueOnce({ data: false, error: null });
  fireEvent.click(screen.getByRole('button', { name: 'Choose replacement' }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit listing' }));
  await waitFor(() => expect(mocks.error).toHaveBeenLastCalledWith(
    'This listing changed while you were retrying. Open the saved listing to see its current images.',
    { action: { label: 'Open listing', onClick: expect.any(Function) } },
  ));

  expect(mocks.rpc).toHaveBeenCalledTimes(2);
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.navigate).not.toHaveBeenCalled();
  mocks.error.mock.lastCall![1].action.onClick();
  expect(mocks.navigate).toHaveBeenCalledWith('/directory/sample-business');
});
