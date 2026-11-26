/**
 * Jest setup file for Firestore rules testing
 */

// Only the Firestore emulator is required by these suites.
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || 'localhost:8080';

// Increase console output for debugging
if (process.env.VERBOSE_TESTS) {
  console.log('Running tests in verbose mode');
}
