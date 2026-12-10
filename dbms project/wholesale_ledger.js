function normalizeMoney(value, allowZero = true) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const text = String(value).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const amount = Number(text);
    if (!Number.isFinite(amount) || amount >= 100000000 || (allowZero ? amount < 0 : amount <= 0)) return null;
    return amount;
}

function normalizeQuantity(value) {
    if (typeof value !== 'number' && typeof value !== 'string') return null;
    const text = String(value).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
    const quantity = Number(text);
    return Number.isFinite(quantity) && quantity > 0 && quantity < 100000000 ? quantity : null;
}

function normalizeEntryDate(value) {
    if (value === undefined || value === null || value === '') {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    }
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value ? value : null;
}

function calculateLineTotal(quantity, unitPrice) {
    return Math.round(quantity * unitPrice * 100) / 100;
}

function calculateTransactionTotal(items) {
    const cents = items.reduce((sum, item) => sum + Math.round(item.quantity * item.unitPrice * 100), 0);
    return cents / 100;
}

function getBalanceChange(entryType, amount) {
    if (['vendor_issue', 'factory_receipt', 'opening_balance'].includes(entryType)) return amount;
    if (['vendor_return', 'factory_return', 'received', 'paid'].includes(entryType)) return -amount;
    throw new Error(`Unknown wholesale balance entry type: ${entryType}`);
}

function getStockChange(transactionType, quantity) {
    if (['factory_receipt', 'vendor_return'].includes(transactionType)) return quantity;
    if (['vendor_issue', 'factory_return'].includes(transactionType)) return -quantity;
    throw new Error(`Unknown wholesale transaction type: ${transactionType}`);
}

function calculateWeightedAverageCost(currentStock, currentCost, receivedQuantity, unitPrice) {
    if (currentStock <= 0 || currentCost === null || currentCost === undefined) return unitPrice;
    const nextStock = currentStock + receivedQuantity;
    return Math.round(((currentStock * currentCost + receivedQuantity * unitPrice) / nextStock) * 100) / 100;
}

function calculateAccountBalance(partyType, totals) {
    const openingBalance = Number(totals.opening_balance) || 0;
    const payments = Number(totals.payments) || 0;
    if (partyType === 'vendor') {
        return openingBalance
            + (Number(totals.vendor_issues) || 0)
            - (Number(totals.vendor_returns) || 0)
            - payments;
    }
    if (partyType === 'factory') {
        return openingBalance
            + (Number(totals.factory_receipts) || 0)
            - (Number(totals.factory_returns) || 0)
            - payments;
    }
    throw new Error(`Unknown wholesale party type: ${partyType}`);
}

module.exports = {
    calculateAccountBalance,
    calculateLineTotal,
    calculateTransactionTotal,
    calculateWeightedAverageCost,
    getBalanceChange,
    getStockChange,
    normalizeEntryDate,
    normalizeMoney,
    normalizeQuantity,
};
