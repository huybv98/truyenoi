import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';

// The theme adds font-size tokens text-body and text-2xs; tailwind-merge must
// treat them as sizes, not colors, or one of the two classes gets dropped.
describe('cn with theme font-size tokens', () => {
  it('keeps the text color when text-body comes after it', () => {
    expect(cn('text-primary-foreground h-11 text-body')).toBe('text-primary-foreground h-11 text-body');
  });

  it('keeps text-body when a text color comes after it', () => {
    expect(cn('text-body text-ac')).toBe('text-body text-ac');
  });

  it('keeps text-2xs next to a text color', () => {
    expect(cn('text-2xs text-muted-foreground')).toBe('text-2xs text-muted-foreground');
  });

  it('still lets a later font size replace text-body', () => {
    expect(cn('text-body', 'text-sm')).toBe('text-sm');
    expect(cn('text-sm text-body')).toBe('text-body');
  });
});
