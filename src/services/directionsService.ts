interface DirectionsRequest {
  origin: string;
  destination: string;
  waypoints?: string;
}

interface DirectionsResponse {
  distance: number;
  duration: number;
  status: string;
  error?: string;
}

// Global state to track API loading
let isGoogleMapsLoaded = false;
let googleMapsLoadPromise: Promise<void> | null = null;

// Load Google Maps JavaScript API (singleton pattern)
function loadGoogleMapsAPI(): Promise<void> {
  // If already loaded, return resolved promise
  if (isGoogleMapsLoaded && window.google && window.google.maps) {
    return Promise.resolve();
  }

  // If currently loading, return the existing promise
  if (googleMapsLoadPromise) {
    return googleMapsLoadPromise;
  }

  // Check if script already exists in DOM
  const existingScript = document.querySelector('script[src*="maps.googleapis.com"]');
  if (existingScript) {
    isGoogleMapsLoaded = true;
    return Promise.resolve();
  }

  googleMapsLoadPromise = new Promise((resolve, reject) => {
    const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      reject(new Error('Google Maps API key not configured'));
      return;
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=geometry`;
    script.async = true;
    script.defer = true;
    script.id = 'google-maps-script'; // Add ID for easier identification
    
    script.onload = () => {
      isGoogleMapsLoaded = true;
      resolve();
    };
    
    script.onerror = () => {
      googleMapsLoadPromise = null; // Reset promise on error
      reject(new Error('Failed to load Google Maps API'));
    };
    
    document.head.appendChild(script);
  });

  return googleMapsLoadPromise;
}

export async function getDirections({
  origin,
  destination,
  waypoints
}: DirectionsRequest): Promise<DirectionsResponse> {
  try {
    if (!origin || !destination) {
      return {
        distance: 0,
        duration: 0,
        status: 'ERROR',
        error: 'Origin and destination are required'
      };
    }

    // Load Google Maps API if not already loaded
    await loadGoogleMapsAPI();

    // Double-check that Google Maps is available
    if (!window.google || !window.google.maps) {
      throw new Error('Google Maps API not available after loading');
    }

    const directionsService = new google.maps.DirectionsService();

    // Parse waypoints if provided
    const waypointArray: google.maps.DirectionsWaypoint[] = [];
    if (waypoints) {
      const waypointCoords = waypoints.split('|');
      waypointCoords.forEach(coord => {
        const [lat, lng] = coord.split(',');
        if (lat && lng && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng))) {
          waypointArray.push({
            location: new google.maps.LatLng(parseFloat(lat), parseFloat(lng)),
            stopover: true
          });
        }
      });
    }

    return new Promise((resolve) => {
      const request: google.maps.DirectionsRequest = {
        origin: origin,
        destination: destination,
        waypoints: waypointArray,
        optimizeWaypoints: true,
        travelMode: google.maps.TravelMode.DRIVING,
        unitSystem: google.maps.UnitSystem.METRIC,
        avoidHighways: false,
        avoidTolls: false
      };

      directionsService.route(request, (result, status) => {
        if (status === google.maps.DirectionsStatus.OK && result) {
          try {
            // Calculate total distance and duration for all legs
            let totalDistance = 0;
            let totalDuration = 0;
            
            if (result.routes && result.routes[0] && result.routes[0].legs) {
              result.routes[0].legs.forEach((leg) => {
                if (leg.distance && leg.duration) {
                  totalDistance += leg.distance.value; // in meters
                  totalDuration += leg.duration.value; // in seconds
                }
              });
            }

            // Convert to kilometers and minutes
            const distanceKm = totalDistance / 1000;
            const durationMinutes = totalDuration / 60;

            resolve({
              distance: distanceKm,
              duration: durationMinutes,
              status: 'OK'
            });
          } catch (error) {
            console.error('Error processing directions result:', error);
            resolve({
              distance: 0,
              duration: 0,
              status: 'ERROR',
              error: 'Error processing directions result'
            });
          }
        } else {
          console.error('Directions request failed:', status);
          
          // Provide more specific error messages
          let errorMessage = `Directions request failed: ${status}`;
          switch (status) {
            case google.maps.DirectionsStatus.NOT_FOUND:
              errorMessage = 'One or more locations could not be found';
              break;
            case google.maps.DirectionsStatus.ZERO_RESULTS:
              errorMessage = 'No route could be found between the locations';
              break;
            case google.maps.DirectionsStatus.OVER_QUERY_LIMIT:
              errorMessage = 'API query limit exceeded';
              break;
            case google.maps.DirectionsStatus.REQUEST_DENIED:
              errorMessage = 'Directions request was denied';
              break;
            case google.maps.DirectionsStatus.INVALID_REQUEST:
              errorMessage = 'Invalid directions request';
              break;
            default:
              errorMessage = `Directions request failed: ${status}`;
          }

          resolve({
            distance: 0,
            duration: 0,
            status: 'ERROR',
            error: errorMessage
          });
        }
      });
    });
  } catch (error) {
    console.error('Directions API error:', error);
    return {
      distance: 0,
      duration: 0,
      status: 'ERROR',
      error: error instanceof Error ? error.message : 'Internal server error'
    };
  }
}

// Utility function to check if Google Maps is loaded
export function isGoogleMapsAPILoaded(): boolean {
  return isGoogleMapsLoaded && !!(window.google && window.google.maps);
}

// Utility function to reset the loading state (useful for testing)
export function resetGoogleMapsLoadState(): void {
  isGoogleMapsLoaded = false;
  googleMapsLoadPromise = null;
}

// Declare global types for Google Maps
declare global {
  interface Window {
    google: typeof google;
  }
}