import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from './ui/alert';

interface Location {
  lat: number;
  lng: number;
  id: string;
}

interface FileUploadProps {
  onDataLoaded: (locations: Location[], filename: string) => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onDataLoaded }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);

  const processFile = useCallback((file: File) => {
    setIsLoading(true);
    setError(null);
    setUploadedFile(file.name);

    if (file.name.endsWith('.json')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string);
          const locations = data.map((item: any, index: number) => ({
            lat: parseFloat(item.lat || item.latitude),
            lng: parseFloat(item.lng || item.longitude || item.lon),
            id: item.id || `location-${index}`,
          }));
          
          if (locations.some((loc: Location) => isNaN(loc.lat) || isNaN(loc.lng))) {
            throw new Error('Invalid coordinates found in JSON');
          }
          
          onDataLoaded(locations, file.name);
          setIsLoading(false);
        } catch (err) {
          setError('Invalid JSON format. Please ensure your file contains lat/lng coordinates.');
          setIsLoading(false);
        }
      };
      reader.readAsText(file);
    } else if (file.name.endsWith('.csv')) {
      Papa.parse(file, {
        header: true,
        complete: (results) => {
          try {
            const locations = results.data.map((item: any, index: number) => ({
              lat: parseFloat(item.lat || item.latitude),
              lng: parseFloat(item.lng || item.longitude || item.lon),
              id: item.id || `location-${index}`,
            }));
            
            if (locations.some((loc: Location) => isNaN(loc.lat) || isNaN(loc.lng))) {
              throw new Error('Invalid coordinates found in CSV');
            }
            
            onDataLoaded(locations, file.name);
            setIsLoading(false);
          } catch (err) {
            setError('Invalid CSV format. Please ensure your file contains lat/lng coordinates.');
            setIsLoading(false);
          }
        },
        error: () => {
          setError('Failed to parse CSV file.');
          setIsLoading(false);
        }
      });
    } else {
      setError('Please upload a CSV or JSON file.');
      setIsLoading(false);
    }
  }, [onDataLoaded]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      processFile(acceptedFiles[0]);
    }
  }, [processFile]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/json': ['.json'],
    },
    multiple: false,
  });

  return (
    <Card className="w-full bg-gradient-card shadow-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Dataset Upload
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div
          {...getRootProps()}
          className={`
            border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-smooth
            ${isDragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
            ${isLoading ? 'opacity-50 pointer-events-none' : ''}
          `}
        >
          <input {...getInputProps()} />
          <div className="space-y-4">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground" />
            <div>
              <p className="text-lg font-medium">
                {isDragActive ? 'Drop your dataset here' : 'Upload your location dataset'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Supports CSV and JSON files with lat/lng coordinates
              </p>
            </div>
            {!isLoading && (
              <Button variant="outline" className="mt-4">
                Choose File
              </Button>
            )}
            {isLoading && (
              <div className="text-sm text-muted-foreground">
                Processing {uploadedFile}...
              </div>
            )}
          </div>
        </div>
        
        {error && (
          <Alert className="mt-4" variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="mt-4 text-xs text-muted-foreground">
          <strong>Expected format:</strong> CSV with columns "lat,lng" or JSON with objects containing lat/lng properties
        </div>
      </CardContent>
    </Card>
  );
};

export default FileUpload;