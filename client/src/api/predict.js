import http from './http';

export const predictBins = async () => (await http.post('/predict')).data;

