const { calculatePoints } = require('../utils/points');

test('winning team should receive 2 points', () => {
    expect(calculatePoints('WIN')).toBe(2);
});

test('losing team should receive 0 points', () => {
    expect(calculatePoints('LOSS')).toBe(0);
});

test('tied team should receive 1 point', () => {
    expect(calculatePoints('TIE')).toBe(1);
});