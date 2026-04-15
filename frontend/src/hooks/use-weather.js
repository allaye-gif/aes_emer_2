import { useCallback } from "react";
import { useQuery, useMutation, useQueryClient, QueryClient } from "@tanstack/react-query";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    credentials: "include",
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Request failed" }));
    throw new Error(err.message || "Request failed");
  }
  return res.json();
}

// Weather Overview
export function useWeatherOverview() {
  return useQuery({
    queryKey: ["weather-overview"],
    queryFn: () => apiFetch("/weather/overview"),
  });
}

// Weather Forecasts
export function useWeatherForecasts(date) {
  return useQuery({
    queryKey: ["weather-forecasts", date || "latest"],
    queryFn: () => apiFetch(date ? `/weather/forecasts?date=${encodeURIComponent(date)}` : "/weather/forecasts"),
  });
}

// Available forecast dates
export function useAvailableForecastDates() {
  return useQuery({
    queryKey: ["forecast-dates"],
    queryFn: () => apiFetch("/weather/forecasts/dates"),
  });
}

// Update forecast
export function useUpdateForecast() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => apiFetch(`/weather/forecasts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["weather-forecasts"] });
      qc.invalidateQueries({ queryKey: ["weather-overview"] });
    },
  });
}

// Sync Open-Meteo
export function useSyncOpenMeteo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch("/sync/openmeteo", { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["weather-forecasts"] });
      qc.invalidateQueries({ queryKey: ["weather-overview"] });
      qc.invalidateQueries({ queryKey: ["forecast-dates"] });
    },
  });
}

// Regions
export function useRegions() {
  return useQuery({
    queryKey: ["regions"],
    queryFn: () => apiFetch("/regions"),
  });
}

// Alerts (legacy)
export function useAlerts() {
  return useQuery({
    queryKey: ["alerts"],
    queryFn: () => apiFetch("/alerts"),
  });
}

// GeoJSON
export function useCountryGeojson() {
  return useQuery({
    queryKey: ["geojson"],
    queryFn: () => apiFetch("/geojson"),
  });
}

// Weather Alerts (enhanced)
export function useWeatherAlerts() {
  return useQuery({
    queryKey: ["weather-alerts"],
    queryFn: () => apiFetch("/weather-alerts"),
  });
}

export function useCreateWeatherAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => apiFetch("/weather-alerts", { method: "POST", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["weather-alerts"] }),
  });
}

export function useUpdateWeatherAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }) => apiFetch(`/weather-alerts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["weather-alerts"] }),
  });
}

export function useDeleteWeatherAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => apiFetch(`/weather-alerts/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["weather-alerts"] }),
  });
}

// Bulletin Texts
export function useBulletinTexts(date) {
  return useQuery({
    queryKey: ["bulletin-texts", date],
    queryFn: () => apiFetch(`/bulletin-texts?date=${encodeURIComponent(date)}`),
    enabled: !!date,
  });
}

export function useUpsertBulletinText() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data) => apiFetch("/bulletin-texts", { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: (data) => qc.invalidateQueries({ queryKey: ["bulletin-texts"] }),
  });
}
