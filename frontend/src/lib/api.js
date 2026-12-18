import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  headers: { "Content-Type": "application/json" },
  withCredentials: true,
});

// On 401, try one silent refresh then retry the original request.
let refreshPromise = null;
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config || {};
    const url = original.url || "";
    if (error.response?.status === 401 && !original._retry && !url.includes("/auth/")) {
      original._retry = true;
      try {
        refreshPromise = refreshPromise || api.post("/auth/refresh");
        await refreshPromise;
        refreshPromise = null;
        return api(original);
      } catch (e) {
        refreshPromise = null;
        window.dispatchEvent(new Event("auth:logout"));
      }
    }
    return Promise.reject(error);
  }
);

// Auth
export const authLogin = (email, password) =>
  api.post("/auth/login", { email, password }).then((r) => r.data);
export const authLogout = () => api.post("/auth/logout").then((r) => r.data);
export const authMe = () => api.get("/auth/me").then((r) => r.data);
export const changePassword = (data) =>
  api.post("/auth/change-password", data).then((r) => r.data);

// Activity log
export const listActivity = (limit = 100) =>
  api.get("/activity", { params: { limit } }).then((r) => r.data);

// Clients
export const listClients = () => api.get("/clients").then((r) => r.data);
export const createClient = (data) => api.post("/clients", data).then((r) => r.data);
export const deleteClient = (id) => api.delete(`/clients/${id}`).then((r) => r.data);

// Orders
export const listOrders = (params = {}) =>
  api.get("/orders", { params }).then((r) => r.data);

export const createOrder = (data) => api.post("/orders", data).then((r) => r.data);
export const dispatchOrder = (id, items) =>
  api.post(`/orders/${id}/dispatch`, { items }).then((r) => r.data);
export const deleteOrder = (id) => api.delete(`/orders/${id}`).then((r) => r.data);

// Reports
export const reportSummary = () => api.get("/reports/summary").then((r) => r.data);
export const reportPendingByParty = () =>
  api.get("/reports/pending-by-party").then((r) => r.data);
export const reportPendingByValue = () =>
  api.get("/reports/pending-by-value").then((r) => r.data);

// Edit
export const updateClient = (id, data) =>
  api.put(`/clients/${id}`, data).then((r) => r.data);
export const updateOrder = (id, data) =>
  api.put(`/orders/${id}`, data).then((r) => r.data);

// Company settings
export const getCompanySettings = () =>
  api.get("/settings/company").then((r) => r.data);
export const saveCompanySettings = (data) =>
  api.put("/settings/company", data).then((r) => r.data);

// Invoice PDF
export const invoiceUrl = (orderId) => `${API}/orders/${orderId}/invoice`;
