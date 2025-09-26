interface Location {
  lat: number;
  lng: number;
  id: string;
}

interface DistanceMatrixResponse {
  distances: number[][];
  durations: number[][];
}

class DistanceService {
  private cache = new Map<string, number>();
  private supabaseUrl = 'https://klbuwgppvzgmxgcxykgg.supabase.co';
  private supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtsYnV3Z3BwdnpnbXhnY3h5a2dnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg3Mjc3NDgsImV4cCI6MjA3NDMwMzc0OH0.n9BR4b8U9PKkldn5_DYdXVD_GSZu-aT2J2Ilzzo1yUU';
  private isSupabaseAvailable = true;

  constructor() {
    // Supabase is always available since we're connected
    //console.log('DistanceService initialized with Google Maps API integration');
  }

  private getCacheKey(origin: Location, destination: Location): string {
    return `${origin.lat},${origin.lng}-${destination.lat},${destination.lng}`;
  }

  async getDistance(origin: Location, destination: Location): Promise<number> {
    const cacheKey = this.getCacheKey(origin, destination);
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // For same location, return 0
    if (origin.lat === destination.lat && origin.lng === destination.lng) {
      return 0;
    }

    // Since Supabase is available, always try Google Maps API first
    try {
      const response = await fetch(`${this.supabaseUrl}/functions/v1/calculate-route-distances`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.supabaseAnonKey}`,
        },
        body: JSON.stringify({
          origins: [origin],
          destinations: [destination]
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: DistanceMatrixResponse = await response.json();
      
      if (data.distances && data.distances[0] && data.distances[0][0]) {
        const distance = data.distances[0][0];
        this.cache.set(cacheKey, distance);
        return distance;
      } else {
        throw new Error('Invalid response from distance service');
      }
    } catch (error) {
      console.warn('Google Maps API unavailable, using Haversine distance as fallback');
      // Fallback to Haversine distance if API fails
      const distance = this.calculateHaversineDistance(origin, destination);
      this.cache.set(cacheKey, distance);
      return distance;
    }
  }

  async getDistanceMatrix(origins: Location[], destinations: Location[]): Promise<number[][]> {
    // Always try Google Maps API first since Supabase is available
    try {
      const response = await fetch(`${this.supabaseUrl}/functions/v1/calculate-route-distances`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.supabaseAnonKey}`,
        },
        body: JSON.stringify({
          origins,
          destinations
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data: DistanceMatrixResponse = await response.json();
      
      if (data.distances) {
        // Cache all the distances
        origins.forEach((origin, i) => {
          destinations.forEach((destination, j) => {
            if (data.distances[i] && data.distances[i][j] !== undefined) {
              const cacheKey = this.getCacheKey(origin, destination);
              this.cache.set(cacheKey, data.distances[i][j]);
            }
          });
        });
        
        return data.distances;
      } else {
        throw new Error('Invalid response from distance service');
      }
    } catch (error) {
      console.warn('Google Maps API unavailable, using Haversine distance matrix as fallback');
      // Fallback to Haversine distance matrix if API fails
      return this.calculateHaversineMatrix(origins, destinations);
    }
  }

  private calculateHaversineDistance(origin: Location, destination: Location): number {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (destination.lat - origin.lat) * Math.PI / 180;
    const dLng = (destination.lng - origin.lng) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(origin.lat * Math.PI / 180) * Math.cos(destination.lat * Math.PI / 180) * 
      Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  private calculateHaversineMatrix(origins: Location[], destinations: Location[]): number[][] {
    return origins.map(origin => 
      destinations.map(destination => 
        this.calculateHaversineDistance(origin, destination)
      )
    );
  }

  clearCache() {
    this.cache.clear();
  }
}

export const distanceService = new DistanceService();