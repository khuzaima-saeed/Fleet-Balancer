import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import FileUpload from '@/components/FileUpload';
import Map from '@/components/Map';
import ResultsDashboard from '@/components/ResultsDashboard';
import { optimizeRoutes, OptimizationConfig } from '@/utils/routeOptimizer';
import { OptimizationSettings } from '@/components/OptimizationSettings';
import { ConsolidationPointInput } from '@/components/ConsolidationPointInput';
import { 
  Truck, 
  MapPin, 
  Zap, 
  Target,
  BarChart3,
  Upload,
  Settings
} from 'lucide-react';

interface Location {
  lat: number;
  lng: number;
  id: string;
}

interface ConsolidationPoint {
  lat: number;
  lng: number;
  id: string;
}

interface DailyRoute {
  day: number;
  locations: Location[];
  distance: number;
  returnDistance: number;
  totalDistance: number;
}

interface OptimizationResult {
  routes: Array<{
    locations: Location[];
    dailyRoutes: DailyRoute[];
    distance: number;
    duration: number;
    vehicleId: string;
    consolidationPoint: ConsolidationPoint;
  }>;
  totalVehicles: number;
  totalDistance: number;
  totalDuration: number;
  consolidationPoint: ConsolidationPoint;
}

const Index = () => {
  const [locations, setLocations] = useState<Location[]>([]);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [activeTab, setActiveTab] = useState('upload');
  const [filename, setFilename] = useState<string>('');
  const [customConsolidationPoint, setCustomConsolidationPoint] = useState<ConsolidationPoint | null>(null);
  const [optimizationConfig, setOptimizationConfig] = useState<OptimizationConfig>({
    maxDailyKm: 200,
    maxStopsPerDay: 10,
    waitTimePerStopMinutes: 35,
    maxDays: 12,
    avgSpeedKmH: 50
  });

  const handleDataLoaded = (newLocations: Location[], uploadedFilename: string) => {
    setLocations(newLocations);
    setFilename(uploadedFilename);
    setOptimizationResult(null);
    setCustomConsolidationPoint(null);
    setActiveTab('visualize');
    toast({
      title: "Dataset loaded successfully",
      description: `${newLocations.length} locations ready for optimization`,
    });
  };

  const handleOptimize = async () => {
    if (locations.length === 0) {
      toast({
        title: "No data to optimize",
        description: "Please upload a dataset first",
        variant: "destructive",
      });
      return;
    }

    setIsOptimizing(true);
    try {
      // Simulate processing time for better UX
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      const result = await optimizeRoutes(locations, optimizationConfig, customConsolidationPoint);
      setOptimizationResult(result);
      setActiveTab('results');
      
      toast({
        title: "Routes optimized successfully",
        description: `${result.totalVehicles} vehicles needed for ${locations.length} locations`,
      });
    } catch (error) {
      toast({
        title: "Optimization failed",
        description: "Please try again with a valid dataset",
        variant: "destructive",
      });
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleExportRoutes = () => {
    if (!optimizationResult) return;
    
    const exportData = {
      summary: {
        totalVehicles: optimizationResult.totalVehicles,
        totalDistance: optimizationResult.totalDistance,
        totalDuration: optimizationResult.totalDuration,
        totalLocations: locations.length
      },
      routes: optimizationResult.routes.map(route => ({
        vehicleId: route.vehicleId,
        distance: route.distance,
        duration: route.duration,
        locations: route.locations.map(loc => ({
          id: loc.id,
          latitude: loc.lat,
          longitude: loc.lng
        }))
      }))
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'optimized-routes.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Routes exported",
      description: "Download started for optimized-routes.json",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="bg-gradient-hero text-primary-foreground">
        <div className="container mx-auto px-4 py-16">
          <div className="text-center max-w-4xl mx-auto">
            <div className="flex items-center justify-center gap-3 mb-6">
              <Truck className="h-12 w-12" />
              <h1 className="text-5xl font-bold">Fleet Route Optimizer</h1>
            </div>
            <p className="text-xl mb-8 text-primary-foreground/90">
              Minimize vehicles, maximize efficiency. Optimize your freight routes across 
              multiple datasets within your 12-day delivery window.
            </p>
            <div className="flex items-center justify-center gap-8 text-sm">
              <div className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                <span>Route Optimization</span>
              </div>
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5" />
                <span>Vehicle Minimization</span>
              </div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                <span>Performance Analytics</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-[600px] mx-auto">
            <TabsTrigger value="upload" className="gap-2">
              <Upload className="h-4 w-4" />
              Upload
            </TabsTrigger>
            <TabsTrigger value="visualize" className="gap-2" disabled={locations.length === 0}>
              <MapPin className="h-4 w-4" />
              Visualize
            </TabsTrigger>
            <TabsTrigger value="optimize" className="gap-2" disabled={locations.length === 0}>
              <Settings className="h-4 w-4" />
              Optimize
            </TabsTrigger>
            <TabsTrigger value="results" className="gap-2" disabled={!optimizationResult}>
              <BarChart3 className="h-4 w-4" />
              Results
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="space-y-6">
            <div className="max-w-2xl mx-auto">
              <FileUpload onDataLoaded={handleDataLoaded} />
            </div>
          </TabsContent>

          <TabsContent value="visualize" className="space-y-6">
            <Card className="bg-gradient-card shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-5 w-5" />
                  Location Visualization
                  <span className="text-sm font-normal text-muted-foreground">
                    ({locations.length} locations loaded)
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Map 
                  locations={locations} 
                  consolidationPoint={customConsolidationPoint || optimizationResult?.consolidationPoint}
                  filename={filename}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="optimize" className="space-y-8">
            <div className="grid gap-8 lg:grid-cols-2">
              <div className="space-y-6">
                <div className="text-center space-y-4">
                  <h2 className="text-2xl font-bold">Route Optimization</h2>
                  <p className="text-muted-foreground">
                    Configure optimization parameters and generate optimal routes for your fleet.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4 text-center max-w-xs mx-auto">
                    <div className="p-3 bg-primary/5 rounded-lg">
                      <div className="text-lg font-bold text-primary">{locations.length}</div>
                      <div className="text-xs text-muted-foreground">Locations</div>
                    </div>
                    <div className="p-3 bg-accent/5 rounded-lg">
                      <div className="text-lg font-bold text-accent">{optimizationConfig.maxDays}</div>
                      <div className="text-xs text-muted-foreground">Max Days</div>
                    </div>
                  </div>
                  
                  <Button 
                    onClick={handleOptimize}
                    disabled={locations.length === 0 || isOptimizing}
                    size="lg"
                    className="min-w-[200px]"
                  >
                    {isOptimizing ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary mr-2"></div>
                        Optimizing Routes...
                      </>
                    ) : (
                      <>
                        <Zap className="mr-2 h-4 w-4" />
                        Optimize Routes
                      </>
                    )}
                  </Button>
                  
                  {locations.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Please upload location data first to optimize routes.
                    </p>
                  )}
                </div>
              </div>
              
              <div className="space-y-6">
                <ConsolidationPointInput
                  filename={filename}
                  onConsolidationPointSet={setCustomConsolidationPoint}
                  currentPoint={customConsolidationPoint}
                />
                
                <OptimizationSettings 
                  config={optimizationConfig}
                  onConfigChange={setOptimizationConfig}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="results" className="space-y-6">
            {optimizationResult && (
              <ResultsDashboard 
                result={optimizationResult}
                onExportRoutes={handleExportRoutes}
                filename={filename}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Index;