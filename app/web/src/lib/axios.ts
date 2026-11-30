import axios from "axios";

// Backend API Client
const getBackendUrl = () =>
  process.env.BACKEND_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://riyura-backend-1.onrender.com/api"
    : "http://localhost:8080/api");

export const backendClient = axios.create({
  baseURL: getBackendUrl().replace(/\/$/, ""),
  headers: { accept: "application/json" },
  // Routes that omit their own timeout still fail fast instead of hanging.
  timeout: 15000,
});

// API Client
export const apiClient = axios.create({
  baseURL: "",
  headers: { accept: "application/json" },
});
