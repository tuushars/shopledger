const test = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

function assertInvoiceMatchesCheckout(order) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(printed.subtotal, billed.subtotal);
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.cgst, billed.cgst);
  assert.equal(printed.sgst, billed.sgst);
  assert.equal(printed.total, billed.total);
  assert.deepEqual(
    printed.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    }),
    billed.lines.map(function (line) {
      return { gstPercent: line.gstPercent, lineTax: line.tax };
    })
  );
}

test('invoice matches checkout HSN GST and totals for a no-coupon order', () => {
  const order = {
    id: 9001,
    coupon: '',
    items: [{ id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 }]
  };

  assertInvoiceMatchesCheckout(order);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.rows[0].gstPercent, 5);
  assert.equal(printed.tax, 32);
  assert.equal(printed.cgst, 16);
  assert.equal(printed.sgst, 16);
  assert.equal(printed.total, 672);
});

test('invoice matches checkout HSN GST and capped coupon discount', () => {
  const order = {
    id: 9002,
    coupon: 'SAVE10',
    items: [{ id: 5, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }]
  };

  assertInvoiceMatchesCheckout(order);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.discount, 150);
  assert.equal(printed.tax, 104.5);
  assert.equal(printed.cgst, 52.25);
  assert.equal(printed.sgst, 52.25);
  assert.equal(printed.total, 2194.5);
});

test('invoice render has no reconciliation warning when its order total matches checkout', () => {
  const order = {
    id: 9003,
    date: '01/01/2026',
    customer: 'In-memory customer',
    paymentMode: 'cash',
    status: 'completed',
    coupon: '',
    total: 672,
    items: [{ id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 }]
  };

  const html = invoice.render(order);

  assert.match(html, /5%<\/td><td class="r">₹32\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹672\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
