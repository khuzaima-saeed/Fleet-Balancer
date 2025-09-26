import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, MapPin, Clock, Truck, Download, Navigation } from 'lucide-react';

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
  distance?: number;
  returnDistance?: number;
  totalDistance?: number;
  waitTime?: number;
  totalTime?: number;
  actualDuration?: number;
  googleMapsUrl?: string;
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

interface ResultsDashboardProps {
  result: OptimizationResult;
  onExportRoutes: () => void;
  filename: string;
  isCalculatingDistances?: boolean;
}

const ResultsDashboard: React.FC<ResultsDashboardProps> = ({ 
  result, 
  onExportRoutes, 
  filename,
  isCalculatingDistances = false 
}) => {
  // Generate Google Maps URL for consolidation point
  const getConsolidationPointGoogleMapsUrl = () => {
    const { lat, lng } = result.consolidationPoint;
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  };

  // Format distance for display
  const formatDistance = (distance?: number) => {
    if (!distance || distance === 0) return 'Calculating...';
    return `${distance.toFixed(1)} km`;
  };

  // Format time for display
  const formatTime = (minutes?: number) => {
    if (!minutes) return 'Calculating...';
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  // Format duration from Google Maps (actual travel time)
  const formatDuration = (minutes?: number) => {
    if (!minutes) return 'N/A';
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  // Get route summary
  const getRouteSummary = (dailyRoute: DailyRoute) => {
    const stopCount = dailyRoute.locations.length;
    const waitTimeHours = dailyRoute.waitTime ? (dailyRoute.waitTime / 60).toFixed(1) : '0';
    
    return {
      stops: stopCount,
      waitTime: waitTimeHours,
      hasRoute: stopCount > 0,
      hasRealDistance: dailyRoute.totalDistance && dailyRoute.totalDistance > 0
    };
  };

  return (
    <div className="space-y-6">
      {/* Loading indicator for distance calculations */}
      {isCalculatingDistances && (
        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
              <span className="text-blue-800">Calculating real distances using Google Maps API...</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Vehicles</CardTitle>
            <Truck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{result.totalVehicles}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Locations</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {result.routes.reduce((sum, route) => sum + route.locations.length, 0)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Distance</CardTitle>
            <Navigation className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatDistance(result.totalDistance)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {result.totalDistance && result.totalDistance > 0 ? 'Real driving distance' : 'Calculating...'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Consolidation Point</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => window.open(getConsolidationPointGoogleMapsUrl(), '_blank')}
              className="gap-1"
            >
              <ExternalLink className="h-3 w-3" />
              View on Maps
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Export Button */}
      <div className="flex justify-end">
        <Button onClick={onExportRoutes} className="gap-2">
          <Download className="h-4 w-4" />
          Export Routes ({filename})
        </Button>
      </div>

      {/* Routes */}
      <div className="space-y-4">
        {result.routes.map((route, index) => (
          <Card key={index}>
            <CardHeader>
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Truck className="h-5 w-5" />
                    {route.vehicleId}
                  </CardTitle>
                  <CardDescription>
                    {route.locations.length} locations across {route.dailyRoutes.length} days
                  </CardDescription>
                </div>
                <div className="text-right">
                  <Badge variant="secondary">
                    {route.dailyRoutes.length} {route.dailyRoutes.length === 1 ? 'day' : 'days'}
                  </Badge>
                  <div className="text-sm text-muted-foreground mt-1">
                    Total: {formatDistance(route.distance)}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {route.dailyRoutes.map((dailyRoute) => {
                  const summary = getRouteSummary(dailyRoute);
                  
                  return (
                    <div key={dailyRoute.day} className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">Day {dailyRoute.day}</Badge>
                          <span className="text-sm font-medium">
                            {summary.stops} {summary.stops === 1 ? 'stop' : 'stops'}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Navigation className="h-3 w-3" />
                            {formatDistance(dailyRoute.totalDistance)}
                            {summary.hasRealDistance && (
                              <Badge variant="secondary" className="ml-1 text-xs">Real</Badge>
                            )}
                          </span>
                          
                          {dailyRoute.actualDuration && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatDuration(dailyRoute.actualDuration)} drive
                            </span>
                          )}
                          
                          {dailyRoute.waitTime && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {summary.waitTime}h wait
                            </span>
                          )}
                          
                          {dailyRoute.totalTime && (
                            <span className="flex items-center gap-1 font-medium">
                              <Clock className="h-3 w-3" />
                              {formatTime(dailyRoute.totalTime)} total
                            </span>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {summary.hasRoute && dailyRoute.googleMapsUrl && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => window.open(dailyRoute.googleMapsUrl, '_blank')}
                            className="gap-1 h-8 px-3 text-xs"
                          >
                            <ExternalLink className="h-3 w-3" />
                            View Route
                          </Button>
                        )}
                        
                        {!summary.hasRoute && (
                          <span className="text-xs text-muted-foreground">No stops</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Route Locations Summary */}
              {/* <div className="mt-4 pt-3 border-t">
                <h4 className="text-sm font-medium mb-2">All Locations for {route.vehicleId}:</h4>
                <div className="flex flex-wrap gap-1">
                  {route.locations.map((location, locIndex) => (
                    <Badge key={locIndex} variant="secondary" className="text-xs">
                      {location.address || location.id}
                    </Badge>
                  ))}
                </div>
              </div> */}
            </CardContent>
          </Card>
        ))}
      </div>

      {result.routes.length === 0 && (
        <Card>
          <CardContent className="text-center py-8">
            <p className="text-muted-foreground">No routes generated. Please check your input data.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ResultsDashboard;