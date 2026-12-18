import { describe, it, expect } from 'vitest';
import { pickReaction } from './Reaction.jsx';

describe('라운드 리액션 고르기', () => {
  it.each([
    [25, 'rocket'],
    [10, 'rocket'],
    [9.99, 'happy'],
    [3, 'happy'],
    [2.99, 'calm'],
    [0, 'calm'],
    [-3, 'calm'],
    [-3.01, 'sad'],
    [-10, 'sad'],
    [-10.01, 'shock'],
    [-60, 'shock'],
  ])('%s%% → %s', (pct, kind) => {
    expect(pickReaction(pct).kind).toBe(kind);
  });
});
