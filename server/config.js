// Reads settings from environment variables (loaded from .env by dotenv in index.js).
export const loadConfig = (env = process.env) => {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret === 'change-me' || jwtSecret.length < 16) {
    throw new Error(
      'JWT_SECRET is missing or too weak. Copy .env.example to .env and set JWT_SECRET to a long random value, e.g.\n' +
      '  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }

  // On a public site the sample accounts must not use the passwords written in the README.
  const production = env.NODE_ENV === 'production';
  const autoSeed = env.AUTO_SEED === 'true';
  const seedPasswords = { admin: env.ADMIN_PASSWORD, student: env.STUDENT_PASSWORD };
  if (production && autoSeed) {
    const weak = (value) => !value || value.length < 10 || ['Admin12345', 'Student12345'].includes(value);
    if (weak(seedPasswords.admin) || weak(seedPasswords.student)) {
      throw new Error('ADMIN_PASSWORD and STUDENT_PASSWORD must be set to your own passwords (10+ characters, not the sample ones) when AUTO_SEED=true in production.');
    }
  }
  return {
    autoSeed,
    seedPasswords,
    port: Number(env.PORT) || 3000,
    databaseUrl: env.DATABASE_URL || './data/lostfound.db',
    jwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN || '15m',
    bcryptRounds: Number(env.BCRYPT_ROUNDS) || 10
  };
};
