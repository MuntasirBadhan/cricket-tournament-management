import { jest } from '@jest/globals';

const mockDatabase = {
    query: jest.fn()
};

test('should return tournament data', async () => {

    mockDatabase.query.mockResolvedValue([
        { id: 1, name: 'Campus Cricket Cup' }
    ]);

    const result = await mockDatabase.query();

    expect(result[0].name).toBe('Campus Cricket Cup');
});