// The six event colours. White text is readable on each of them in both themes.
export const EVENT_COLORS = {
  indigo: '#4B3FD1',
  teal: '#0F7A6B',
  coral: '#B53925',
  amber: '#A35609',
  sky: '#0B6280',
  purple: '#6343BF',
};

export const colorOf = (event) => EVENT_COLORS[event.color] || EVENT_COLORS.indigo;

// For the event-* classes in theme.css, which tint it to suit the theme.
export const eventVars = (event) => ({ '--event': colorOf(event) });
