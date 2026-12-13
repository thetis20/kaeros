const MIN_DATE = '1965-01-01';
const DATE_FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

function shiftDate(date, days) {
    const [year, month, day] = date.split('-').map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + days));
    return shifted.toISOString().slice(0, 10);
}

function localToday(now) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * @param {string} date YYYY-MM-DD
 * @param {Date} now
 */
function assertHistoricalDate(date, now) {
    const match = typeof date === 'string' ? DATE_FORMAT.exec(date) : null;
    if (!match || shiftDate(date, 0) !== date) {
        throw new Error(`Invalid date: ${date}`);
    }
    if (date < MIN_DATE || date > localToday(now)) {
        throw new Error(`Date out of range: ${date}`);
    }
}

module.exports = {assertHistoricalDate, shiftDate, localToday};
