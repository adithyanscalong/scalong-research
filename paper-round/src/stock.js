// Coloured newsprint. Tinted papers were real: the Pink 'Un, the Green 'Un, the salmon FT.
// Each weekday prints on its own stock, so back issues are recognisable at a glance.
export const STOCKS = {
  newsprint: { paper: '#E3E2DC', ink: '#1B1A18', muted: '#4C4A45', line: '#A5A39B', spot: '#9C2118' },
  blue:      { paper: '#CFDCE5', ink: '#14191E', muted: '#3F4A54', line: '#93A4B0', spot: '#1C3F75' },
  pink:      { paper: '#F4CDBC', ink: '#1F1512', muted: '#56403A', line: '#C2968A', spot: '#7C1A2C' },
  yellow:    { paper: '#F1DF9A', ink: '#1D190D', muted: '#514825', line: '#BBA863', spot: '#8A2A12' },
  green:     { paper: '#CFDFC4', ink: '#151B12', muted: '#3F4C38', line: '#97AB8B', spot: '#1D5230' },
};
const WEEK = ['newsprint', 'newsprint', 'blue', 'pink', 'newsprint', 'yellow', 'green']; // Sunday first

export function stockFor(date, choice) {
  const name = String(choice || '').trim().toLowerCase();
  if (STOCKS[name]) return name;
  return WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()];
}
