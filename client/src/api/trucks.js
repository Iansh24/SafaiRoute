import http from './http';

export const getTrucks = async () => (await http.get('/trucks')).data;
export const createTruck = async (payload) => (await http.post('/trucks', payload)).data;
export const updateTruck = async (id, payload) => (await http.put(`/trucks/${id}`, payload)).data;
export const deleteTruck = async (id) => (await http.delete(`/trucks/${id}`)).data;

