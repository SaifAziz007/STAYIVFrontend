'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { guestTitle, propertiesApi, Property } from '@/lib/properties-api';
import { PlusCircle, Home, Trash2, Upload } from 'lucide-react';
import { usePageHeader } from '@/components/layout/page-header-context';
import { BulkImportModal } from '@/components/property-sheet/BulkImportModal';

export default function PropertiesPage() {
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);

  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    try {
      const data = await propertiesApi.getAll();
      setProperties(data);
    } catch (error) {
      console.error('Failed to load properties:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProperty = async () => {
    try {
      setCreating(true);
      const newProperty = await propertiesApi.create();
      router.push(`/property-sheet/${newProperty.id}`);
    } catch (error) {
      console.error('Failed to create property:', error);
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProperty = async (id: string) => {
    if (!confirm('Are you sure you want to delete this property?')) return;
    
    try {
      await propertiesApi.delete(id);
      setProperties(properties.filter(p => p.id !== id));
    } catch (error) {
      console.error('Failed to delete property:', error);
    }
  };

  const createPropertyRef = useRef(handleCreateProperty);
  createPropertyRef.current = handleCreateProperty;
  const propertiesHeaderActions = useMemo(
    () => (
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          onClick={() => setBulkImportOpen(true)}
          className="gap-2 shadow-sm"
        >
          <Upload className="h-4 w-4" />
          Bulk Import
        </Button>
        <Button onClick={() => void createPropertyRef.current()} disabled={creating} className="gap-2 shadow-sm">
          <PlusCircle className="h-4 w-4" />
          {creating ? 'Creating...' : 'Add Property'}
        </Button>
      </div>
    ),
    [creating],
  );

  usePageHeader({
    title: 'My Properties',
    description: 'Manage your vacation rental properties',
    actions: propertiesHeaderActions,
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <BulkImportModal
        open={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        properties={properties}
        onImportComplete={loadProperties}
      />
      {properties.length === 0 ? (
        <Card className="border-gray-200">
          <CardContent className="flex flex-col items-center justify-center py-20">
            <div className="p-4 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-2xl mb-6">
              <Home className="h-16 w-16 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-foreground mb-2">
              No properties yet
            </h2>
            <p className="text-gray-600 dark:text-neutral-400 mb-6 text-center max-w-md">
              Get started by adding your first property. You&apos;ll be able to fill in
              details and train the AI to handle guest communication.
            </p>
            <Button onClick={handleCreateProperty} disabled={creating} className="gap-2">
              <PlusCircle className="h-4 w-4" />
              Add Your First Property
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((property) => (
            <Card key={property.id} className="hover:shadow-lg transition-all duration-200 border-gray-200 group">
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-gray-900 dark:text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    {property.propertySheet?.identityData?.propertyName || 'Unnamed Property'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteProperty(property.id)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </CardTitle>
                <CardDescription className="truncate text-xs" title={guestTitle(property)}>
                  {property.propertySheet?.identityData?.address?.city || 'No location set'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-gray-600 dark:text-neutral-400 font-medium">Overall Completion</span>
                      <span className="font-semibold text-gray-900 dark:text-foreground">
                        {property.propertySheet?.overallCompletion || 0}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 dark:bg-muted rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-blue-500 to-indigo-600 h-2.5 rounded-full transition-all duration-500 shadow-sm"
                        style={{
                          width: `${property.propertySheet?.overallCompletion || 0}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-muted rounded-lg border border-gray-200 dark:border-border">
                    <span className="text-xs text-gray-600 dark:text-neutral-400 font-medium">AI Status</span>
                    <span className="text-xs font-semibold text-gray-900 dark:text-foreground">
                      {property.propertySheet?.aiTrainingStatus || 'Not Started'}
                    </span>
                  </div>

                  <Link href={`/property-sheet/${property.id}`}>
                    <Button className="w-full" variant="outline" size="sm">
                      Edit Property Sheet
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}








