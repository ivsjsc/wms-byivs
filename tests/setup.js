/**
 * Jest setup file for Firestore rules testing
 */

// Set test environment variables
process.env.FIREBASE_DATABASE_EMULATOR_HOST = 'localhost:8080';
process.env.FIRESTORE_EMULATOR_HOST = 'localhost:8080';

// Global test timeout
jest.setTimeout(30000);

// Increase console output for debugging
if (process.env.VERBOSE_TESTS) {
  console.log('Running tests in verbose mode');
}
