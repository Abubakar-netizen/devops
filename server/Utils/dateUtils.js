export const getTodayStart = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const getLastDaysStart = (days) => {
  const d = getTodayStart();
  d.setDate(d.getDate() - days);
  return d;
};
