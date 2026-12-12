// Run tests in the users' timezone (Minnesota), not the machine's. Date bugs
// that only appear away from UTC, like an editor showing UTC time, are
// invisible on a CI box running in UTC.
module.exports = async () => {
  process.env.TZ = 'America/Chicago'
}
