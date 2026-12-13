export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  jwtSecret: process.env.JWT_SECRET || 'alumni-platform-dev-secret-2026',
  jwtExpiresInSec: Number(process.env.JWT_EXPIRES_IN || 7 * 24 * 3600),
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@2026',
  universityName: process.env.UNIVERSITY_NAME || '星辰大学',
  archiveConsultPhone: process.env.ARCHIVE_CONSULT_PHONE || '010-80001008',
  dataFile: process.env.DATA_FILE || ''
};
