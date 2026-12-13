import { validateEnv } from './env.validation';

describe('env.validation', () => {
  it('should parse valid environment variables', () => {
    const valid = {
      MONGODB_URI: 'mongodb://localhost:27017',
      JWT_SECRET: 'a-very-long-secret-key-that-is-at-least-32-characters',
      ADMIN_PASSWORD: 'adminpassword123',
      AI_API_KEY: ''
    };

    const res = validateEnv(valid);
    expect(res.NODE_ENV).toBe('development');
    expect(res.PORT).toBe(4000);
    expect(res.MONGODB_DB_NAME).toBe('reading_almanac');
    expect(res.AI_API_KEY).toBeUndefined();
  });

  it('should reject short AI_API_KEY when provided', () => {
    const invalid = {
      MONGODB_URI: 'mongodb://localhost:27017',
      JWT_SECRET: 'a-very-long-secret-key-that-is-at-least-32-characters',
      ADMIN_PASSWORD: 'adminpassword123',
      AI_API_KEY: 'too-short'
    };

    expect(() => validateEnv(invalid)).toThrow();
  });

  it('should throw if validation fails', () => {
    const invalid = {
      MONGODB_URI: '',
      JWT_SECRET: 'short',
      ADMIN_PASSWORD: ''
    };

    expect(() => validateEnv(invalid)).toThrow();
  });
});
