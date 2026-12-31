export const SERVICE_PRICES = {
  wash: 15000,
  wash_dry: 20000,
  wash_iron: 30000,
};

export function calculateOrderTotal(service, weight, express = false) {
  const unitPrice = SERVICE_PRICES[service];
  const numericWeight = Number(weight);
  if (!unitPrice || !Number.isFinite(numericWeight) || numericWeight <= 0) {
    return 0;
  }
  let total = unitPrice * numericWeight;
  if (numericWeight >= 5) {
    total *= 0.9;
  }
  if (express) {
    total *= 1.3;
  }
  return Math.round(total);
}
