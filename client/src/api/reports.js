import http from './http';

export const getSavingsReport = async () => (await http.get('/reports/savings')).data;
export const getAuditReport = async () => (await http.get('/reports/audit')).data;

