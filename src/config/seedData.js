const DEFAULT_SLOTS = [
  {slotId: 'A1', itemName: 'Water', priceCents: 75, stock: 10},
  {slotId: 'A2', itemName: 'Iced Tea', priceCents: 100, stock: 8},
  {slotId: 'A3', itemName: 'Orange Soda', priceCents: 150, stock: 6},

  {slotId: 'B1', itemName: 'Lemonade', priceCents: 150, stock: 5},
  {slotId: 'B2', itemName: 'Berry Horchata', priceCents: 225, stock: 10},
  {slotId: 'B3', itemName: 'Grape Soda', priceCents: 125, stock: 10},

  {slotId: 'C1', itemName: '\'Tato Chips', priceCents: 200, stock: 8},
  {slotId: 'C2', itemName: 'Pretzels', priceCents: 175, stock: 7},
  {slotId: 'C3', itemName: 'Granola Bar', priceCents: 225, stock: 6},

  {slotId: 'D1', itemName: 'Mediocre Trail Mix', priceCents: 115, stock: 5},
  {slotId: 'D2', itemName: 'Cookies', priceCents: 165, stock: 12},
  //Was orginally going to set price to 413 and make them unobtainable. 
  {slotId: 'D3', itemName: 'Choco\-Melon Bites', priceCents: 415, stock: 12},
];

const DEFAULT_FLOAT = {
  5: 20,
  10: 20,
  25: 20,
  100: 10,
  200: 5,
};

module.exports = {DEFAULT_SLOTS, DEFAULT_FLOAT};
