import { getDirections } from "@/services/directionsService";

interface Location {
  lat: number;
  lng: number;
  id: string;
  address?: string;
}

interface ConsolidationPoint {
  lat: number;
  lng: number;
  id: string;
}

interface DailyRoute {
  day: number;
  locations: Location[];
  distance?: number; // Real driving distance from Google Maps
  returnDistance?: number;
  totalDistance?: number;
  waitTime?: number; // Total wait time in minutes
  totalTime?: number; // Total time including travel and wait time in minutes
  googleMapsUrl?: string; // Google Maps URL for this route
  actualDuration?: number; // Real duration from Google Maps in minutes
}

interface Route {
  locations: Location[];
  dailyRoutes: DailyRoute[];
  distance?: number;
  duration?: number;
  vehicleId: string;
  consolidationPoint: ConsolidationPoint;
}

interface OptimizationResult {
  routes: Route[];
  totalVehicles: number;
  totalDistance?: number;
  totalDuration?: number;
  consolidationPoint: ConsolidationPoint;
}

// API response interface
interface DirectionsApiResponse {
  distance: number;
  duration: number;
  status: string;
  error?: string;
}

// Simple in-memory cache to avoid repeated directions calls for the same route
const routeCache = new Map<string, { distance: number; duration: number }>();

function buildRouteCacheKey(
  origin: ConsolidationPoint,
  waypoints: Location[],
  destination: ConsolidationPoint
): string {
  const wps = waypoints.map(w => `${w.lat.toFixed(6)},${w.lng.toFixed(6)}`).join("|");
  return `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}->${wps}->${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`;
}

// Get real driving distance and duration from our API route
async function getRealRouteDistance(
  origin: ConsolidationPoint,
  waypoints: Location[],
  destination: ConsolidationPoint
): Promise<{ distance: number; duration: number }> {
  try {
    if (waypoints.length === 0) return { distance: 0, duration: 0 };

    const cacheKey = buildRouteCacheKey(origin, waypoints, destination);
    const cached = routeCache.get(cacheKey);
    if (cached) return cached;

    const waypointsStr = waypoints
      .map(loc => `${loc.lat},${loc.lng}`)
      .join("|");

    const originStr = `${origin.lat},${origin.lng}`;
    const destinationStr = `${destination.lat},${destination.lng}`;

    const data = await getDirections({
      origin: originStr,
      destination: destinationStr,
      waypoints: waypointsStr
    });

    if (data.status === "OK") {
      const result = { distance: data.distance, duration: data.duration };
      routeCache.set(cacheKey, result);
      return result;
    } else {
      console.warn("Directions API error:", data.error || data.status);
      const estimate = getEstimatedRouteDistance(origin, waypoints, destination);
      routeCache.set(cacheKey, estimate); // cache estimate to avoid hammering API on repeated attempts
      return estimate;
    }
  } catch (error) {
    console.error("Error fetching real route distance:", error);
    const estimate = getEstimatedRouteDistance(origin, waypoints, destination);
    routeCache.set(buildRouteCacheKey(origin, waypoints, destination), estimate);
    return estimate;
  }
}

// Fallback: Estimated route distance calculation
function getEstimatedRouteDistance(
  origin: ConsolidationPoint,
  waypoints: Location[],
  destination: ConsolidationPoint
): { distance: number; duration: number } {
  let totalDistance = 0;

  if (waypoints.length === 0) return { distance: 0, duration: 0 };

  // Distance from origin to first waypoint
  totalDistance += getEstimatedDrivingDistance(origin, waypoints[0]);

  // Distance between consecutive waypoints
  for (let i = 0; i < waypoints.length - 1; i++) {
    totalDistance += getEstimatedDrivingDistance(waypoints[i], waypoints[i + 1]);
  }

  // Distance from last waypoint to destination
  totalDistance += getEstimatedDrivingDistance(waypoints[waypoints.length - 1], destination);

  const duration = estimateDuration(totalDistance, 50) * 60; // convert to minutes

  return { distance: totalDistance, duration };
}

// Haversine distance calculation (straight-line distance)
function calculateStraightLineDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Get realistic driving distance estimate (for optimization, not display)
function getEstimatedDrivingDistance(origin: Location | ConsolidationPoint, destination: Location | ConsolidationPoint): number {
  const straightLineDistance = calculateStraightLineDistance(origin.lat, origin.lng, destination.lat, destination.lng);

  // Apply driving distance multiplier based on distance ranges
  let drivingMultiplier: number;

  if (straightLineDistance < 5) {
    drivingMultiplier = 1.8;
  } else if (straightLineDistance < 20) {
    drivingMultiplier = 1.6;
  } else if (straightLineDistance < 50) {
    drivingMultiplier = 1.4;
  } else {
    drivingMultiplier = 1.3;
  }

  return straightLineDistance * drivingMultiplier;
}

// Generate Google Maps URL for a daily route
function generateGoogleMapsUrl(dailyRoute: DailyRoute, consolidationPoint: ConsolidationPoint): string {
  const origin = `${consolidationPoint.lat},${consolidationPoint.lng}`;
  const destination = origin; // Return to consolidation point

  if (dailyRoute.locations.length === 0) return "";

  const waypoints = dailyRoute.locations.map(loc => `${loc.lat},${loc.lng}`).join("|");

  return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
}

// Calculate consolidation point (centroid of all locations)
function calculateConsolidationPoint(locations: Location[]): ConsolidationPoint {
  const avgLat = locations.reduce((sum, loc) => sum + loc.lat, 0) / locations.length;
  const avgLng = locations.reduce((sum, loc) => sum + loc.lng, 0) / locations.length;

  return {
    lat: avgLat,
    lng: avgLng,
    id: "consolidation-point"
  };
}

// Plan daily routes with constraints using estimated distances for optimization
function planDailyRoutes(
  locations: Location[],
  consolidationPoint: ConsolidationPoint,
  maxDailyKm: number = 200,
  maxStopsPerDay: number = 10,
  waitTimePerStopMinutes: number = 35
): DailyRoute[] {
  if (locations.length === 0) return [];

  const dailyRoutes: DailyRoute[] = [];
  const remaining = [...locations];
  let currentDay = 1;

  while (remaining.length > 0) {
    const dayLocations: Location[] = [];
    let lastLocation: Location | ConsolidationPoint = consolidationPoint;
    let estimatedDayDistance = 0;

    // Add locations until we hit daily limits (distance, stops)
    while (remaining.length > 0 && dayLocations.length < maxStopsPerDay) {
      let bestIndex = -1;
      let bestDistance = Infinity;

      // Find the nearest unvisited location using estimated driving distances
      for (let index = 0; index < remaining.length; index++) {
        const location = remaining[index];
        const distanceToLocation = getEstimatedDrivingDistance(lastLocation, location);

        if (distanceToLocation < bestDistance) {
          // Estimate if adding this location would exceed daily limit
          const returnDistance = getEstimatedDrivingDistance(location, consolidationPoint);
          const testDayDistance = estimatedDayDistance + distanceToLocation + returnDistance;

          if (testDayDistance <= maxDailyKm) {
            bestDistance = distanceToLocation;
            bestIndex = index;
          }
        }
      }

      if (bestIndex === -1) break; // No more locations can be added to this day

      const selectedLocation = remaining[bestIndex];
      dayLocations.push(selectedLocation);
      estimatedDayDistance += getEstimatedDrivingDistance(lastLocation, selectedLocation);
      lastLocation = selectedLocation;
      remaining.splice(bestIndex, 1);
    }

    if (dayLocations.length > 0) {
      // Calculate total wait time
      const totalWaitTime = dayLocations.length * waitTimePerStopMinutes; // minutes

      const dailyRoute: DailyRoute = {
        day: currentDay,
        locations: dayLocations,
        waitTime: totalWaitTime,
        // Real distances will be calculated later via API
        distance: 0,
        returnDistance: 0,
        totalDistance: 0,
        totalTime: 0,
        actualDuration: 0
      };

      // Generate Google Maps URL for this daily route
      dailyRoute.googleMapsUrl = generateGoogleMapsUrl(dailyRoute, consolidationPoint);

      dailyRoutes.push(dailyRoute);
      currentDay++;
    } else {
      // If we can't add any more locations, we need another vehicle
      break;
    }
  }

  return dailyRoutes;
}

// Get real distances for all daily routes using our API route
async function calculateRealDistances(dailyRoutes: DailyRoute[], consolidationPoint: ConsolidationPoint): Promise<DailyRoute[]> {
  const updatedRoutes: DailyRoute[] = [];

  // Process routes in batches to respect API rate limits
  const batchSize = 3; // Reduced batch size for better reliability
  for (let i = 0; i < dailyRoutes.length; i += batchSize) {
    const batch = dailyRoutes.slice(i, i + batchSize);
    const batchPromises = batch.map(async (route) => {
      if (route.locations.length === 0) {
        return route;
      }

      try {
        const { distance, duration } = await getRealRouteDistance(
          consolidationPoint,
          route.locations,
          consolidationPoint
        );

        return {
          ...route,
          totalDistance: distance,
          actualDuration: duration,
          totalTime: duration + (route.waitTime || 0) // Add wait time to travel time
        };
      } catch (error) {
        console.error(`Error getting real distance for day ${route.day}:`, error);
        return route; // Return original route if API fails
      }
    });

    const batchResults = await Promise.all(batchPromises);
    updatedRoutes.push(...batchResults);

    // Small delay between batches to respect rate limits
    if (i + batchSize < dailyRoutes.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return updatedRoutes;
}

// Estimate duration based on configurable average speed
function estimateDuration(distance: number, avgSpeedKmH: number = 50): number {
  return distance / avgSpeedKmH;
}

// Simple greedy nearest neighbor TSP approximation using estimated driving distances
function optimizeRoute(locations: Location[]): Location[] {
  if (locations.length <= 1) return locations;

  const optimized = [locations[0]];
  const remaining = [...locations.slice(1)];

  while (remaining.length > 0) {
    const current = optimized[optimized.length - 1];
    let nearest = 0;
    let minDistance = Infinity;

    for (let index = 0; index < remaining.length; index++) {
      const distance = getEstimatedDrivingDistance(current, remaining[index]);
      if (distance < minDistance) {
        minDistance = distance;
        nearest = index;
      }
    }

    optimized.push(remaining[nearest]);
    remaining.splice(nearest, 1);
  }

  return optimized;
}

// K-means clustering for vehicle assignment using estimated driving distances
function clusterLocations(locations: Location[], numClusters: number): Location[][] {
  if (numClusters >= locations.length) {
    return locations.map(loc => [loc]);
  }

  // Initialize centroids randomly
  const centroids = [];
  for (let i = 0; i < numClusters; i++) {
    const randomIndex = Math.floor(Math.random() * locations.length);
    centroids.push({
      lat: locations[randomIndex].lat,
      lng: locations[randomIndex].lng,
      id: `centroid-${i}`
    });
  }

  let clusters: Location[][] = Array(numClusters).fill(null).map(() => []);
  let maxIterations = 100;

  while (maxIterations > 0) {
    // Clear clusters
    clusters = Array(numClusters).fill(null).map(() => []);

    // Assign each location to nearest centroid using estimated driving distances
    for (const location of locations) {
      let nearestCluster = 0;
      let minDistance = Infinity;

      for (let index = 0; index < centroids.length; index++) {
        const distance = getEstimatedDrivingDistance(location, centroids[index]);
        if (distance < minDistance) {
          minDistance = distance;
          nearestCluster = index;
        }
      }

      clusters[nearestCluster].push(location);
    }

    // Update centroids
    let centroidsChanged = false;
    clusters.forEach((cluster, index) => {
      if (cluster.length > 0) {
        const newLat = cluster.reduce((sum, loc) => sum + loc.lat, 0) / cluster.length;
        const newLng = cluster.reduce((sum, loc) => sum + loc.lng, 0) / cluster.length;

        if (Math.abs(centroids[index].lat - newLat) > 0.001 ||
          Math.abs(centroids[index].lng - newLng) > 0.001) {
          centroids[index] = { lat: newLat, lng: newLng, id: `centroid-${index}` };
          centroidsChanged = true;
        }
      }
    });

    if (!centroidsChanged) break;
    maxIterations--;
  }

  return clusters.filter(cluster => cluster.length > 0);
}

export interface OptimizationConfig {
  maxDailyKm: number;
  maxStopsPerDay: number;
  waitTimePerStopMinutes: number;
  maxDays: number;
  avgSpeedKmH: number;
  useRealDistances?: boolean; // New option to enable real distance calculation
}

export async function optimizeRoutes(
  locations: Location[],
  config: OptimizationConfig = {
    maxDailyKm: 200,
    maxStopsPerDay: 10,
    waitTimePerStopMinutes: 35,
    maxDays: 12,
    avgSpeedKmH: 50,
    useRealDistances: true
  },
  customConsolidationPoint?: ConsolidationPoint | null
): Promise<OptimizationResult> {
  if (locations.length === 0) {
    const emptyConsolidationPoint: ConsolidationPoint = { lat: 0, lng: 0, id: "consolidation-point" };
    return {
      routes: [],
      totalVehicles: 0,
      totalDistance: 0,
      totalDuration: 0,
      consolidationPoint: emptyConsolidationPoint
    };
  }

  // Use custom consolidation point or calculate automatically
  const consolidationPoint = customConsolidationPoint || calculateConsolidationPoint(locations);
  const { maxDailyKm, maxStopsPerDay, waitTimePerStopMinutes, maxDays, avgSpeedKmH, useRealDistances } = config;

  // Start with minimum vehicles and find optimal solution
  let currentVehicles = 1;
  let bestSolution: OptimizationResult | null = null;

  while (currentVehicles <= locations.length) {
    const clusters = clusterLocations(locations, currentVehicles);
    const routes: Route[] = [];
    let allRoutesValid = true;
    let totalDistance = 0;
    let totalDuration = 0;

    for (let i = 0; i < clusters.length; i++) {
      const cluster = clusters[i];
      const optimizedCluster = optimizeRoute(cluster);

      // Plan daily routes for this vehicle with configuration constraints (estimated)
      let dailyRoutes = planDailyRoutes(
        optimizedCluster,
        consolidationPoint,
        maxDailyKm,
        maxStopsPerDay,
        waitTimePerStopMinutes
      );

      // Check if all locations were covered within max days BEFORE any real API calls
      const totalCoveredLocations = dailyRoutes.reduce((sum, day) => sum + day.locations.length, 0);
      if (totalCoveredLocations < cluster.length || dailyRoutes.length > maxDays) {
        allRoutesValid = false;
        break;
      }

      // Optionally enrich with real distances if enabled
      if (useRealDistances) {
        dailyRoutes = await calculateRealDistances(dailyRoutes, consolidationPoint);
      }

      const routeDistance = dailyRoutes.reduce((sum, day) => sum + (day.totalDistance || 0), 0);
      const routeDuration = dailyRoutes.reduce((sum, day) => sum + (day.actualDuration || 0), 0);

      routes.push({
        locations: optimizedCluster,
        dailyRoutes,
        distance: routeDistance,
        duration: routeDuration,
        vehicleId: `Vehicle-${i + 1}`,
        consolidationPoint
      });

      totalDistance += routeDistance;
      totalDuration += routeDuration;
    }

    if (allRoutesValid) {
      bestSolution = {
        routes,
        totalVehicles: currentVehicles,
        totalDistance,
        totalDuration,
        consolidationPoint
      };
      break; // Found a valid solution with minimum vehicles
    }

    currentVehicles++;
  }

  // Fallback if no valid solution found
  if (!bestSolution) {
    return {
      routes: [],
      totalVehicles: locations.length,
      totalDistance: 0,
      totalDuration: 0,
      consolidationPoint
    };
  }

  return bestSolution;
}