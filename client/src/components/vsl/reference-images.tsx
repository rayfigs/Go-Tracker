import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useUpload } from "@/hooks/use-upload";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ImagePlus, Trash2, Loader2, Image as ImageIcon } from "lucide-react";
import type { ReferenceImage } from "@shared/schema";

interface ReferenceImagesProps {
  projectId: string | null;
}

export function ReferenceImages({ projectId }: ReferenceImagesProps) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const { uploadFile } = useUpload({
    onSuccess: async (response) => {
      if (!projectId) return;
      
      try {
        await apiRequest("POST", `/api/projects/${projectId}/reference-images`, {
          objectPath: response.objectPath,
          filename: response.metadata.name,
          contentType: response.metadata.contentType,
          category: "location",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/projects", projectId, "reference-images"] });
        toast({
          title: "Image Uploaded",
          description: "Reference image has been saved to your project.",
        });
      } catch (error) {
        console.error("Failed to save reference image:", error);
        toast({
          title: "Error",
          description: "Failed to save reference image.",
          variant: "destructive",
        });
      }
      setIsUploading(false);
    },
    onError: (error) => {
      console.error("Upload failed:", error);
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
      setIsUploading(false);
    },
  });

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

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!projectId) {
      toast({
        title: "Save Project First",
        description: "Please save your project before uploading reference images.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    await uploadFile(file);
    e.target.value = "";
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

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Reference Images
          </CardTitle>
          <label>
            <input
              type="file"
              accept="image/*"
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
                    Uploading...
                  </>
                ) : (
                  <>
                    <ImagePlus className="mr-2 h-3 w-3" />
                    Add Image
                  </>
                )}
              </span>
            </Button>
          </label>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : images.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No reference images yet. Upload photos of your location to help ground the visuals.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {images.map((image) => (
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
        )}
      </CardContent>
    </Card>
  );
}
