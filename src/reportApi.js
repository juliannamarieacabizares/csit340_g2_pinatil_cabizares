import { request } from "./apiClient.js";
export const getWeeklyReport = (date) =>
  request(
    "/api/admin/reports/weekly" +
      (date ? "?date=" + encodeURIComponent(date) : ""),
  );
