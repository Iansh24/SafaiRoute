import axios from 'axios';
import { APP_CONFIG } from '../config';

const http = axios.create({
  baseURL: APP_CONFIG.apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error?.response?.data?.error ||
      error?.message ||
      'An unexpected network error occurred';
    return Promise.reject(new Error(message));
  }
);

export default http;

