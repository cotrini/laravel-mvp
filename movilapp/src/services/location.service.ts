import apiClient from './api.config';

export interface CatalogItem {
  id: number;
  name: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export const locationService = {
  async getDepartments(): Promise<CatalogItem[]> {
    const response = await apiClient.get<CatalogItem[]>('/location-catalog/departments');
    return response.data;
  },

  async getCities(departmentId: number): Promise<CatalogItem[]> {
    const response = await apiClient.get<CatalogItem[]>(`/location-catalog/departments/${departmentId}/cities`);
    return response.data;
  },

  async geocode(params: { city: string; department: string; address?: string }): Promise<Coordinates | null> {
    try {
      const response = await apiClient.get<Coordinates>('/location-catalog/geocode', { params });
      return response.data;
    } catch (error: any) {
      if (error?.response?.status === 404) return null;
      throw error;
    }
  },
};
