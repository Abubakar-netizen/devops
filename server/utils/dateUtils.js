export const getTodayStart = () => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

export const getLastDaysStart = (days) => {
  const d = getTodayStart();
  d.setDate(d.getDate() - days);
  return d;
};
