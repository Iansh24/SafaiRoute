import http from './http';

export const tickSimulation = async (planId) =>
  (await http.post('/sim/tick', { planId })).data;
export const resetSimulation = async () => (await http.post('/sim/reset')).data;

