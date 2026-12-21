import { describe, expect, it } from 'vitest';
import { uniqueName } from './useStudio';

describe('a name saved to My Studio', () => {
  it('is kept when no save has it', () => {
    expect(uniqueName('Drake', ['Other'])).toBe('Drake');
  });

  it('gets the first free number when one does, whatever its case', () => {
    expect(uniqueName('Drake', ['drake'])).toBe('Drake (1)');
    expect(uniqueName('Drake', ['Drake', 'Drake (1)', 'DRAKE (2)'])).toBe('Drake (3)');
  });
});
