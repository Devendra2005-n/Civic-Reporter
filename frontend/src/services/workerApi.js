import axios from 'axios';
import { getBaseUrl } from './api';

const WORKER_TOKEN_KEY = 'workerToken';
const WORKER_PROFILE_KEY = 'workerProfile';

const workerApi = axios.create({
  baseURL: getBaseUrl(),
  timeout: 45000,
});

workerApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(WORKER_TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

workerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/workers/login')) {
      localStorage.removeItem(WORKER_TOKEN_KEY);
      localStorage.removeItem(WORKER_PROFILE_KEY);
    }
    return Promise.reject(error);
  }
);

export const saveWorkerSession = (token, worker) => {
  localStorage.setItem(WORKER_TOKEN_KEY, token);
  localStorage.setItem(WORKER_PROFILE_KEY, JSON.stringify(worker));
};

export const clearWorkerSession = () => {
  localStorage.removeItem(WORKER_TOKEN_KEY);
  localStorage.removeItem(WORKER_PROFILE_KEY);
};

export const getStoredWorker = () => {
  try {
    const raw = localStorage.getItem(WORKER_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const hasWorkerToken = () => Boolean(localStorage.getItem(WORKER_TOKEN_KEY));

export const workerLogin = async (email, password) => {
  const { data } = await workerApi.post('/workers/login', { email, password });
  if (data?.token && data?.worker) {
    saveWorkerSession(data.token, data.worker);
  }
  return data;
};

export const getWorkerProfile = async () => {
  const { data } = await workerApi.get('/workers/me');
  if (data?.worker) {
    localStorage.setItem(WORKER_PROFILE_KEY, JSON.stringify(data.worker));
  }
  return data;
};

export const getWorkerComplaints = async () => {
  const { data } = await workerApi.get('/workers/my-complaints');
  return data;
};

export const verifyWorkerResolutionEvidence = async (complaintId, file) => {
  const formData = new FormData();
  formData.append('image', file);
  const { data } = await workerApi.post(
    `/workers/complaints/${complaintId}/verify-resolution`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
};

export const updateWorkerComplaintStatus = async (complaintId, payload) => {
  const { data } = await workerApi.patch(`/workers/complaints/${complaintId}/status`, payload);
  if (data?.worker) {
    localStorage.setItem(WORKER_PROFILE_KEY, JSON.stringify(data.worker));
  }
  return data;
};

export default workerApi;
