import { useQuery } from "@tanstack/react-query";
import { getEnquiryCertificatePhoto } from "@/lib/enquiries.functions";
import { Button } from "@/components/ui/button";

export function EnquiryPhotoPreview({ enquiryId, path }: { enquiryId: string; path: string }) {
  const photo = useQuery({
    queryKey: ["enquiry-certificate-photo", enquiryId, path],
    queryFn: () => getEnquiryCertificatePhoto({ data: { enquiryId } }),
    staleTime: 240_000,
    refetchInterval: 240_000,
    retry: false,
  });

  if (photo.isPending)
    return (
      <p role="status" className="text-sm">
        Loading photo…
      </p>
    );

  if (photo.error) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p role="alert" className="text-sm">
          Could not load the photo.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => photo.refetch()}>
          Reload photo
        </Button>
      </div>
    );
  }

  return (
    <a
      href={photo.data}
      target="_blank"
      rel="noreferrer"
      aria-label="Open full certificate photo"
      className="inline-flex rounded-md"
    >
      <img
        src={photo.data}
        alt="Uploaded certificate photo"
        className="h-24 w-24 rounded-md border border-border bg-muted object-contain"
        onError={() => {
          if (photo.isStale && !photo.isFetching) void photo.refetch();
        }}
      />
    </a>
  );
}
