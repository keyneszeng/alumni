import axios from 'axios';

const client = axios.create({
  baseURL: '/api',
  timeout: 15000
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('admin_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (res) => {
    if (res.data && res.data.code === 0) return res.data.data;
    return Promise.reject(new Error(res.data?.message || '请求失败'));
  },
  (err) => Promise.reject(err)
);

export default client;
