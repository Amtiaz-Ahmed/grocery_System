const wholesalePartyTypeInput = document.getElementById('wholesale-party-type');
const wholesalePartyForm = document.getElementById('wholesale-party-form');
const wholesaleTransactionForm = document.getElementById('wholesale-transaction-form');
const wholesalePaymentForm = document.getElementById('wholesale-payment-form');
const wholesaleTransactionTypeInput = document.getElementById('wholesale-transaction-type');
const wholesaleTransactionPartySelect = document.getElementById('wholesale-transaction-party');
const wholesalePaymentPartySelect = document.getElementById('wholesale-payment-party');
const wholesaleProductSelect = document.getElementById('wholesale-product');
const wholesaleCartBody = document.getElementById('wholesale-cart-body');
const wholesaleAccountsBody = document.getElementById('wholesale-accounts-body');
const wholesaleActivityBody = document.getElementById('wholesale-activity-body');
const wholesaleStatus = document.getElementById('wholesale-status');
const wholesaleDetailsModal = document.getElementById('wholesale-details-modal');
const wholesaleDetailsContent = document.getElementById('wholesale-details-content');
const wholesaleProfileStatus = document.getElementById('wholesale-profile-status');
const wholesaleDirectoryView = document.getElementById('wholesale-directory-view');
const wholesaleAccountWorkspace = document.getElementById('wholesale-account-workspace');
const wholesalePageHeader = document.getElementById('wholesale-page-header');
const wholesaleActivityPagination = document.getElementById('wholesale-activity-pagination');

let wholesaleParties = [];
let wholesaleProducts = [];
let wholesaleActivity = [];
let wholesaleCart = [];
let wholesaleCartTransactionType = null;
let wholesaleProfileProducts = [];
let wholesaleCurrentProfilePartyId = null;
let wholesaleActivityPage = 1;
const wholesaleActivityPageSize = 10;

document.addEventListener('DOMContentLoaded', () => {
    const today = wholesaleToday();
    document.getElementById('wholesale-transaction-date').value = today;
    document.getElementById('wholesale-payment-date').value = today;

    document.querySelectorAll('.nav-btn[data-page="wholesale"]').forEach((button) => {
        button.addEventListener('click', loadWholesalePage);
    });
    document.getElementById('wholesale-refresh-btn').addEventListener('click', loadWholesalePage);
    wholesalePartyTypeInput.addEventListener('change', updateWholesaleOpeningLabel);
    wholesaleTransactionTypeInput.addEventListener('change', () => {
        if (wholesaleCart.length && wholesaleCartTransactionType !== wholesaleTransactionTypeInput.value) {
            if (!window.confirm('Changing the transaction type will clear the unsaved product list. Continue?')) {
                wholesaleTransactionTypeInput.value = wholesaleCartTransactionType;
                updateWholesaleTransactionFields();
                renderWholesaleProducts();
                return;
            }
            wholesaleCart = [];
            wholesaleCartTransactionType = null;
            renderWholesaleCart();
        }
        updateWholesaleTransactionFields();
        renderWholesaleProducts();
    });
    wholesaleProductSelect.addEventListener('change', setWholesaleSuggestedPrice);
    document.getElementById('wholesale-add-item-btn').addEventListener('click', addWholesaleItem);
    wholesalePartyForm.addEventListener('submit', saveWholesaleParty);
    wholesaleTransactionForm.addEventListener('submit', saveWholesaleTransaction);
    wholesalePaymentForm.addEventListener('submit', saveWholesalePayment);
    wholesalePaymentPartySelect.addEventListener('change', updateWholesalePaymentBalance);
    document.getElementById('wholesale-account-filter').addEventListener('change', renderWholesaleAccounts);
    document.getElementById('wholesale-account-search').addEventListener('input', renderWholesaleAccounts);
    document.getElementById('wholesale-activity-party-filter').addEventListener('change', () => {
        wholesaleActivityPage = 1;
        renderWholesaleActivity();
    });
    document.getElementById('wholesale-activity-search').addEventListener('input', () => {
        wholesaleActivityPage = 1;
        renderWholesaleActivity();
    });
    document.getElementById('close-wholesale-details').addEventListener('click', closeWholesaleDetails);
    wholesaleDetailsModal.addEventListener('click', (event) => {
        if (event.target === wholesaleDetailsModal) closeWholesaleDetails();
    });
    document.getElementById('wholesale-back-to-accounts').addEventListener('click', closeWholesaleAccount);
    document.getElementById('wholesale-profile-switcher').addEventListener('change', (event) => {
        if (event.target.value) openWholesaleAccount(event.target.value);
    });
    updateWholesaleOpeningLabel();
});

function wholesaleToday() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function wholesaleEscape(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character]);
}

function wholesaleMoney(value) {
    const amount = Number(value) || 0;
    return `Rs. ${amount.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function wholesaleDate(value) {
    if (!value) return '—';
    const text = String(value);
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
    const date = new Date(text);
    if (Number.isNaN(date.getTime())) return '—';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function setWholesaleStatus(message) {
    const status = wholesaleAccountWorkspace.hidden ? wholesaleStatus : wholesaleProfileStatus;
    status.textContent = message;
}

async function wholesaleRequest(url, options = {}) {
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Wholesale request failed.');
    return result;
}

async function loadWholesalePage() {
    wholesaleStatus.textContent = 'Loading wholesale accounts...';
    try {
        const [parties, products, activity, summary] = await Promise.all([
            wholesaleRequest('/api/wholesale/parties'),
            wholesaleRequest('/api/products'),
            wholesaleRequest('/api/wholesale/activity'),
            wholesaleRequest('/api/wholesale/summary'),
        ]);
        wholesaleParties = parties;
        wholesaleProducts = products;
        wholesaleActivity = activity;
        renderWholesaleSummary(summary);
        refreshWholesalePartySelects();
        renderWholesaleProducts();
        renderWholesaleAccounts();
        renderWholesaleActivity();
        wholesaleStatus.textContent = '';
    } catch (error) {
        console.error(error);
        wholesaleStatus.textContent = error.message || 'Could not load wholesale information.';
    }
}

function renderWholesaleSummary(summary) {
    document.getElementById('wholesale-vendor-receivable').textContent = wholesaleMoney(summary.vendor_receivable);
    document.getElementById('wholesale-factory-payable').textContent = wholesaleMoney(summary.factory_payable);
    document.getElementById('wholesale-vendor-count').textContent = summary.vendor_count;
    document.getElementById('wholesale-factory-count').textContent = summary.factory_count;
}

function wholesalePartyLabel(party) {
    const balance = Number(party.balance) || 0;
    const balanceText = balance < 0
        ? `Credit ${wholesaleMoney(Math.abs(balance))}`
        : wholesaleMoney(balance);
    return `${party.name} — ${balanceText}`;
}

function refreshWholesalePartySelects(selectedPartyId) {
    const type = wholesaleTransactionTypeInput.value.startsWith('vendor_') ? 'vendor' : 'factory';
    const matchingParties = wholesaleParties.filter((party) => party.party_type === type);
    const selected = selectedPartyId || wholesaleTransactionPartySelect.value;
    document.getElementById('wholesale-transaction-party-label').firstChild.textContent =
        type === 'vendor' ? 'Customer' : 'Factory / supplier';
    wholesaleTransactionPartySelect.innerHTML = '<option value="">Choose an account</option>' + matchingParties
        .map((party) => `<option value="${party.id}">${wholesaleEscape(wholesalePartyLabel(party))}</option>`)
        .join('');
    if (matchingParties.some((party) => String(party.id) === String(selected))) {
        wholesaleTransactionPartySelect.value = selected;
    }

    const previousPaymentParty = wholesalePaymentPartySelect.value;
    wholesalePaymentPartySelect.innerHTML = '<option value="">Choose an account</option>' + wholesaleParties
        .map((party) => `<option value="${party.id}">${wholesaleEscape(party.name)} (${party.party_type === 'vendor' ? 'customer' : 'factory'})</option>`)
        .join('');
    if (wholesaleParties.some((party) => String(party.id) === String(previousPaymentParty))) {
        wholesalePaymentPartySelect.value = previousPaymentParty;
    }

    const activityFilter = document.getElementById('wholesale-activity-party-filter');
    const previousFilter = activityFilter.value;
    activityFilter.innerHTML = '<option value="all">All accounts</option>' + wholesaleParties
        .map((party) => `<option value="${party.id}">${wholesaleEscape(party.name)} (${party.party_type === 'vendor' ? 'customer' : 'factory'})</option>`)
        .join('');
    if (wholesaleParties.some((party) => String(party.id) === String(previousFilter))) {
        activityFilter.value = previousFilter;
    }
    const profileSwitcher = document.getElementById('wholesale-profile-switcher');
    const previousProfile = profileSwitcher.value;
    profileSwitcher.innerHTML = wholesaleParties
        .map((party) => `<option value="${party.id}">${wholesaleEscape(party.name)} (${party.party_type})</option>`)
        .join('');
    if (wholesaleParties.some((party) => String(party.id) === String(previousProfile))) {
        profileSwitcher.value = previousProfile;
    }
    updateWholesalePaymentBalance();
}

function updateWholesaleOpeningLabel() {
    const vendor = wholesalePartyTypeInput.value === 'vendor';
    const label = document.querySelector('label[for="wholesale-party-opening"]');
    const openingInput = document.getElementById('wholesale-party-opening');
    openingInput.title = vendor
        ? 'Amount the customer already owes you'
        : 'Amount you already owe the factory';
    openingInput.setAttribute('aria-label', vendor
        ? 'Starting balance already owed by customer'
        : 'Starting balance already owed to factory');
    if (label) {
        label.firstChild.textContent = vendor
            ? 'Starting balance (customer owes you, Rs.)'
            : 'Starting balance (you owe factory, Rs.)';
    }
}

function updateWholesaleTransactionFields() {
    const profileParty = wholesaleParties.find(
        (party) => String(party.id) === String(wholesaleCurrentProfilePartyId)
    );
    if (profileParty && !wholesaleAccountWorkspace.hidden) {
        const prefix = profileParty.party_type === 'vendor' ? 'vendor_' : 'factory_';
        Array.from(wholesaleTransactionTypeInput.options).forEach((option) => {
            option.hidden = !option.value.startsWith(prefix);
        });
        if (!wholesaleTransactionTypeInput.value.startsWith(prefix)) {
            wholesaleTransactionTypeInput.value = profileParty.party_type === 'vendor'
                ? 'vendor_issue'
                : 'factory_receipt';
        }
    } else {
        Array.from(wholesaleTransactionTypeInput.options).forEach((option) => {
            option.hidden = false;
        });
    }
    refreshWholesalePartySelects();
    const type = wholesaleTransactionTypeInput.value;
    const priceLabels = {
        vendor_issue: 'Customer price per unit (Rs.)',
        factory_receipt: 'Factory cost per unit (Rs.)',
        vendor_return: 'Credit per returned unit (Rs.)',
        factory_return: 'Factory credit per unit (Rs.)',
    };
    document.getElementById('wholesale-unit-price-label').textContent = priceLabels[type];
    document.getElementById('wholesale-paid-now').disabled = ['vendor_return', 'factory_return'].includes(type);
    if (document.getElementById('wholesale-paid-now').disabled) {
        document.getElementById('wholesale-paid-now').value = '0';
    }
    document.getElementById('wholesale-save-transaction-btn').textContent = {
        vendor_issue: 'Save inventory issue',
        factory_receipt: 'Save factory receipt',
        vendor_return: 'Save customer inventory return',
        factory_return: 'Save factory inventory return',
    }[type];
    document.getElementById('wholesale-stock-impact-hint').textContent = {
        vendor_issue: 'This will deduct the quantity from inventory. Products with zero stock cannot be issued.',
        factory_receipt: 'This will add the received quantity to inventory.',
        vendor_return: "Returned inventory is added back to stock. Only the customer's unreturned quantity and remaining credit can be entered.",
        factory_return: "Returned inventory is deducted from stock. Only the factory's unreturned quantity and remaining credit can be entered.",
    }[type];
}

function renderWholesaleProducts() {
    const previous = wholesaleProductSelect.value;
    const type = wholesaleTransactionTypeInput.value;
    const isReturn = ['vendor_return', 'factory_return'].includes(type);
    const products = wholesaleProducts.filter((product) => {
        if (isReturn && wholesaleReturnableQuantity(product.id) <= 0) return false;
        return !['vendor_issue', 'factory_return'].includes(type) || Number(product.stock) > 0;
    });
    const placeholder = products.length
        ? 'Choose a product'
        : isReturn
            ? 'No purchased items available to return'
            : type === 'vendor_issue'
                ? 'No inventory available to issue'
                : type === 'factory_return'
                    ? 'No inventory available to return'
                    : 'No products available';
    wholesaleProductSelect.innerHTML = `<option value="">${placeholder}</option>` + products
        .map((product) => {
            if (isReturn) {
                const returnable = wholesaleReturnableQuantity(product.id);
                const returnableAmount = wholesaleReturnableAmount(product.id);
                const stockNote = type === 'factory_return' ? `; stock ${product.stock}` : '';
                return `<option value="${product.id}">${wholesaleEscape(product.name)} (${wholesaleEscape(product.unit)}) - ${returnable} available to return; up to ${wholesaleMoney(returnableAmount)} credit${stockNote}</option>`;
            }
            return `<option value="${product.id}">${wholesaleEscape(product.name)} (${wholesaleEscape(product.unit)}) - stock ${product.stock}</option>`;
        })
        .join('');
    if (products.some((product) => String(product.id) === String(previous))) {
        wholesaleProductSelect.value = previous;
    }
    setWholesaleSuggestedPrice();
}

function setWholesaleSuggestedPrice() {
    const product = wholesaleProducts.find((item) => String(item.id) === wholesaleProductSelect.value);
    if (!product) return;
    const type = wholesaleTransactionTypeInput.value;
    const suggestedPrice = ['vendor_issue', 'vendor_return'].includes(type)
        ? product.price
        : (product.cost_price ?? 0);
    document.getElementById('wholesale-unit-price').value = Number(suggestedPrice).toFixed(2);
}

function wholesaleReturnableQuantity(productId) {
    const product = wholesaleProfileProducts.find(
        (item) => String(item.product_id) === String(productId)
    );
    return product ? Math.max(0, Number(product.net_quantity) || 0) : 0;
}

function wholesaleReturnableAmount(productId) {
    const product = wholesaleProfileProducts.find(
        (item) => String(item.product_id) === String(productId)
    );
    return product ? Math.max(0, Number(product.net_amount) || 0) : 0;
}

function addWholesaleItem() {
    const productId = wholesaleProductSelect.value;
    const product = wholesaleProducts.find((item) => String(item.id) === String(productId));
    let quantity = Number(document.getElementById('wholesale-quantity').value);
    const unitPrice = Number(document.getElementById('wholesale-unit-price').value);
    if (!product || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
        setWholesaleStatus('Choose a product and enter a valid quantity and price.');
        return;
    }

    const existing = wholesaleCart.find((item) => String(item.product_id) === String(product.id));
    if (existing && Number(existing.unit_price) !== unitPrice) {
        setWholesaleStatus(`${product.name} is already in the list. Edit its price in the list or remove it first.`);
        return;
    }
    let quantityAdjusted = false;
    if (wholesaleTransactionTypeInput.value === 'vendor_issue') {
        const alreadyAdded = existing ? Number(existing.quantity) : 0;
        const availableToAdd = Math.max(0, Math.round((Number(product.stock) - alreadyAdded) * 100) / 100);
        if (quantity > availableToAdd) {
            quantity = availableToAdd;
            quantityAdjusted = true;
        }
        if (quantity <= 0) {
            setWholesaleStatus(`No remaining stock of ${product.name} is available to add.`);
            return;
        }
    }
    const nextQuantity = (existing ? existing.quantity : 0) + quantity;
    if (['vendor_return', 'factory_return'].includes(wholesaleTransactionTypeInput.value)) {
        const returnableQuantity = wholesaleReturnableQuantity(product.id);
        if (nextQuantity > returnableQuantity) {
            setWholesaleStatus(
                `Only ${returnableQuantity} ${product.unit} of ${product.name} were received from this account and are still returnable.`
            );
            return;
        }
        const returnableAmount = wholesaleReturnableAmount(product.id);
        const nextAmountCents = Math.round(nextQuantity * unitPrice * 100);
        if (nextAmountCents > Math.round(returnableAmount * 100)) {
            setWholesaleStatus(
                `The credit cannot exceed the remaining ${wholesaleMoney(returnableAmount)} for ${product.name}.`
            );
            return;
        }
    }
    if (wholesaleTransactionTypeInput.value === 'factory_return'
        && nextQuantity > Number(product.stock)) {
        setWholesaleStatus(`Only ${product.stock} ${product.unit} of ${product.name} are in stock.`);
        return;
    }
    if (existing) {
        existing.quantity = nextQuantity;
    } else {
        wholesaleCart.push({
            product_id: product.id,
            name: product.name,
            unit: product.unit,
            quantity,
            unit_price: unitPrice,
        });
    }
    if (!wholesaleCartTransactionType) {
        wholesaleCartTransactionType = wholesaleTransactionTypeInput.value;
    }
    document.getElementById('wholesale-quantity').value = '1';
    setWholesaleStatus(quantityAdjusted
        ? `Quantity adjusted to ${quantity} ${product.unit} to match available stock.`
        : '');
    renderWholesaleCart();
}

function renderWholesaleCart() {
    if (!wholesaleCart.length) {
        wholesaleCartBody.innerHTML = '<tr><td colspan="5">No products added.</td></tr>';
        document.getElementById('wholesale-transaction-total').textContent = wholesaleMoney(0);
        return;
    }
    let total = 0;
    wholesaleCartBody.innerHTML = wholesaleCart.map((item, index) => {
        const lineTotal = Math.round(item.quantity * item.unit_price * 100) / 100;
        total += lineTotal;
        return `
            <tr>
                <td>${wholesaleEscape(item.name)} (${wholesaleEscape(item.unit)})</td>
                <td><input class="wholesale-cart-quantity" data-index="${index}" type="number" min="0.01" step="0.01" value="${item.quantity}" aria-label="Quantity for ${wholesaleEscape(item.name)}"></td>
                <td><input class="wholesale-cart-price" data-index="${index}" type="number" min="0" step="0.01" value="${Number(item.unit_price).toFixed(2)}" aria-label="Unit price for ${wholesaleEscape(item.name)}"></td>
                <td>${wholesaleMoney(lineTotal)}</td>
                <td><button type="button" class="btn-secondary wholesale-remove-item" data-index="${index}">Remove</button></td>
            </tr>`;
    }).join('');
    document.getElementById('wholesale-transaction-total').textContent = wholesaleMoney(total);

    wholesaleCartBody.querySelectorAll('.wholesale-cart-quantity').forEach((input) => {
        input.addEventListener('change', () => updateWholesaleCartItem(input.dataset.index, 'quantity', input.value));
    });
    wholesaleCartBody.querySelectorAll('.wholesale-cart-price').forEach((input) => {
        input.addEventListener('change', () => updateWholesaleCartItem(input.dataset.index, 'unit_price', input.value));
    });
    wholesaleCartBody.querySelectorAll('.wholesale-remove-item').forEach((button) => {
        button.addEventListener('click', () => {
            wholesaleCart.splice(Number(button.dataset.index), 1);
            renderWholesaleCart();
        });
    });
}

function updateWholesaleCartItem(indexValue, field, rawValue) {
    const index = Number(indexValue);
    const item = wholesaleCart[index];
    const value = Number(rawValue);
    if (!item || !Number.isFinite(value)
        || (field === 'quantity' && value <= 0)
        || (field === 'unit_price' && (value < 0 || value >= 100000000))) {
        setWholesaleStatus('Quantity must be positive and prices must be valid.');
        renderWholesaleCart();
        return;
    }
    const product = wholesaleProducts.find((row) => String(row.id) === String(item.product_id));
    if (!product) {
        setWholesaleStatus('This product is no longer available.');
        renderWholesaleCart();
        return;
    }
    const nextQuantity = field === 'quantity' ? value : item.quantity;
    const nextUnitPrice = field === 'unit_price' ? value : item.unit_price;
    if (['vendor_return', 'factory_return'].includes(wholesaleTransactionTypeInput.value)) {
        const returnableQuantity = wholesaleReturnableQuantity(item.product_id);
        if (nextQuantity > returnableQuantity) {
            setWholesaleStatus(
                `Only ${returnableQuantity} ${product.unit} of ${product.name} are still returnable.`
            );
            renderWholesaleCart();
            return;
        }
        const returnableAmount = wholesaleReturnableAmount(item.product_id);
        if (Math.round(nextQuantity * nextUnitPrice * 100) > Math.round(returnableAmount * 100)) {
            setWholesaleStatus(
                `The credit cannot exceed the remaining ${wholesaleMoney(returnableAmount)} for ${product.name}.`
            );
            renderWholesaleCart();
            return;
        }
    }
    if (field === 'quantity') {
        if (wholesaleTransactionTypeInput.value === 'vendor_issue'
            && nextQuantity > Number(product.stock)) {
            const adjustedQuantity = Math.max(0, Math.round(Number(product.stock) * 100) / 100);
            if (adjustedQuantity <= 0) {
                setWholesaleStatus(`No stock of ${product.name} is available.`);
                renderWholesaleCart();
                return;
            }
            item.quantity = adjustedQuantity;
            setWholesaleStatus(`Quantity adjusted to ${adjustedQuantity} ${product.unit} to match available stock.`);
            renderWholesaleCart();
            return;
        }
        if (wholesaleTransactionTypeInput.value === 'factory_return'
            && nextQuantity > Number(product.stock)) {
            setWholesaleStatus(`Only ${product.stock} ${product.unit} of ${product.name} are in stock.`);
            renderWholesaleCart();
            return;
        }
    }
    item[field] = value;
    setWholesaleStatus('');
    renderWholesaleCart();
}

async function saveWholesaleParty(event) {
    event.preventDefault();
    const submitButton = wholesalePartyForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    wholesaleStatus.textContent = 'Saving account...';
    try {
        await wholesaleRequest('/api/wholesale/parties', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                party_type: wholesalePartyTypeInput.value,
                name: document.getElementById('wholesale-party-name').value.trim(),
                phone: document.getElementById('wholesale-party-phone').value.trim(),
                opening_balance: document.getElementById('wholesale-party-opening').value || '0',
                notes: document.getElementById('wholesale-party-notes').value.trim(),
            }),
        });
        wholesalePartyForm.reset();
        document.getElementById('wholesale-party-opening').value = '0';
        updateWholesaleOpeningLabel();
        await loadWholesalePage();
        wholesaleStatus.textContent = 'Account saved.';
    } catch (error) {
        wholesaleStatus.textContent = error.message || 'Could not save account.';
    } finally {
        submitButton.disabled = false;
    }
}

async function saveWholesaleTransaction(event) {
    event.preventDefault();
    if (!wholesaleCart.length) {
        setWholesaleStatus('Add at least one product before saving.');
        return;
    }
    const type = wholesaleTransactionTypeInput.value;
    const total = wholesaleCart.reduce(
        (sum, item) => sum + Math.round(item.quantity * item.unit_price * 100),
        0
    ) / 100;
    const paidNow = Number(document.getElementById('wholesale-paid-now').value || 0);
    const selectedParty = wholesaleParties.find(
        (party) => String(party.id) === wholesaleTransactionPartySelect.value
    );
    if (!selectedParty) {
        setWholesaleStatus('Choose a customer or factory account first.');
        return;
    }
    if (paidNow > total) {
        setWholesaleStatus('Paid now cannot be more than the transaction total.');
        return;
    }
    const action = {
        vendor_issue: 'issue this inventory to',
        factory_receipt: 'receive this inventory from',
        vendor_return: 'record this inventory returned by',
        factory_return: 'return this inventory to',
    }[type];
    if (!window.confirm(`Confirm ${action} ${selectedParty.name} for ${wholesaleMoney(total)}?`)) return;

    const submitButton = document.getElementById('wholesale-save-transaction-btn');
    submitButton.disabled = true;
    setWholesaleStatus('Saving transaction and updating stock...');
    try {
        await wholesaleRequest('/api/wholesale/transactions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                transaction_type: type,
                party_id: selectedParty.id,
                transaction_date: document.getElementById('wholesale-transaction-date').value,
                paid_now: paidNow,
                note: document.getElementById('wholesale-transaction-note').value.trim(),
                items: wholesaleCart.map((item) => ({
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                })),
            }),
        });
        wholesaleCart = [];
        wholesaleCartTransactionType = null;
        wholesaleTransactionForm.reset();
        document.getElementById('wholesale-transaction-date').value = wholesaleToday();
        document.getElementById('wholesale-paid-now').value = '0';
        updateWholesaleTransactionFields();
        renderWholesaleCart();
        await Promise.all([loadWholesalePage(), loadProducts(), loadStock(), loadSummary(), loadAudit()]);
        await openWholesaleAccount(selectedParty.id);
        setWholesaleStatus('Transaction saved. Stock and account balance are updated.');
    } catch (error) {
        setWholesaleStatus(error.message || 'Could not save transaction.');
    } finally {
        submitButton.disabled = false;
    }
}

function updateWholesalePaymentBalance() {
    const party = wholesaleParties.find(
        (item) => String(item.id) === wholesalePaymentPartySelect.value
    );
    const text = document.getElementById('wholesale-payment-balance');
    if (!party) {
        text.textContent = 'Choose an account to see its current balance.';
        return;
    }
    text.textContent = party.balance < 0
        ? `Current account credit: ${wholesaleMoney(Math.abs(party.balance))}.`
        : `Current outstanding balance: ${wholesaleMoney(party.balance)}.`;
}

async function saveWholesalePayment(event) {
    event.preventDefault();
    const partyId = wholesalePaymentPartySelect.value;
    if (!partyId) {
        setWholesaleStatus('Choose the customer or factory account for this payment.');
        return;
    }
    const submitButton = wholesalePaymentForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    setWholesaleStatus('Saving payment...');
    try {
        await wholesaleRequest('/api/wholesale/payments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                party_id: Number(partyId),
                payment_date: document.getElementById('wholesale-payment-date').value,
                amount: document.getElementById('wholesale-payment-amount').value,
                note: document.getElementById('wholesale-payment-note').value.trim(),
            }),
        });
        wholesalePaymentForm.reset();
        document.getElementById('wholesale-payment-date').value = wholesaleToday();
        await loadWholesalePage();
        await openWholesaleAccount(partyId);
        setWholesaleStatus('Payment saved. The account balance is updated.');
    } catch (error) {
        setWholesaleStatus(error.message || 'Could not save payment.');
    } finally {
        submitButton.disabled = false;
    }
}

function wholesaleBalanceLabel(balance) {
    const amount = Number(balance) || 0;
    if (amount < 0) return `Credit ${wholesaleMoney(Math.abs(amount))}`;
    return wholesaleMoney(amount);
}

function renderWholesaleAccounts() {
    const typeFilter = document.getElementById('wholesale-account-filter').value;
    const search = document.getElementById('wholesale-account-search').value.trim().toLowerCase();
    const filtered = wholesaleParties.filter((party) => {
        if (typeFilter !== 'all' && party.party_type !== typeFilter) return false;
        return !search || `${party.name} ${party.phone || ''} ${party.party_type}`.toLowerCase().includes(search);
    });
    if (!filtered.length) {
        wholesaleAccountsBody.innerHTML = '<tr><td colspan="4">No matching accounts yet.</td></tr>';
        return;
    }
    wholesaleAccountsBody.innerHTML = filtered.map((party) => `
        <tr>
            <td>${wholesaleEscape(party.name)}${party.phone ? `<br><span class="muted-text">${wholesaleEscape(party.phone)}</span>` : ''}</td>
            <td>${party.party_type === 'vendor' ? 'Customer' : 'Factory'}</td>
            <td class="${party.balance < 0 ? 'wholesale-balance-credit' : 'wholesale-balance-due'}">${wholesaleBalanceLabel(party.balance)}</td>
            <td><button type="button" class="btn-primary wholesale-open-account" data-party-id="${party.id}">Open account</button></td>
        </tr>
    `).join('');
    wholesaleAccountsBody.querySelectorAll('.wholesale-open-account').forEach((button) => {
        button.addEventListener('click', () => openWholesaleAccount(button.dataset.partyId));
    });
}

async function openWholesaleAccount(partyId) {
    const party = wholesaleParties.find((item) => String(item.id) === String(partyId));
    if (!party) {
        wholesaleStatus.textContent = 'This account could not be found.';
        return;
    }
    if (wholesaleCurrentProfilePartyId
        && String(wholesaleCurrentProfilePartyId) !== String(party.id)
        && hasPendingWholesaleEntry()) {
        if (!window.confirm('Switching accounts will discard the unsaved inventory or payment details. Continue?')) {
            document.getElementById('wholesale-profile-switcher').value = String(wholesaleCurrentProfilePartyId);
            return;
        }
        resetWholesaleEntryForms();
    }
    wholesaleCurrentProfilePartyId = party.id;
    wholesaleProfileProducts = [];
    wholesaleDirectoryView.hidden = true;
    wholesaleAccountWorkspace.hidden = false;
    wholesalePageHeader.hidden = true;
    wholesaleProfileStatus.textContent = 'Loading account details...';
    document.getElementById('wholesale-profile-return-warning').hidden = true;
    document.getElementById('wholesale-profile-products-body').innerHTML = '';
    document.getElementById('wholesale-profile-activity-body').innerHTML = '';
    wholesaleTransactionTypeInput.value = party.party_type === 'vendor' ? 'vendor_issue' : 'factory_receipt';
    updateWholesaleTransactionFields();
    renderWholesaleProducts();
    wholesaleTransactionPartySelect.value = String(party.id);
    wholesaleTransactionPartySelect.disabled = true;
    wholesalePaymentPartySelect.value = String(party.id);
    wholesalePaymentPartySelect.disabled = true;
    updateWholesalePaymentBalance();
    wholesaleAccountWorkspace.scrollIntoView({ behavior: 'smooth', block: 'start' });

    try {
        const [profile, activity] = await Promise.all([
            wholesaleRequest(`/api/wholesale/parties/${partyId}/profile`),
            wholesaleRequest(`/api/wholesale/activity?party_id=${partyId}`),
        ]);
        renderWholesaleProfile(profile);
        renderWholesaleProfileActivity(activity);
        wholesaleProfileStatus.textContent = '';
    } catch (error) {
        console.error(error);
        wholesaleProfileStatus.textContent = error.message || 'Could not load this account.';
    }
}

function renderWholesaleProfile(profile) {
    const { party, products } = profile;
    wholesaleProfileProducts = products;
    const invalidReturns = products.filter(
        (product) => Number(product.net_quantity) < 0 || Number(product.net_amount) < -0.005
    );
    const returnWarning = document.getElementById('wholesale-profile-return-warning');
    returnWarning.hidden = invalidReturns.length === 0;
    if (invalidReturns.length) {
        returnWarning.textContent =
            'Some older returns exceed the products or credit recorded for this account. They remain in the statement, but no further returns are allowed for those products until the history is corrected.';
    }
    const vendor = party.party_type === 'vendor';
    const typeLabel = vendor ? 'Customer account' : 'Factory / supplier account';
    const itemLabel = vendor ? 'Inventory issued to customer' : 'Inventory received from factory';
    const paymentLabel = vendor ? 'Money received' : 'Money paid';

    document.getElementById('wholesale-profile-type').textContent = typeLabel;
    document.getElementById('wholesale-profile-name').textContent = party.name;
    document.getElementById('wholesale-profile-contact').textContent =
        [party.phone, party.notes].filter(Boolean).join(' · ') || 'No contact details or notes';
    document.getElementById('wholesale-profile-opening').textContent = wholesaleMoney(party.opening_balance);
    document.getElementById('wholesale-profile-charge-label').textContent = itemLabel;
    document.getElementById('wholesale-profile-charges').textContent = wholesaleMoney(
        vendor ? party.vendor_issues : party.factory_receipts
    );
    document.getElementById('wholesale-profile-returns').textContent = wholesaleMoney(
        vendor ? party.vendor_returns : party.factory_returns
    );
    document.getElementById('wholesale-profile-payment-label').textContent = paymentLabel;
    document.getElementById('wholesale-profile-payments').textContent = wholesaleMoney(party.payments);
    document.getElementById('wholesale-profile-balance').textContent = wholesaleBalanceLabel(party.balance);
    document.getElementById('wholesale-profile-products-title').textContent = vendor
        ? 'Products given to this customer'
        : 'Products received from this factory';
    document.getElementById('wholesale-profile-quantity-label').textContent = vendor ? 'Qty given' : 'Qty received';

    const body = document.getElementById('wholesale-profile-products-body');
    if (!products.length) {
        body.innerHTML = '<tr><td colspan="5">No products recorded for this account yet.</td></tr>';
    } else {
        body.innerHTML = products.map((product) => `
            <tr>
                <td>${wholesaleEscape(product.product_name)}</td>
                <td>${wholesaleEscape(product.quantity_received)} ${wholesaleEscape(product.unit)}</td>
                <td>${wholesaleEscape(product.quantity_returned)} ${wholesaleEscape(product.unit)}</td>
                <td>${wholesaleEscape(product.net_quantity)} ${wholesaleEscape(product.unit)}</td>
                <td>${wholesaleMoney(product.net_amount)}</td>
            </tr>
        `).join('');
    }
    document.getElementById('wholesale-profile-switcher').value = String(party.id);
    renderWholesaleProducts();
}

function renderWholesaleProfileActivity(activity) {
    const body = document.getElementById('wholesale-profile-activity-body');
    if (!activity.length) {
        body.innerHTML = '<tr><td colspan="6">No account activity recorded yet.</td></tr>';
        return;
    }
    let balance = 0;
    const rows = activity.map((entry) => {
        balance = Math.round((balance + wholesaleBalanceDelta(entry)) * 100) / 100;
        return { ...entry, running_balance: balance };
    }).reverse();
    body.innerHTML = rows.map((entry) => {
        const delta = wholesaleBalanceDelta(entry);
        const isTransaction = entry.entry_type === 'transaction';
        return `
            <tr>
                <td>${wholesaleDate(entry.entry_date)}</td>
                <td>${wholesaleActivityLabel(entry)}${entry.note ? `<br><span class="muted-text">${wholesaleEscape(entry.note)}</span>` : ''}</td>
                <td>${delta > 0 ? wholesaleMoney(delta) : '—'}</td>
                <td>${delta < 0 ? wholesaleMoney(Math.abs(delta)) : '—'}</td>
                <td class="${entry.running_balance < 0 ? 'wholesale-balance-credit' : 'wholesale-balance-due'}">${wholesaleBalanceLabel(entry.running_balance)}</td>
                <td>${isTransaction ? `<button type="button" class="btn-secondary wholesale-view-transaction" data-transaction-id="${entry.id}">Details</button>` : ''}</td>
            </tr>`;
    }).join('');
    body.querySelectorAll('.wholesale-view-transaction').forEach((button) => {
        button.addEventListener('click', () => viewWholesaleTransaction(button.dataset.transactionId));
    });
}

function closeWholesaleAccount() {
    if (hasPendingWholesaleEntry()
        && !window.confirm('Leaving this account will discard the unsaved inventory or payment details. Continue?')) {
        return;
    }
    resetWholesaleEntryForms();
    wholesaleCurrentProfilePartyId = null;
    wholesaleAccountWorkspace.hidden = true;
    wholesaleDirectoryView.hidden = false;
    wholesalePageHeader.hidden = false;
    wholesaleTransactionPartySelect.disabled = false;
    wholesalePaymentPartySelect.disabled = false;
    updateWholesaleTransactionFields();
    wholesaleDirectoryView.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function hasPendingWholesaleEntry() {
    return wholesaleCart.length > 0
        || Boolean(wholesaleProductSelect.value)
        || Boolean(document.getElementById('wholesale-unit-price').value)
        || Boolean(document.getElementById('wholesale-transaction-note').value.trim())
        || Number(document.getElementById('wholesale-paid-now').value) > 0
        || Number(document.getElementById('wholesale-payment-amount').value) > 0
        || Boolean(document.getElementById('wholesale-payment-note').value.trim());
}

function resetWholesaleEntryForms() {
    wholesaleCart = [];
    wholesaleCartTransactionType = null;
    wholesaleTransactionForm.reset();
    document.getElementById('wholesale-transaction-date').value = wholesaleToday();
    document.getElementById('wholesale-paid-now').value = '0';
    wholesalePaymentForm.reset();
    document.getElementById('wholesale-payment-date').value = wholesaleToday();
    renderWholesaleCart();
}

function wholesaleBalanceDelta(entry) {
    if (entry.entry_type === 'opening') return Number(entry.amount);
    if (entry.entry_type === 'payment') return -Number(entry.amount);
    if (['vendor_issue', 'factory_receipt'].includes(entry.entry_kind)) return Number(entry.amount);
    return -Number(entry.amount);
}

function wholesaleActivityLabel(entry) {
    const labels = {
        opening_balance: 'Starting balance',
        vendor_issue: 'Inventory issued to customer',
        factory_receipt: 'Inventory received from factory',
        vendor_return: 'Inventory returned by customer',
        factory_return: 'Inventory returned to factory',
        received: 'Payment received',
        paid: 'Payment made',
    };
    return labels[entry.entry_kind] || 'Account activity';
}

function renderWholesaleActivity() {
    if (!wholesaleActivity.length) {
        wholesaleActivityBody.innerHTML = '<tr><td colspan="7">No account activity yet.</td></tr>';
        wholesaleActivityPagination.innerHTML = '';
        return;
    }
    const balances = new Map();
    const rows = wholesaleActivity.map((entry) => {
        const balance = (balances.get(String(entry.party_id)) || 0) + wholesaleBalanceDelta(entry);
        balances.set(String(entry.party_id), balance);
        return { ...entry, running_balance: Math.round(balance * 100) / 100 };
    }).reverse();
    const partyFilter = document.getElementById('wholesale-activity-party-filter').value;
    const search = document.getElementById('wholesale-activity-search').value.trim().toLowerCase();
    const filtered = rows.filter((entry) => {
        if (partyFilter !== 'all' && String(entry.party_id) !== partyFilter) return false;
        const text = `${entry.party_name} ${wholesaleActivityLabel(entry)} ${entry.note || ''} ${entry.id}`.toLowerCase();
        return !search || text.includes(search);
    });
    if (!filtered.length) {
        wholesaleActivityBody.innerHTML = '<tr><td colspan="7">No matching activity.</td></tr>';
        wholesaleActivityPagination.innerHTML = '';
        return;
    }
    const totalPages = Math.ceil(filtered.length / wholesaleActivityPageSize);
    wholesaleActivityPage = Math.min(wholesaleActivityPage, totalPages);
    const firstIndex = (wholesaleActivityPage - 1) * wholesaleActivityPageSize;
    const pageRows = filtered.slice(firstIndex, firstIndex + wholesaleActivityPageSize);
    wholesaleActivityBody.innerHTML = pageRows.map((entry) => {
        const delta = wholesaleBalanceDelta(entry);
        const isTransaction = entry.entry_type === 'transaction';
        return `
            <tr>
                <td>${wholesaleDate(entry.entry_date)}</td>
                <td>${wholesaleEscape(entry.party_name)}</td>
                <td>${wholesaleActivityLabel(entry)}${entry.note ? `<br><span class="muted-text">${wholesaleEscape(entry.note)}</span>` : ''}</td>
                <td>${delta > 0 ? wholesaleMoney(delta) : '—'}</td>
                <td>${delta < 0 ? wholesaleMoney(Math.abs(delta)) : '—'}</td>
                <td class="${entry.running_balance < 0 ? 'wholesale-balance-credit' : 'wholesale-balance-due'}">${wholesaleBalanceLabel(entry.running_balance)}</td>
                <td>${isTransaction ? `<button type="button" class="btn-secondary wholesale-view-transaction" data-transaction-id="${entry.id}">Details</button>` : ''}</td>
            </tr>`;
    }).join('');
    wholesaleActivityBody.querySelectorAll('.wholesale-view-transaction').forEach((button) => {
        button.addEventListener('click', () => viewWholesaleTransaction(button.dataset.transactionId));
    });
    const lastIndex = Math.min(firstIndex + pageRows.length, filtered.length);
    wholesaleActivityPagination.innerHTML = `
        <span class="wholesale-pagination-range">Showing ${firstIndex + 1}-${lastIndex} of ${filtered.length}</span>
        <div class="wholesale-pagination-controls">
            <button type="button" class="page-btn" data-page-direction="-1" aria-label="Previous account history page">Previous</button>
            <span aria-live="polite">Page ${wholesaleActivityPage} of ${totalPages}</span>
            <button type="button" class="page-btn" data-page-direction="1" aria-label="Next account history page">Next</button>
        </div>`;
    const previousButton = wholesaleActivityPagination.querySelector('[data-page-direction="-1"]');
    const nextButton = wholesaleActivityPagination.querySelector('[data-page-direction="1"]');
    previousButton.disabled = wholesaleActivityPage === 1;
    nextButton.disabled = wholesaleActivityPage === totalPages;
    previousButton.addEventListener('click', () => {
        wholesaleActivityPage -= 1;
        renderWholesaleActivity();
    });
    nextButton.addEventListener('click', () => {
        wholesaleActivityPage += 1;
        renderWholesaleActivity();
    });
}

async function viewWholesaleTransaction(transactionId) {
    try {
        const data = await wholesaleRequest(`/api/wholesale/transactions/${transactionId}`);
        const transaction = data.transaction;
        const labels = {
            vendor_issue: 'Customer issue',
            factory_receipt: 'Factory receipt',
            vendor_return: 'Customer return',
            factory_return: 'Factory return',
        };
        wholesaleDetailsContent.innerHTML = `
            <h3>${labels[transaction.transaction_type]} #${transaction.id}</h3>
            <div class="wholesale-details-meta">
                <p><strong>Account:</strong> ${wholesaleEscape(transaction.party_name)}</p>
                <p><strong>Date:</strong> ${wholesaleDate(transaction.transaction_date)}</p>
                ${transaction.note ? `<p><strong>Note:</strong> ${wholesaleEscape(transaction.note)}</p>` : ''}
            </div>
            <div class="table-wrap">
                <table class="data-table">
                    <thead><tr><th>Product</th><th>Quantity</th><th>Price / unit</th><th>Total</th></tr></thead>
                    <tbody>${data.items.map((item) => `
                        <tr>
                            <td>${wholesaleEscape(item.product_name)}</td>
                            <td>${item.quantity} ${wholesaleEscape(item.unit)}</td>
                            <td>${wholesaleMoney(item.unit_price)}</td>
                            <td>${wholesaleMoney(item.line_total)}</td>
                        </tr>`).join('')}
                    </tbody>
                </table>
            </div>
            <p class="order-total"><strong>Total:</strong> ${wholesaleMoney(transaction.total_amount)}</p>`;
        wholesaleDetailsModal.style.display = 'block';
        wholesaleDetailsModal.setAttribute('aria-hidden', 'false');
    } catch (error) {
        setWholesaleStatus(error.message || 'Could not load transaction details.');
    }
}

function closeWholesaleDetails() {
    wholesaleDetailsModal.style.display = 'none';
    wholesaleDetailsModal.setAttribute('aria-hidden', 'true');
}
