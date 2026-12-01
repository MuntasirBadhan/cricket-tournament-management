function calculatePoints(result) {
    if (result === 'WIN') return 2;
    if (result === 'TIE') return 1;
    return 0;
}

module.exports = { calculatePoints };