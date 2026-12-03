// Authorised staff account used by the seed script and the in-memory mode.
// Log in with the ID and password below. Change the password before any
// public deployment.
export const DEMO_USERS = [
  {
    loginId: 'admin',
    name: 'Program Lead',
    email: 'admin@example.com',
    password: 'Admin@123',
    role: 'PROGRAM_LEAD',
    accessAll: true,
    cohortIds: ['C101'],
  },
];
