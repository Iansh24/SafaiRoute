import http from './http';

export const getBins = async () => (await http.get('/bins')).data;
export const createBin = async (payload) => (await http.post('/bins', payload)).data;
export const updateBin = async (id, payload) => (await http.put(`/bins/${id}`, payload)).data;
export const deleteBin = async (id) => (await http.delete(`/bins/${id}`)).data;

