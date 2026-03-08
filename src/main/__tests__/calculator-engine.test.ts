import { describe, expect, it } from 'vitest';
import { calculateByType } from '../services/calculator-engine';

describe('calculator engine', () => {
  it('應可計算勞保費', () => {
    const result = calculateByType('labor_insurance', { monthlySalary: 40000 }, {
      employeeRate: 0.11,
      employerRate: 0.07,
      laborInsuranceLevelCap: 45800
    });

    expect(Number(result.finalResult['勞工負擔保費'])).toBeGreaterThan(0);
    expect(Number(result.finalResult['雇主負擔保費'])).toBeGreaterThan(0);
  });

  it('應可計算營業稅基本試算', () => {
    const result = calculateByType('vat_basic', {
      taxableSales: 300000,
      taxablePurchases: 120000
    }, {
      taxRate: 0.05
    });

    expect(result.finalResult['銷項稅額']).toBe(15000);
    expect(result.finalResult['進項稅額']).toBe(6000);
    expect(result.finalResult['應納(留抵)稅額']).toBe(9000);
  });
});
