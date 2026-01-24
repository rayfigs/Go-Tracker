import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ImagePlus, Trash2, Loader2, Image as ImageIcon, Upload, Globe, Link2 } from "lucide-react";
import type { ReferenceImage } from "@shared/schema";

interface ReferenceImagesProps {
  projectId: string | null;
}

export function ReferenceImages({ projectId }: ReferenceImagesProps) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadCount, setUploadCount] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  
  const saveImageToProject = useCallback(async (response: { objectPath: string; metadata: { name: string; contentType: string } }) => {
    if (!projectId) return;
    
    try {
      await apiRequest("POST", `/api/projects/${projectId}/reference-images`, {
        objectPath: response.objectPath,
        filename: response.metadata.name,
        contentType: response.metadata.contentType,
        category: "global",
      });
    } catch (error) {
      console.error("Failed to save reference image:", error);
      throw error;
    }
  }, [projectId]);
  
  const { uploadFile } = useUpload({
    onSuccess: async (response) => {
      try {
        await saveImageToProject(response);
        setUploadCount((prev) => prev - 1);
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to save reference image.",
          variant: "destructive",
        });
      }
    },
    onError: (error) => {
      console.error("Upload failed:", error);
      setUploadCount((prev) => prev - 1);
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  // Check if uploads are complete and refresh
  const checkUploadsComplete = useCallback(() => {
    if (uploadCount === 0 && isUploading) {
      setIsUploading(false);
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reference-images"] });
      toast({
        title: "Upload Complete",
        description: "Reference images have been saved to your project.",
      });
    }
  }, [uploadCount, isUploading, projectId, toast]);
  
  // Watch for upload completion
  if (uploadCount === 0 && isUploading) {
    checkUploadsComplete();
  }

  const { data: images = [], isLoading } = useQuery<ReferenceImage[]>({
    queryKey: ["/api/projects", projectId, "reference-images"],
    queryFn: async () => {
      if (!projectId) return [];
      const response = await fetch(`/api/projects/${projectId}/reference-images`);
      if (!response.ok) throw new Error("Failed to fetch images");
      return response.json();
    },
    enabled: !!projectId,
  });

  const deleteMutation = useMutation({
    mutationFn: async (imageId: string) => {
      await apiRequest("DELETE", `/api/reference-images/${imageId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reference-images"] });
      toast({
        title: "Image Deleted",
        description: "Reference image has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete image.",
        variant: "destructive",
      });
    },
  });

  const handleFiles = async (files: FileList | File[]) => {
    if (!projectId) {
      toast({
        title: "Save Project First",
        description: "Please save your project before uploading reference images.",
        variant: "destructive",
      });
      return;
    }

    const imageFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    if (imageFiles.length === 0) return;

    setIsUploading(true);
    setUploadCount(imageFiles.length);
    
    // Upload all files in parallel
    await Promise.all(imageFiles.map(file => uploadFile(file)));
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await handleFiles(files);
    e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      await handleFiles(files);
    }
  };

  if (!projectId) {
    return (
      <Card className="border-dashed border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-primary" />
            Reference Images
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center">
          <p className="text-sm text-muted-foreground mb-2">
            Upload photos of your location or inspiration images to ground your visuals
          </p>
          <p className="text-xs text-primary font-medium">
            Save your project first to enable uploads
          </p>
        </CardContent>
      </Card>
    );
  }

  const globalImages = images.filter(img => img.category === "global" || !(img.linkedSceneIds && img.linkedSceneIds.length > 0));
  const linkedImages = images.filter(img => img.linkedSceneIds && img.linkedSceneIds.length > 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Reference Images
            {images.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {images.length}
              </Badge>
            )}
          </CardTitle>
          <label>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              disabled={isUploading}
              className="hidden"
              data-testid="input-reference-image"
            />
            <Button
              variant="outline"
              size="sm"
              asChild
              disabled={isUploading}
            >
              <span className="cursor-pointer">
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                    Uploading {uploadCount}...
                  </>
                ) : (
                  <>
                    <ImagePlus className="mr-2 h-3 w-3" />
                    Add Images
                  </>
                )}
              </span>
            </Button>
          </label>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Drag and Drop Zone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors ${
            isDragging 
              ? "border-primary bg-primary/10" 
              : "border-muted-foreground/25 hover:border-muted-foreground/50"
          }`}
        >
          <Upload className={`h-6 w-6 mx-auto mb-2 ${isDragging ? "text-primary" : "text-muted-foreground"}`} />
          <p className="text-sm text-muted-foreground">
            {isDragging ? "Drop images here" : "Drag and drop images here, or click Add Images"}
          </p>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : images.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-2">
            Upload location photos or inspiration images to guide visual generation
          </p>
        ) : (
          <div className="space-y-4">
            {/* Global References */}
            {globalImages.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Globe className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">Global References (apply to all scenes)</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {globalImages.map((image) => (
                    <div key={image.id} className="relative group aspect-video rounded-lg overflow-hidden bg-muted">
                      <img
                        src={image.objectPath}
                        alt={image.filename}
                        className="w-full h-full object-cover"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => deleteMutation.mutate(image.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-image-${image.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Scene-Linked References */}
            {linkedImages.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Link2 className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground">Scene-Linked References</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {linkedImages.map((image) => (
                    <div key={image.id} className="relative group aspect-video rounded-lg overflow-hidden bg-muted">
                      <img
                        src={image.objectPath}
                        alt={image.filename}
                        className="w-full h-full object-cover"
                      />
                      <Badge 
                        variant="secondary" 
                        className="absolute bottom-1 left-1 text-xs opacity-80"
                      >
                        {image.linkedSceneIds?.length || 0} scene{(image.linkedSceneIds?.length || 0) > 1 ? "s" : ""}
                      </Badge>
                      <Button
                        variant="destructive"
                        size="icon"
                        className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => deleteMutation.mutate(image.id)}
                        disabled={deleteMutation.isPending}
                        data-testid={`button-delete-image-${image.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
