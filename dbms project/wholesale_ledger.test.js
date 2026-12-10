const assert = require('node:assert/strict');
const test = require('node:test');
const {
    calculateAccountBalance,
    calculateLineTotal,
    calculateTransactionTotal,
    calculateWeightedAverageCost,
    getBalanceChange,
    getStockChange,
    normalizeEntryDate,
    normalizeMoney,
    normalizeQuantity,
} = require('./wholesale_ledger');

test('validates payment amounts, quantities, and calendar dates', () => {
    assert.equal(normalizeMoney('125.50'), 125.5);
    assert.equal(normalizeMoney('0'), 0);
    assert.equal(normalizeMoney('-1'), null);
    assert.equal(normalizeMoney('1.234'), null);
    assert.equal(normalizeMoney('0', false), null);
    assert.equal(normalizeQuantity('2.25'), 2.25);
    assert.equal(normalizeQuantity('0'), null);
    assert.equal(normalizeQuantity('1.234'), null);
    assert.equal(normalizeEntryDate('2026-02-28'), '2026-02-28');
    assert.equal(normalizeEntryDate('2026-02-30'), null);
    assert.equal(normalizeEntryDate('2026/02/28'), null);
});

test('rounds each wholesale line to cents before summing the bill', () => {
    assert.equal(calculateLineTotal(0.01, 0.5), 0.01);
    assert.equal(calculateTransactionTotal([
        { quantity: 0.01, unitPrice: 0.5 },
        { quantity: 0.01, unitPrice: 0.5 },
    ]), 0.02);
});

test('calculates vendor receivable and factory payable including returns and payments', () => {
    assert.equal(calculateAccountBalance('vendor', {
        opening_balance: '100',
        vendor_issues: '500',
        vendor_returns: '50',
        payments: '200',
    }), 350);
    assert.equal(calculateAccountBalance('factory', {
        opening_balance: '100',
        factory_receipts: '200',
        factory_returns: '20',
        payments: '50',
    }), 230);
});

test('uses correct stock and account direction for issues, receipts, returns, and payments', () => {
    assert.equal(getStockChange('vendor_issue', 5), -5);
    assert.equal(getStockChange('factory_receipt', 5), 5);
    assert.equal(getStockChange('vendor_return', 2), 2);
    assert.equal(getStockChange('factory_return', 2), -2);
    assert.equal(getBalanceChange('vendor_issue', 40), 40);
    assert.equal(getBalanceChange('factory_return', 15), -15);
    assert.equal(getBalanceChange('received', 10), -10);
    assert.equal(getBalanceChange('paid', 10), -10);
});

test('recalculates weighted purchase cost when factory stock is received', () => {
    assert.equal(calculateWeightedAverageCost(10, 5, 10, 7), 6);
    assert.equal(calculateWeightedAverageCost(0, 5, 4, 9.25), 9.25);
    assert.equal(calculateWeightedAverageCost(10, null, 5, 8), 8);
});
