import {
  calculateCustomerMonthSummary,
  calculateVendorFinancials,
  compareBillsAscending,
  generateVendorAuditTimeline,
} from '../src/core/ledger';
import {
  generateCustomerMonthlyPDF,
  generateVendorLifetimeAuditPDF,
} from '../src/core/pdf';
import { mergeAllSyncData } from '../src/core/sync';
import { defaultStorage } from '../src/storage/local-storage';
import { Bill } from '../src/core/types';

const renderedTexts: string[] = [];
const savedFilenames: string[] = [];

jest.mock('jspdf', () => {
  const actual = jest.requireActual('jspdf');
  const RealJsPDF = actual.jsPDF;
  return {
    ...actual,
    jsPDF: jest.fn().mockImplementation((...args: any[]) => {
      const instance = new RealJsPDF(...args);
      const origText = instance.text.bind(instance);
      instance.text = (text: any, ...rest: any[]) => {
        if (typeof text === 'string') renderedTexts.push(text);
        return origText(text, ...rest);
      };
      instance.save = (filename?: string) => {
        if (typeof filename === 'string') savedFilenames.push(filename);
        return instance;
      };
      return instance;
    }),
  };
});

describe('Ascending Bill Ordering & PDF Export Tests', () => {
  beforeEach(async () => {
    await defaultStorage.clearAll();
  });

  test('compareBillsAscending orders oldest date and timestamp first', () => {
    const bills: Bill[] = [
      {
        id: 'b3',
        type: 'sale',
        entityName: 'Alpha',
        billNumber: 'B3',
        date: '2026-10-20',
        amount: 300,
        createdAt: '2026-10-20T10:00:00Z',
        updatedAt: '2026-10-20T10:00:00Z',
      },
      {
        id: 'b2',
        type: 'sale',
        entityName: 'Alpha',
        billNumber: 'B2',
        date: '2026-10-05',
        amount: 200,
        createdAt: '2026-10-05T14:00:00Z',
        updatedAt: '2026-10-05T14:00:00Z',
      },
      {
        id: 'b1',
        type: 'sale',
        entityName: 'Alpha',
        billNumber: 'B1',
        date: '2026-10-05',
        amount: 100,
        createdAt: '2026-10-05T09:00:00Z',
        updatedAt: '2026-10-05T09:00:00Z',
      },
    ];

    const sorted = [...bills].sort(compareBillsAscending);
    expect(sorted.map((b) => b.id)).toEqual(['b1', 'b2', 'b3']);
  });

  test('Customer monthly summary, vendor financials, storage, and sync return bills ascending', async () => {
    await defaultStorage.addBill({
      type: 'sale',
      entityName: 'Crescent Mart',
      billNumber: 'S-20',
      date: '2026-11-20',
      amount: 2000,
    });
    await defaultStorage.addBill({
      type: 'sale',
      entityName: 'Crescent Mart',
      billNumber: 'S-02',
      date: '2026-11-02',
      amount: 1000,
    });
    await defaultStorage.addBill({
      type: 'purchase',
      entityName: 'Orchard Farms',
      billNumber: 'P-18',
      date: '2026-11-18',
      amount: 4000,
    });
    await defaultStorage.addBill({
      type: 'purchase',
      entityName: 'Orchard Farms',
      billNumber: 'P-03',
      date: '2026-11-03',
      amount: 3000,
    });

    const allBills = await defaultStorage.getBills();
    expect(allBills.map((b) => b.billNumber)).toEqual(['S-02', 'P-03', 'P-18', 'S-20']);

    const customerSummary = calculateCustomerMonthSummary('Crescent Mart', '2026-11', allBills, []);
    expect(customerSummary.bills.map((b) => b.billNumber)).toEqual(['S-02', 'S-20']);

    const vendorSummary = calculateVendorFinancials('v_any', 'Orchard Farms', allBills, []);
    expect(vendorSummary.bills?.map((b) => b.billNumber)).toEqual(['P-03', 'P-18']);

    const merged = mergeAllSyncData(
      { bills: [allBills[3]], settlements: [], vendors: [], vendorPayments: [] },
      { bills: [allBills[0]], settlements: [], vendors: [], vendorPayments: [] }
    );
    expect(merged.bills.map((b) => b.billNumber)).toEqual(['S-02', 'S-20']);
  });

  test('Customer and Vendor PDF exports generate documents in ascending chronological order', async () => {
    renderedTexts.length = 0;
    savedFilenames.length = 0;

    const customerBills: Bill[] = [
      {
        id: 'c2',
        type: 'sale',
        entityName: 'Beta Fruits',
        billNumber: 'INV-LATE',
        date: '2026-11-25',
        amount: 1500,
        createdAt: '2026-11-25T10:00:00Z',
        updatedAt: '2026-11-25T10:00:00Z',
      },
      {
        id: 'c1',
        type: 'sale',
        entityName: 'Beta Fruits',
        billNumber: 'INV-EARLY',
        date: '2026-11-04',
        amount: 750,
        createdAt: '2026-11-04T10:00:00Z',
        updatedAt: '2026-11-04T10:00:00Z',
      },
    ];

    await generateCustomerMonthlyPDF('Beta Fruits', '2026-11', customerBills, 'UNPAID');
    expect(savedFilenames).toContain('MK_Beta_Fruits_2026-11.pdf');

    const earlyIdx = renderedTexts.indexOf('INV-EARLY');
    const lateIdx = renderedTexts.indexOf('INV-LATE');
    expect(earlyIdx).toBeGreaterThan(-1);
    expect(lateIdx).toBeGreaterThan(earlyIdx);

    renderedTexts.length = 0;

    const vendorBills: Bill[] = [
      {
        id: 'vb2',
        type: 'purchase',
        entityName: 'Himalaya Orchards',
        vendorId: 'v_him',
        billNumber: 'VB-200',
        date: '2026-11-22',
        amount: 9000,
        createdAt: '2026-11-22T10:00:00Z',
        updatedAt: '2026-11-22T10:00:00Z',
      },
      {
        id: 'vb1',
        type: 'purchase',
        entityName: 'Himalaya Orchards',
        vendorId: 'v_him',
        billNumber: 'VB-100',
        date: '2026-11-02',
        amount: 5000,
        createdAt: '2026-11-02T10:00:00Z',
        updatedAt: '2026-11-02T10:00:00Z',
      },
    ];

    const timeline = generateVendorAuditTimeline('v_him', 'Himalaya Orchards', vendorBills, []);
    await generateVendorLifetimeAuditPDF(
      'Himalaya Orchards',
      '+91 9000000000',
      14000,
      0,
      14000,
      timeline
    );

    expect(savedFilenames).toContain('MK_Vendor_Himalaya_Orchards_Audit.pdf');
    const vbEarlyIdx = renderedTexts.findIndex((t) => t.includes('VB-100'));
    const vbLateIdx = renderedTexts.findIndex((t) => t.includes('VB-200'));
    expect(vbEarlyIdx).toBeGreaterThan(-1);
    expect(vbLateIdx).toBeGreaterThan(vbEarlyIdx);
  });
});
