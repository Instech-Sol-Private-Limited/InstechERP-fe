// Names for Operations. The backend keeps the same keys.
export const EQUIPMENT_KINDS = [['laptop', 'Laptop'], ['computer', 'Computer'], ['screen', 'Screen'], ['phone', 'Phone or SIM'], ['network', 'Network'], ['printer', 'Printer or scanner'], ['power', 'UPS or generator'], ['furniture', 'Furniture'], ['vehicle', 'Vehicle'], ['card', 'Card or key'], ['other', 'Something else']];
export const EQUIPMENT_STATES = { given: ['With somebody', 'info'], spare: ['Spare', 'good'], repair: ['In repair', 'warn'], gone: ['Gone', 'plain'] };
export const GONE = [['sold', 'Sold'], ['broken', 'Broken'], ['lost', 'Lost or stolen'], ['given_away', 'Given away']];
export const SUBSCRIPTION_KINDS = [['software', 'Software'], ['domain', 'Domain'], ['hosting', 'Hosting or server'], ['internet', 'Internet'], ['phone', 'Phone'], ['insurance', 'Insurance'], ['service', 'Service'], ['other', 'Something else']];
export const RHYTHMS = [[1, 'Every month'], [3, 'Every 3 months'], [6, 'Every 6 months'], [12, 'Every year'], [24, 'Every 2 years'], [36, 'Every 3 years']];
export const BUY_STATES = { open: ['To order', 'warn'], ordered: ['Ordered', 'info'], arrived: ['Arrived', 'good'], dropped: ['Not bought', 'plain'] };
export const nameOf = (list, key) => list.find(([id]) => id === key)?.[1] || key;
