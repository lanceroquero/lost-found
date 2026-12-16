// Reads settings from environment variables (loaded from .env by dotenv in index.js).
export const loadConfig = (env = process.env) => {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret === 'change-me' || jwtSecret.length < 16) {
    throw new Error(
      'JWT_SECRET is missing or too weak. Copy .env.example to .env and set JWT_SECRET to a long random value, e.g.\n' +
      '  node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  return {
    port: Number(env.PORT) || 3000,
    databaseUrl: env.DATABASE_URL || './data/lostfound.db',
    jwtSecret,
    jwtExpiresIn: env.JWT_EXPIRES_IN || '15m',
    bcryptRounds: Number(env.BCRYPT_ROUNDS) || 10
  };
};
