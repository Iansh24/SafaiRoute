import http from './http';

export const optimizeRoutes = async () => (await http.post('/routes/optimize')).data;
export const reoptimizeRoutes = async (payload) =>
  (await http.post('/routes/reoptimize', payload)).data;
export const getLatestRoute = async (type) =>
  (await http.get('/routes/latest', { params: type ? { type } : {} })).data;

