import axios from "axios";
import { RootState, store } from "./_redux/store/store";

const axiosClient = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || 'http://localhost:8000/api'}`,
});

axiosClient.interceptors.request.use(
  (config) => {
    const state = store.getState();
    const access_token = state.auth.access_token;

    if (access_token) {
      config.headers.Authorization = `JWT ${access_token}`;
    }

    return config;
  },
  (error) => {
    console.error(error);
    return Promise.reject(error);
  }
);

export default axiosClient;
