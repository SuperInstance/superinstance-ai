import { subtractVectors, cosineSimilarity } from '../../workers/skill-mill/lib/vector-math';

test('Subtract vectors', () => {
  const a = { x: 0.5, y: 0.3 };
  const b = { x: 0.2, y: 0.1 };
  expect(subtractVectors(a, b)).toEqual({ x: 0.3, y: 0.2 });
});

test('Cosine similarity identical vectors', () => {
  const vec = [1, 2, 3];
  expect(cosineSimilarity(vec, vec)).toBeCloseTo(1.0);
});