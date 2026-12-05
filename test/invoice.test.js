'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');

test('invoice GST breakdown and total match the order pricing result', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 300, qty: 2 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 450, qty: 1 }
  ];
  var billedTotals = pricing.computeTotals(items, 'SAVE10');
  var billedOrder = {
    id: 1009,
    coupon: 'SAVE10',
    subtotal: billedTotals.subtotal,
    discount: billedTotals.discount,
    tax: billedTotals.tax,
    total: billedTotals.total,
    items: items
  };

  var figures = invoice.computeInvoiceFigures(billedOrder);

  assert.equal(figures.subtotal, billedOrder.subtotal);
  assert.equal(figures.discount, billedOrder.discount);
  assert.equal(figures.tax, billedOrder.tax);
  assert.equal(figures.total, billedOrder.total);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }),
    billedTotals.lines.map(function (line) { return line.tax; }));
});

test('CURRENT BEHAVIOUR: order pricing uses the HSN slab and discounts before tax', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 300, qty: 2 }
  ];

  var totals = pricing.computeTotals(items, 'SAVE10');

  assert.deepEqual(totals, {
    subtotal: 600,
    discount: 60,
    taxable: 540,
    tax: 27,
    cgst: 13.5,
    sgst: 13.5,
    total: 567,
    lines: [
      {
        id: 1,
        name: 'Rice',
        hsn: '1006',
        gstPercent: 5,
        gross: 600,
        discount: 60,
        taxable: 540,
        tax: 27,
        net: 567
      }
    ]
  });
});

test('invoice uses HSN slab and matches the billed order total', function () {
  var billedOrder = {
    id: 1001,
    coupon: '',
    subtotal: 600,
    discount: 0,
    tax: 30,
    total: 630,
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 300, qty: 2 }
    ]
  };

  var figures = invoice.computeInvoiceFigures(billedOrder);

  assert.deepEqual(figures, {
    subtotal: 600,
    discount: 0,
    tax: 30,
    cgst: 15,
    sgst: 15,
    total: 630,
    rows: [
      {
        name: 'Rice',
        sku: '-',
        hsn: '1006',
        qty: 2,
        price: 300,
        gstPercent: 5,
        line: 600,
        lineTax: 30
      }
    ]
  });
  assert.equal(figures.total, billedOrder.total);
});

test('invoice applies SAVE10 to subtotal and respects the pricing discount cap', function () {
  var billedOrder = {
    id: 1002,
    coupon: 'SAVE10',
    subtotal: 2000,
    discount: 150,
    tax: 92.5,
    total: 1942.5,
    items: [
      { id: 2, name: 'Rice', hsn: '1006', price: 1000, qty: 2 }
    ]
  };

  var priced = pricing.computeTotals(billedOrder.items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures(billedOrder);

  assert.equal(priced.discount, 150);
  assert.equal(priced.tax, 92.5);
  assert.equal(priced.total, 1942.5);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 92.5);
  assert.equal(figures.cgst, 46.25);
  assert.equal(figures.sgst, 46.25);
  assert.equal(figures.total, 1942.5);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 92.5);
  assert.equal(figures.total, billedOrder.total);
});
