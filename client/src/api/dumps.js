import http from './http';

export const getDumps = async () => (await http.get('/dumps')).data;
export const createDump = async (payload) => (await http.post('/dumps', payload)).data;
export const updateDump = async (id, payload) => (await http.put(`/dumps/${id}`, payload)).data;
export const deleteDump = async (id) => (await http.delete(`/dumps/${id}`)).data;

