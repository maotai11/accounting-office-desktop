export type CalculatorType =
  | 'labor_insurance'
  | 'health_insurance'
  | 'labor_pension'
  | 'withholding_basic'
  | 'vat_basic';

export interface CalculationOutput {
  inputSummary: Record<string, string | number>;
  details: Array<{ label: string; value: string | number }>;
  finalResult: Record<string, string | number>;
}

function toNumber(value: unknown, field: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${field} 必須為 0 以上的數字`);
  }
  return parsed;
}

function round(value: number): number {
  return Math.round(value);
}

function calculateLaborInsurance(input: Record<string, unknown>, rule: Record<string, unknown>): CalculationOutput {
  const monthlySalary = toNumber(input.monthlySalary, '月投保薪資');
  const cap = toNumber(rule.laborInsuranceLevelCap ?? monthlySalary, '勞保級距上限');
  const employeeRate = toNumber(rule.employeeRate, '勞保勞工費率');
  const employerRate = toNumber(rule.employerRate, '勞保雇主費率');

  const base = Math.min(monthlySalary, cap);
  const employeePremium = round(base * employeeRate);
  const employerPremium = round(base * employerRate);

  return {
    inputSummary: {
      月投保薪資: monthlySalary,
      公式上限: cap
    },
    details: [
      { label: '勞工費率', value: `${(employeeRate * 100).toFixed(2)}%` },
      { label: '雇主費率', value: `${(employerRate * 100).toFixed(2)}%` },
      { label: '計算基數', value: base }
    ],
    finalResult: {
      勞工負擔保費: employeePremium,
      雇主負擔保費: employerPremium,
      合計保費: employeePremium + employerPremium
    }
  };
}

function calculateHealthInsurance(input: Record<string, unknown>, rule: Record<string, unknown>): CalculationOutput {
  const monthlySalary = toNumber(input.monthlySalary, '月投保薪資');
  const dependents = toNumber(input.dependents ?? 0, '眷屬人數');
  const employeeRate = toNumber(rule.employeeRate, '健保勞工費率');
  const employerRate = toNumber(rule.employerRate, '健保雇主費率');

  const base = monthlySalary * (1 + dependents);
  const employeePremium = round(base * employeeRate);
  const employerPremium = round(monthlySalary * employerRate);

  return {
    inputSummary: {
      月投保薪資: monthlySalary,
      眷屬人數: dependents
    },
    details: [
      { label: '健保勞工費率', value: `${(employeeRate * 100).toFixed(2)}%` },
      { label: '健保雇主費率', value: `${(employerRate * 100).toFixed(2)}%` },
      { label: '勞工計算基數', value: base }
    ],
    finalResult: {
      勞工負擔保費: employeePremium,
      雇主負擔保費: employerPremium,
      合計保費: employeePremium + employerPremium
    }
  };
}

function calculateLaborPension(input: Record<string, unknown>, rule: Record<string, unknown>): CalculationOutput {
  const monthlySalary = toNumber(input.monthlySalary, '月提繳工資');
  const employerRate = toNumber(rule.employerRate, '勞退提繳率');

  const employerContribution = round(monthlySalary * employerRate);

  return {
    inputSummary: {
      月提繳工資: monthlySalary
    },
    details: [{ label: '提繳率', value: `${(employerRate * 100).toFixed(2)}%` }],
    finalResult: {
      雇主提繳金額: employerContribution
    }
  };
}

function calculateWithholding(input: Record<string, unknown>, rule: Record<string, unknown>): CalculationOutput {
  const monthlySalary = toNumber(input.monthlySalary, '月薪資');
  const allowance = toNumber(rule.exemption ?? 0, '免稅額');
  const brackets = Array.isArray(rule.brackets) ? (rule.brackets as Array<Record<string, unknown>>) : [];

  if (brackets.length === 0) {
    throw new Error('薪資扣繳規則缺少級距設定');
  }

  const taxableIncome = Math.max(monthlySalary - allowance, 0);
  const bracket =
    brackets.find((item) => taxableIncome <= Number(item.upTo)) ?? brackets[brackets.length - 1];

  const rate = toNumber(bracket.rate, '扣繳稅率');
  const quickDeduction = toNumber(bracket.quickDeduction ?? 0, '速算扣除數');

  const withholdingTax = Math.max(round(taxableIncome * rate - quickDeduction), 0);

  return {
    inputSummary: {
      月薪資: monthlySalary,
      免稅額: allowance
    },
    details: [
      { label: '應稅所得', value: taxableIncome },
      { label: '適用稅率', value: `${(rate * 100).toFixed(2)}%` },
      { label: '速算扣除數', value: quickDeduction }
    ],
    finalResult: {
      應扣繳稅額: withholdingTax
    }
  };
}

function calculateVat(input: Record<string, unknown>, rule: Record<string, unknown>): CalculationOutput {
  const taxableSales = toNumber(input.taxableSales, '銷項金額');
  const taxablePurchases = toNumber(input.taxablePurchases, '進項金額');
  const taxRate = toNumber(rule.taxRate, '營業稅稅率');

  const outputVat = round(taxableSales * taxRate);
  const inputVat = round(taxablePurchases * taxRate);
  const vatPayable = outputVat - inputVat;

  return {
    inputSummary: {
      銷項金額: taxableSales,
      進項金額: taxablePurchases
    },
    details: [{ label: '稅率', value: `${(taxRate * 100).toFixed(2)}%` }],
    finalResult: {
      銷項稅額: outputVat,
      進項稅額: inputVat,
      '應納(留抵)稅額': vatPayable
    }
  };
}

export function calculateByType(
  calculatorType: CalculatorType,
  input: Record<string, unknown>,
  rule: Record<string, unknown>
): CalculationOutput {
  switch (calculatorType) {
    case 'labor_insurance':
      return calculateLaborInsurance(input, rule);
    case 'health_insurance':
      return calculateHealthInsurance(input, rule);
    case 'labor_pension':
      return calculateLaborPension(input, rule);
    case 'withholding_basic':
      return calculateWithholding(input, rule);
    case 'vat_basic':
      return calculateVat(input, rule);
    default:
      throw new Error('不支援的計算器類型');
  }
}
