import axios from "axious";
import { ACCESS_TOKEN } from "./constants";

const api = axios.create({
    baseURl: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem(ACCESS_TOKEN);  // Access token key
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return congif
    },
    (error) => {
        return Promise.reject(error);}
)

export default api;